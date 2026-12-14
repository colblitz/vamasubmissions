"""Post API endpoints."""

from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.post import Post, PostSearchResultOptimized
from app.services import activity_service, post_service
from app.services.user_service import get_current_user, get_viewer
from app.utils.blur import blur_urls, blur_with_sizes
from app.utils.client_ip import client_ip

router = APIRouter()


@router.get("/search", response_model=PostSearchResultOptimized)
async def search_posts(
    request: Request,
    background_tasks: BackgroundTasks,
    q: Optional[str] = Query(
        None, description="Search query (searches title, characters, series, tags)"
    ),
    characters: Optional[str] = Query(
        None, description="Filter by character names (comma-separated)"
    ),
    series: Optional[str] = Query(None, description="Filter by series names (comma-separated)"),
    tags: Optional[str] = Query(None, description="Filter by tags (comma-separated)"),
    exclude_characters: Optional[str] = Query(
        None, description="Exclude posts with these character names (comma-separated)"
    ),
    exclude_series: Optional[str] = Query(
        None, description="Exclude posts with these series names (comma-separated)"
    ),
    exclude_tags: Optional[str] = Query(
        None, description="Exclude posts with these tags (comma-separated)"
    ),
    no_characters: Optional[bool] = Query(
        None, description="Filter for posts without any characters"
    ),
    no_series: Optional[bool] = Query(None, description="Filter for posts without any series"),
    no_tags: Optional[bool] = Query(None, description="Filter for posts without any tags"),
    date_from: Optional[str] = Query(None, description="Filter posts from this date (YYYY-MM-DD)"),
    date_to: Optional[str] = Query(None, description="Filter posts up to this date (YYYY-MM-DD)"),
    reviewed: Optional[bool] = Query(
        None, description="true = only reviewed posts, false = only posts nobody has reviewed yet"
    ),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(20, ge=1, le=100, description="Results per page"),
    sort_by: str = Query("date", description="Sort field (date)"),
    sort_order: str = Query("desc", description="Sort order (asc or desc)"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Search posts with filters.

    Args:
        q: Full-text search query
        characters: Filter by character names (comma-separated)
        series: Filter by series names (comma-separated)
        tags: Filter by tags (comma-separated)
        no_characters: Filter for posts without any characters
        no_series: Filter for posts without any series
        no_tags: Filter for posts without any tags
        page: Page number (1-indexed)
        limit: Results per page
        current_user: Current authenticated user
        db: Database session

    Returns:
        Search results with pagination
    """
    import logging

    logger = logging.getLogger(__name__)

    # Parse comma-separated values
    character_list = [c.strip() for c in characters.split(",")] if characters else []
    series_list = [s.strip() for s in series.split(",")] if series else []
    tag_list = [t.strip() for t in tags.split(",")] if tags else []

    # Parse exclude filters
    exclude_character_list = (
        [c.strip() for c in exclude_characters.split(",")] if exclude_characters else []
    )
    exclude_series_list = [s.strip() for s in exclude_series.split(",")] if exclude_series else []
    exclude_tag_list = [t.strip() for t in exclude_tags.split(",")] if exclude_tags else []

    # Log date-based search
    if date_from or date_to:
        date_range = f"{date_from or 'start'} to {date_to or 'end'}"
        logger.info(
            f"[DATE] {current_user.patreon_username if current_user else 'anonymous'} searched date range: {date_range}"
        )

    result = post_service.search_posts(
        db,
        query=q,
        characters=character_list,
        series_list=series_list,
        tags=tag_list,
        exclude_characters=exclude_character_list,
        exclude_series=exclude_series_list,
        exclude_tags=exclude_tag_list,
        no_characters=no_characters,
        no_series=no_series,
        no_tags=no_tags,
        date_from=date_from,
        date_to=date_to,
        reviewed=reviewed,
        page=page,
        limit=limit,
        sort_by=sort_by,
        sort_order=sort_order,
        current_user_id=current_user.id if current_user else None,
    )

    # Build search description
    filters = []
    if q:
        filters.append(f"q='{q}'")
    if character_list:
        filters.append(f"chars={character_list}")
    if series_list:
        filters.append(f"series={series_list}")
    if tag_list:
        filters.append(f"tags={tag_list}")
    if exclude_character_list:
        filters.append(f"exclude_chars={exclude_character_list}")
    if exclude_series_list:
        filters.append(f"exclude_series={exclude_series_list}")
    if exclude_tag_list:
        filters.append(f"exclude_tags={exclude_tag_list}")
    if no_characters:
        filters.append("no_characters=True")
    if no_series:
        filters.append("no_series=True")
    if no_tags:
        filters.append("no_tags=True")
    if reviewed is not None:
        filters.append(f"reviewed={reviewed}")

    filter_str = ", ".join(filters) if filters else "no filters"
    total_pages = (result.total + limit - 1) // limit

    logger.info(
        f"[SEARCH] {current_user.patreon_username} searched [{filter_str}] "
        f"-> {result.total} results, page {page}/{total_pages}"
    )

    background_tasks.add_task(
        activity_service.record_search,
        current_user.patreon_username,
        client_ip(request),
        current_user.is_guest,
        page,
        character_list,
        series_list,
        tag_list,
    )

    if current_user.is_guest:
        for p in result.posts:
            p.thumbnail_urls = blur_urls(p.thumbnail_urls)
            p.thumbnail_url = p.thumbnail_urls[0] if p.thumbnail_urls else None

    return result


@router.get("/post-stats")
async def get_post_stats(
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get statistics about published posts including date range and count.

    Args:
        current_user: Current authenticated user
        db: Database session

    Returns:
        Dict with earliest_date, latest_date, and total_count
    """
    return post_service.get_post_date_range(db)


@router.get("/tag-groups")
async def tag_groups(
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """The semantic tag groups in section order: [{slug, name, tags, posts}] (tags and posts in use)."""
    return post_service.get_tag_groups(db)


@router.get("/{post_id}", response_model=Post)
async def get_post(
    post_id: int,
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get post details by ID.

    Args:
        post_id: Post ID
        current_user: Current authenticated user
        db: Database session

    Returns:
        Post details
    """
    post = post_service.get_post_by_id(db, post_id)
    if not post:
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )

    from app.services import tag_service

    tag_service.attach_tag_items(db, [post])

    # Log post view
    import logging

    logger = logging.getLogger(__name__)
    logger.info(
        f"[EDITVIEW] {current_user.patreon_username if current_user else 'anonymous'} viewed post {post_id}"
    )

    if current_user.is_guest:
        data = Post.model_validate(post)
        data.thumbnail_urls, data.thumbnail_sizes = blur_with_sizes(
            data.thumbnail_urls, data.thumbnail_sizes
        )
        data.thumbnail_url = data.thumbnail_urls[0] if data.thumbnail_urls else None
        return data

    return post


@router.post("/{post_id}/view")
async def log_post_view(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Log a full/lightbox view of a post.
    Called by frontend when user opens post in full view modal.

    Args:
        post_id: Post ID
        current_user: Current authenticated user
        db: Database session

    Returns:
        Success message
    """
    # Verify post exists
    post = post_service.get_post_by_id(db, post_id)
    if not post:
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )

    # Log full post view
    import logging

    logger = logging.getLogger(__name__)
    logger.info(
        f"[VIEW] {current_user.patreon_username if current_user else 'anonymous'} "
        f"viewed full post {post_id}: '{post.title}'"
    )

    return {"message": "View logged"}


@router.get("/autocomplete/characters", response_model=List[str])
async def autocomplete_characters(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(10, ge=1, le=100, description="Max results"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get character name autocomplete suggestions.

    Args:
        q: Search query
        limit: Max results
        current_user: Current authenticated user
        db: Database session

    Returns:
        List of character names
    """
    return post_service.get_autocomplete_characters(db, q, limit)


@router.get("/autocomplete/characters-with-series")
async def autocomplete_characters_with_series(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(10, ge=1, le=100, description="Max results"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get character name autocomplete suggestions with their most common series.

    Args:
        q: Search query
        limit: Max results
        current_user: Current authenticated user
        db: Database session

    Returns:
        Dict mapping character names to their most common series
    """
    return post_service.get_character_series_map(db, q, limit)


@router.get("/autocomplete/series", response_model=List[str])
async def autocomplete_series(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(10, ge=1, le=100, description="Max results"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get series name autocomplete suggestions.

    Args:
        q: Search query
        limit: Max results
        current_user: Current authenticated user
        db: Database session

    Returns:
        List of series names
    """
    return post_service.get_autocomplete_series(db, q, limit)


@router.get("/autocomplete/tags", response_model=List[str])
async def autocomplete_tags(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(10, ge=1, le=100, description="Max results"),
    all_tags: bool = Query(False, description="Also tags no post has yet (to add a tag to a post)"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get tag autocomplete suggestions.

    Args:
        q: Search query
        limit: Max results
        all_tags: Include tags that no post has yet
        current_user: Current authenticated user
        db: Database session

    Returns:
        List of tags
    """
    return post_service.get_autocomplete_tags(db, q, limit, all_tags)


@router.get("/browse/months")
async def browse_by_month(
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get posts grouped by month for browsing.

    Args:
        page: Page number (1-indexed)
        limit: Results per page
        current_user: Current authenticated user
        db: Database session

    Returns:
        List of months with their post counts and pagination info
    """
    return post_service.get_browse_by_date(db, "month", page, limit)


@router.get("/browse/days")
async def browse_by_day(
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get posts grouped by day for browsing.

    Args:
        page: Page number (1-indexed)
        limit: Results per page
        current_user: Current authenticated user
        db: Database session

    Returns:
        List of days with their post counts and pagination info
    """
    return post_service.get_browse_by_date(db, "day", page, limit)


@router.get("/browse/{field_type}")
async def browse_posts(
    field_type: str,
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(100, ge=1, le=500, description="Results per page"),
    sort_by: str = Query(
        "count", regex="^(count|alpha)$", description="Sort by count or alphabetically"
    ),
    starts_with: Optional[str] = Query(
        None, max_length=1, description="Filter items starting with this letter (alpha sort only)"
    ),
    group: Optional[str] = Query(
        None, max_length=20, description="Tags only: a semantic tag group slug (see /tag-groups)"
    ),
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get aggregated browse data for characters, series, or tags.

    Args:
        field_type: Type of field to browse ("characters", "series", or "tags")
        page: Page number (1-indexed)
        limit: Results per page
        sort_by: Sort by "count" (default) or "alpha" (alphabetically)
        starts_with: Filter items starting with this letter (only works with alpha sort)
        group: tags only, a semantic tag group slug
        current_user: Current authenticated user
        db: Session = Depends(get_db)

    Returns:
        List of items with their post counts and pagination info
    """
    return post_service.get_browse_data(db, field_type, page, limit, sort_by, starts_with, group)


@router.get("/browse/{field_type}/no-items-count")
async def get_no_items_count(
    field_type: str,
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """
    Get count of posts with no items in the specified field.

    Args:
        field_type: Type of field ("characters", "series", or "tags")
        current_user: Current authenticated user
        db: Database session

    Returns:
        Dict with count of posts with empty array for the field
    """
    return post_service.get_no_items_count(db, field_type)
