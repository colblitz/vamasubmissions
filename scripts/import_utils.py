"""
Shared utility functions for Patreon post import scripts.

This module contains common functionality used by:
- import_posts_local.py
- redownload_thumbnails.py

Functions:
- Thumbnail filename generation
- Browser cookie detection
- Image downloading
- Gallery-dl execution
"""

import json
import os
import platform
import shutil
import sqlite3
import subprocess
import tempfile
import uuid
from pathlib import Path
from typing import Dict, Optional, Tuple
from urllib.parse import urlparse
from urllib.request import urlopen, Request


# ============================================================================
# Thumbnail Filename Utilities
# ============================================================================

def generate_thumbnail_filename(post_id: str, ordinal: int, extension: str) -> str:
    """
    Generate thumbnail filename with UUID.
    
    Format: [postid]-t-[ordinal]-[uuid].[ext]
    Example: 129090487-t-000-a1b2c3d4.png
    
    Args:
        post_id: Patreon post ID
        ordinal: Image ordinal (0-indexed)
        extension: File extension (without dot)
    
    Returns:
        Filename string
    """
    short_uuid = uuid.uuid4().hex[:8]
    ordinal_str = f"{ordinal:03d}"
    extension = extension.lstrip(".")
    return f"{post_id}-t-{ordinal_str}-{short_uuid}.{extension}"


def get_file_extension(filename: str) -> str:
    """
    Extract file extension from filename (without dot).
    
    Args:
        filename: Filename or path
    
    Returns:
        Extension in lowercase (e.g., "png", "jpg")
    """
    ext = Path(filename).suffix.lstrip(".")
    return ext.lower()


# ============================================================================
# Browser Cookie Detection
# ============================================================================

def find_chrome_profile_with_patreon_cookies() -> Tuple[Optional[str], Optional[Path]]:
    """
    Auto-detect which Chrome profile has Patreon cookies.
    
    Returns:
        Tuple of (profile_name, cookie_file_path) or (None, None) if not found
    """
    system = platform.system()
    
    # Get Chrome user data directory
    if system == "Darwin":  # macOS
        chrome_dir = Path.home() / "Library/Application Support/Google/Chrome"
    elif system == "Linux":
        chrome_dir = Path.home() / ".config/google-chrome"
    elif system == "Windows":
        chrome_dir = Path.home() / "AppData/Local/Google/Chrome/User Data"
    else:
        return None, None
    
    if not chrome_dir.exists():
        return None, None
    
    # Common profile names to check
    profile_names = ["Default", "Profile 1", "Profile 2", "Profile 3", "Profile 4", "Profile 5"]
    
    for profile_name in profile_names:
        cookie_file = chrome_dir / profile_name / "Cookies"
        
        if not cookie_file.exists():
            continue
        
        # Try to check if this profile has Patreon cookies
        try:
            # Make a copy to avoid locking issues
            with tempfile.NamedTemporaryFile(delete=False) as tmp:
                tmp_path = tmp.name
            
            shutil.copy2(cookie_file, tmp_path)
            
            conn = sqlite3.connect(tmp_path)
            cursor = conn.cursor()
            
            # Check for patreon.com cookies
            cursor.execute("SELECT COUNT(*) FROM cookies WHERE host_key LIKE '%patreon.com%'")
            count = cursor.fetchone()[0]
            
            conn.close()
            Path(tmp_path).unlink()
            
            if count > 0:
                print(f"[INFO] Found Patreon cookies in Chrome profile: {profile_name}")
                return profile_name, cookie_file
        
        except Exception:
            # Skip profiles we can't read
            continue
    
    return None, None


def get_patreon_cookies_via_gallery_dl(chrome_profile: str) -> dict:
    """
    Use gallery-dl's Python API to read and decrypt Chrome cookies directly,
    without invoking the CLI (which fails when the Patreon URL scrape fails).

    gallery-dl handles OS keychain / AES-GCM decryption correctly on Linux.

    Args:
        chrome_profile: Chrome profile name (e.g. "Default", "Profile 1")

    Returns:
        Dict mapping cookie name → value for patreon.com
    """
    try:
        from gallery_dl import cookies as gdl_cookies

        # load_cookies expects a 5-tuple: (browser, profile, keyring, container, domain)
        cookie_list = gdl_cookies.load_cookies(("chrome", chrome_profile, None, None, None))
        cookies = {c.name: c.value for c in cookie_list if "patreon" in c.domain}
        return cookies

    except Exception as e:
        print(f"[ERROR] gallery-dl cookie extraction failed: {e}")
        return {}


def get_chrome_cookies_linux(cookie_file: Path, url: str) -> dict:
    """
    Read and decrypt Chrome cookies from a SQLite file on Linux,
    without touching the GNOME keyring / libsecret.

    On Linux, Chrome encrypts cookies with AES-128-CBC using a key derived
    via PBKDF2-SHA1 from the fixed passphrase "peanuts" (when no keyring is
    available, which is the common headless / CI case).  Cookies whose value
    starts with "v10" use this scheme; older cookies are stored in plaintext.

    Args:
        cookie_file: Path to Chrome's Cookies SQLite file
        url: URL whose domain's cookies we want (e.g. "https://www.patreon.com")

    Returns:
        Dict mapping cookie name → value for the given domain
    """
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    from cryptography.hazmat.primitives import hashes, padding
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    from cryptography.hazmat.backends import default_backend

    # Derive the decryption key exactly as Chrome does on Linux
    SALT = b"saltysalt"
    IV = b" " * 16
    KEY_LEN = 16
    ITERATIONS = 1
    PASSPHRASE = b"peanuts"

    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA1(),
        length=KEY_LEN,
        salt=SALT,
        iterations=ITERATIONS,
        backend=default_backend(),
    )
    key = kdf.derive(PASSPHRASE)

    def decrypt_value(encrypted: bytes) -> str:
        """Decrypt a single cookie value."""
        # v10 prefix marks AES-CBC encrypted values
        if encrypted[:3] == b"v10":
            encrypted = encrypted[3:]
            cipher = Cipher(algorithms.AES(key), modes.CBC(IV), backend=default_backend())
            decryptor = cipher.decryptor()
            decrypted = decryptor.update(encrypted) + decryptor.finalize()
            # Remove PKCS7 padding
            unpadder = padding.PKCS7(128).unpadder()
            decrypted = unpadder.update(decrypted) + unpadder.finalize()
            return decrypted.decode("utf-8", errors="ignore")
        # Plaintext (legacy)
        if isinstance(encrypted, bytes):
            return encrypted.decode("utf-8", errors="ignore")
        return encrypted

    # Extract the host to match against
    parsed = urlparse(url)
    host = parsed.netloc  # e.g. "www.patreon.com"
    # Build a pattern that matches "patreon.com" and ".patreon.com"
    # Chrome stores cookies with host_key like ".patreon.com" or "www.patreon.com"
    domain_parts = host.split(".")
    if len(domain_parts) >= 2:
        base_domain = ".".join(domain_parts[-2:])  # "patreon.com"
    else:
        base_domain = host

    cookies: dict = {}

    # Work on a copy to avoid locking issues with a running Chrome
    with tempfile.NamedTemporaryFile(delete=False, suffix=".db") as tmp:
        tmp_path = tmp.name
    try:
        shutil.copy2(cookie_file, tmp_path)
        conn = sqlite3.connect(tmp_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute(
            "SELECT name, value, encrypted_value, host_key "
            "FROM cookies "
            "WHERE host_key LIKE ?",
            (f"%{base_domain}%",),
        )
        for row in cursor.fetchall():
            name = row["name"]
            value = row["value"]
            encrypted_value = row["encrypted_value"]

            if encrypted_value:
                try:
                    value = decrypt_value(encrypted_value)
                except Exception:
                    # Fall back to plaintext value
                    pass

            cookies[name] = value
        conn.close()
    finally:
        Path(tmp_path).unlink(missing_ok=True)

    # Drop any cookies whose value can't be sent in an HTTP header (latin-1 only)
    safe_cookies = {}
    for name, value in cookies.items():
        try:
            value.encode("latin-1")
            safe_cookies[name] = value
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass

    return safe_cookies


def test_browser_cookies(browser_str: str) -> bool:
    """
    Test if browser profile has valid Patreon cookies.
    
    Args:
        browser_str: Browser string for gallery-dl (e.g., "chrome:Profile 1")
    
    Returns:
        True if cookies found, False otherwise
    """
    try:
        # Run gallery-dl with --cookies-from-browser to test
        result = subprocess.run(
            ["gallery-dl", "--cookies-from-browser", browser_str, "--list-keywords", 
             "https://www.patreon.com/posts/129090487"],
            capture_output=True,
            text=True,
            timeout=10
        )
        
        # If no error and cookies were extracted, it worked
        return "Extracted" in result.stderr and "cookies" in result.stderr
    except (subprocess.TimeoutExpired, subprocess.CalledProcessError, FileNotFoundError):
        return False


def detect_browser_with_patreon_cookies() -> Optional[str]:
    """
    Auto-detect which browser profile has Patreon cookies.
    
    Returns:
        Browser string for gallery-dl (e.g., "chrome:Profile 1") or None
    """
    print("[INFO] Auto-detecting browser with Patreon cookies...")
    
    # Try Chrome profiles
    chrome_profiles = ["Profile 1", "Profile 2", "Default", "Profile 3"]
    for profile in chrome_profiles:
        browser_str = f"chrome:{profile}"
        if test_browser_cookies(browser_str):
            print(f"[SUCCESS] Found Patreon cookies in Chrome {profile}")
            return browser_str
    
    # Try Firefox
    if test_browser_cookies("firefox"):
        print("[SUCCESS] Found Patreon cookies in Firefox")
        return "firefox"
    
    # Try Safari
    if test_browser_cookies("safari"):
        print("[SUCCESS] Found Patreon cookies in Safari")
        return "safari"
    
    print("[ERROR] Could not find Patreon cookies in any browser")
    return None


# ============================================================================
# Image Downloading
# ============================================================================

def download_single_image(url: str, output_path: str, timeout: int = 60) -> bool:
    """
    Download a single image from URL to output path.
    Skips if file already exists (idempotent/resumable).
    
    Args:
        url: Image URL
        output_path: Path to save file (string or Path)
        timeout: Download timeout in seconds
    
    Returns:
        True if successful or already exists, False otherwise
    """
    # Convert to Path if string
    output_path = Path(output_path) if isinstance(output_path, str) else output_path
    
    # Check if file already exists (idempotent/resumable)
    if output_path.exists() and output_path.stat().st_size > 0:
        print(f"[SKIP] Already exists: {output_path.name}")
        return True
    
    try:
        # Create request with user agent to avoid blocks
        req = Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        
        with urlopen(req, timeout=timeout) as response:
            with open(output_path, 'wb') as f:
                f.write(response.read())
        
        return True
    
    except Exception as e:
        print(f"[ERROR] Failed to download {output_path.name}: {e}")
        return False


# ============================================================================
# Gallery-dl Execution
# ============================================================================

def run_gallery_dl_for_post(
    post_id: str,
    cookies_dict: dict,
    temp_dir: Path
) -> Optional[Dict]:
    """
    Fetch metadata for a single Patreon post via the Patreon API.

    Replaces the old gallery-dl CLI approach, which broke when Patreon
    stopped embedding bootstrap data in the page HTML.

    Args:
        post_id: Patreon post ID
        cookies_dict: Dict of Patreon cookies (from get_patreon_cookies_via_gallery_dl)
        temp_dir: Unused, kept for API compatibility

    Returns:
        Post metadata dict with keys: id, title, published_at, url, images
        where each image has: file_name, image_urls, download_url
        Returns None on error.
    """
    import requests as _requests

    url = f"https://www.patreon.com/api/posts/{post_id}"
    params = {
        "include": "images,attachments,media",
        "fields[post]": "published_at,title,url,patreon_url",
        "fields[media]": "id,image_urls,download_url,metadata,file_name",
        "json-api-version": "1.0",
    }

    try:
        r = _requests.get(url, params=params, cookies=cookies_dict, timeout=30)
        r.raise_for_status()
        data = r.json()

        post_data = data.get("data", {})
        attributes = post_data.get("attributes", {})

        # Build image list from included media objects
        ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp", "avif"}
        included = data.get("included", [])
        images = []
        for item in included:
            if item.get("type") != "media":
                continue
            attrs = item.get("attributes", {})
            file_name = attrs.get("file_name", "")
            # Skip non-image files (e.g. zip attachments)
            ext = Path(file_name).suffix.lstrip(".").lower()
            if ext and ext not in ALLOWED_IMAGE_EXTENSIONS:
                continue
            images.append({
                "file_name": file_name,
                "image_urls": attrs.get("image_urls", {}),
                "download_url": attrs.get("download_url", ""),
            })

        return {
            "id": post_id,
            "title": attributes.get("title", "Untitled"),
            "published_at": attributes.get("published_at", ""),
            "url": attributes.get("url", ""),
            "images": images,
        }

    except Exception as e:
        print(f"[WARNING] API fetch failed for post {post_id}: {e}")
        return None
