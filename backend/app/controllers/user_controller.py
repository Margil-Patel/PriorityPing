"""
user_controller.py — /api/users/* routes

Routes:
  POST /api/users/register        — Create a new user
  GET  /api/users/{user_id}       — Get user profile
  PUT  /api/users/{user_id}/preferences — Update category filter preferences
  PUT  /api/users/{user_id}/groups      — Save selected WA groups to monitor
  PUT  /api/users/{user_id}/fcm-token   — Update Expo Push token
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict
from datetime import datetime

from app.models.user import User

router = APIRouter(prefix="/api/users", tags=["users"])


# ── Schemas ───────────────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    phone: str
    name: Optional[str] = None
    fcm_token: Optional[str] = None


class UserOut(BaseModel):
    id: str
    phone: str
    name: Optional[str]
    fcm_token: Optional[str]
    synced_groups: List[str]
    preferences: Dict[str, bool]
    created_at: str
    last_active: str


class PreferencesRequest(BaseModel):
    preferences: Dict[str, bool]


class GroupsRequest(BaseModel):
    group_ids: List[str]


class FCMTokenRequest(BaseModel):
    fcm_token: str


# ── Helpers ───────────────────────────────────────────────────────────────────
def user_to_out(user: User) -> UserOut:
    return UserOut(
        id=str(user.id),
        phone=user.phone,
        name=user.name,
        fcm_token=user.fcm_token,
        synced_groups=user.synced_groups,
        preferences=user.preferences,
        created_at=user.created_at.isoformat(),
        last_active=user.last_active.isoformat(),
    )


# ── Routes ────────────────────────────────────────────────────────────────────
@router.post("/register", response_model=UserOut, status_code=201)
async def register_user(payload: RegisterRequest):
    """Register a new user or return existing user by phone number."""
    existing = await User.find_one(User.phone == payload.phone)
    if existing:
        # Update FCM token if provided
        if payload.fcm_token:
            existing.fcm_token = payload.fcm_token
            existing.last_active = datetime.utcnow()
            await existing.save()
        return user_to_out(existing)

    user = User(
        phone=payload.phone,
        name=payload.name,
        fcm_token=payload.fcm_token,
    )
    await user.insert()
    return user_to_out(user)


@router.get("/{user_id}", response_model=UserOut)
async def get_user(user_id: str):
    """Get user profile and preferences by MongoDB ObjectId."""
    user = await User.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user_to_out(user)


@router.put("/{user_id}/preferences", response_model=UserOut)
async def update_preferences(user_id: str, payload: PreferencesRequest):
    """Update the user's category filter toggles."""
    user = await User.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.preferences.update(payload.preferences)
    user.last_active = datetime.utcnow()
    await user.save()
    return user_to_out(user)


@router.put("/{user_id}/groups", response_model=UserOut)
async def update_groups(user_id: str, payload: GroupsRequest):
    """Save the list of WhatsApp group JIDs the user wants to monitor."""
    user = await User.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.synced_groups = payload.group_ids
    user.last_active = datetime.utcnow()
    await user.save()
    return user_to_out(user)


@router.put("/{user_id}/fcm-token", response_model=UserOut)
async def update_fcm_token(user_id: str, payload: FCMTokenRequest):
    """Update the Expo Push / FCM token for a user."""
    user = await User.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.fcm_token = payload.fcm_token
    user.last_active = datetime.utcnow()
    await user.save()
    return user_to_out(user)
