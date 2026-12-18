from datetime import datetime, timezone
from typing import Literal
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from pydantic import BaseModel, EmailStr, Field

from auth_utils import create_access_token, decode_access_token, hash_password, verify_password
from db import get_db

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
bearer_scheme = HTTPBearer(auto_error=False)


class StudentRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    student_id: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    department: str = Field(..., min_length=2, max_length=120)
    enrolled_modules: list[str] = Field(default_factory=list)


class LecturerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    lecturer_id: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    department: str = Field(..., min_length=2, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


def _serialize_user(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "role": doc["role"],
        "full_name": doc["full_name"],
        "email": doc["email"],
        "department": doc.get("department", ""),
        "student_id": doc.get("student_id"),
        "lecturer_id": doc.get("lecturer_id"),
        "enrolled_modules": doc.get("enrolled_modules", []),
        "is_approved": doc.get("is_approved", True),
        "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
    }


@router.post("/register/student", status_code=status.HTTP_201_CREATED)
def register_student(payload: StudentRegisterRequest):
    users = get_db()["users"]
    email_norm = payload.email.strip().lower()

    if users.find_one({"email": email_norm}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    doc = {
        "role": "student",
        "full_name": payload.full_name.strip(),
        "student_id": payload.student_id.strip(),
        "email": email_norm,
        "password_hash": hash_password(payload.password),
        "department": payload.department.strip(),
        "enrolled_modules": [m.strip() for m in payload.enrolled_modules if m.strip()],
        "is_approved": True,
        "created_at": datetime.now(timezone.utc),
    }
    result = users.insert_one(doc)
    doc["_id"] = result.inserted_id

    token = create_access_token(str(doc["_id"]), doc["email"], "student")
    return {
        "access_token": token,
        "token_type": "bearer",
        "redirect_to": "/student/dashboard",
        "user": _serialize_user(doc),
    }


@router.post("/register/lecturer", status_code=status.HTTP_201_CREATED)
def register_lecturer(payload: LecturerRegisterRequest):
    users = get_db()["users"]
    email_norm = payload.email.strip().lower()

    if users.find_one({"email": email_norm}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    # Set is_approved to False if you want admin approval before lecturer login
    doc = {
        "role": "lecturer",
        "full_name": payload.full_name.strip(),
        "lecturer_id": payload.lecturer_id.strip(),
        "email": email_norm,
        "password_hash": hash_password(payload.password),
        "department": payload.department.strip(),
        "is_approved": True,
        "created_at": datetime.now(timezone.utc),
    }
    result = users.insert_one(doc)
    doc["_id"] = result.inserted_id

    token = create_access_token(str(doc["_id"]), doc["email"], "lecturer")
    return {
        "access_token": token,
        "token_type": "bearer",
        "redirect_to": "/lecturer/dashboard",
        "user": _serialize_user(doc),
    }


@router.post("/login")
def login(payload: LoginRequest):
    users = get_db()["users"]
    email_norm = payload.email.strip().lower()

    user = users.find_one({"email": email_norm})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.get("is_approved", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Lecturer account is pending approval.",
        )

    role = user["role"]
    redirect_to = "/lecturer/dashboard" if role == "lecturer" else "/student/dashboard"
    token = create_access_token(str(user["_id"]), user["email"], role)

    return {
        "access_token": token,
        "token_type": "bearer",
        "redirect_to": redirect_to,
        "user": _serialize_user(user),
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authentication token.",
        )

    try:
        claims = decode_access_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired.",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials.",
        )

    user_id = claims.get("sub")
    if not user_id or not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
        )

    user = get_db()["users"].find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
        )
    return user


def require_role(allowed_roles: list[Literal["lecturer", "student"]]):
    def _role_checker(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this resource.",
            )
        return user

    return _role_checker


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {"user": _serialize_user(current_user)}