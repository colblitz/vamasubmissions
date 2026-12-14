"""Admin Stats API endpoints.

Site usage statistics for the owner, from the site_activity_daily table (written as events happen).
"""

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.services import activity_service
from app.services.user_service import get_current_owner_user

router = APIRouter()


@router.get("/site-stats")
async def get_stats(
    period: Literal["day", "week", "month", "all"] = Query(
        "all", description="Time window: day, week, month, or all"
    ),
    current_user: User = Depends(get_current_owner_user),
    db: Session = Depends(get_db),
):
    """
    Return site usage statistics for the given time period.

    Returns:
        - unique_visitors_by_login / visitor_names_by_login: patrons who logged in
        - unique_visitors_by_search / visitor_names_by_search: patrons who searched
        - unique_visitors_by_guest_ip / guest_ips: distinct IPs of guests (password login), with their searches
        - searches_per_user: list of {username, count} sorted by count desc
        - most_popular_chars / _series / _tags: top searched terms
    """
    return activity_service.get_stats(db, period)
