"""Test setup: a throwaway copy of the development database (createdb -T), so nothing real is touched.

DEV_TEMPLATE_DB=vama_rework venv/bin/pytest tests
"""

import os
import subprocess

import pytest

TEMPLATE = os.environ.get("DEV_TEMPLATE_DB", "vama_rework")
TEST_DB = "vama_pytest"

subprocess.run(["dropdb", "--if-exists", TEST_DB], check=True)
subprocess.run(["createdb", "-T", TEMPLATE, TEST_DB], check=True)
os.environ["DATABASE_URL"] = "postgresql:///" + TEST_DB
os.environ.setdefault("PATREON_CLIENT_ID", "x")
os.environ.setdefault("PATREON_CLIENT_SECRET", "x")
os.environ.setdefault("PATREON_REDIRECT_URI", "http://localhost")
os.environ.setdefault("PATREON_CREATOR_ID", "1")
os.environ.setdefault("SECRET_KEY", "test-secret")

from fastapi.testclient import TestClient  # noqa: E402

from app.api import auth as auth_api  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.core.database import SessionLocal  # noqa: E402
from app.core.security import create_access_token  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402


def _user(db, patreon_id, role):
    u = db.query(User).filter(User.patreon_id == patreon_id).first()
    if not u:
        u = User(
            patreon_id=patreon_id,
            patreon_username=patreon_id,
            role=role,
            patron_status="active_patron",
        )
        db.add(u)
        db.commit()
        db.refresh(u)
    return u


@pytest.fixture(scope="session")
def client():
    return TestClient(app)


@pytest.fixture()
def db():
    s = SessionLocal()
    yield s
    s.close()


@pytest.fixture(scope="session")
def patron():
    s = SessionLocal()
    u = _user(s, "test-patron", "patron")
    h = {"Authorization": "Bearer " + create_access_token({"user_id": u.id})}
    s.close()
    return {"id": u.id, "headers": h}


@pytest.fixture(scope="session")
def admin():
    s = SessionLocal()
    u = _user(s, "test-admin", "admin")
    h = {"Authorization": "Bearer " + create_access_token({"user_id": u.id})}
    s.close()
    return {"id": u.id, "headers": h}


@pytest.fixture()
def guest(client):
    old = settings.guest_password
    settings.guest_password = "open-sesame"
    auth_api._guest_failures.clear()
    r = client.post("/api/auth/guest", json={"password": "open-sesame"})
    assert r.status_code == 200
    yield {"headers": {"Authorization": "Bearer " + r.json()["access_token"]}, "login": r.json()}
    settings.guest_password = old
    auth_api._guest_failures.clear()


@pytest.fixture(scope="session")
def owner():
    s = SessionLocal()
    u = _user(s, "test-owner", "owner")
    h = {"Authorization": "Bearer " + create_access_token({"user_id": u.id})}
    s.close()
    return {"id": u.id, "headers": h}


def pytest_sessionfinish(session, exitstatus):
    from app.core.database import engine

    engine.dispose()
    subprocess.run(["dropdb", "--if-exists", TEST_DB])
