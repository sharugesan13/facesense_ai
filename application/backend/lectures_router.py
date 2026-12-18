from datetime import datetime, timedelta, timezone
import secrets
from typing import Literal
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from auth_router import get_current_user, require_role
from db import get_db

router = APIRouter(prefix="/api/lectures", tags=["Lectures & Meetings"])


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _to_oid(value: str, label: str = "ID") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid {label}.")
    return ObjectId(value)


def _generate_meeting_code() -> str:
    return f"FS-{secrets.token_hex(3).upper()}"


class LectureCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    module_name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)
    scheduled_start: datetime
    duration_minutes: int = Field(..., ge=5, le=480)
    enrolled_student_ids: list[str] = Field(default_factory=list)
    class_group: str = Field(default="", max_length=80)
    password: str | None = Field(default=None, max_length=64)
    camera_enabled_default: bool = True
    mic_enabled_default: bool = True


class LectureUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    module_name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    scheduled_start: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=5, le=480)
    enrolled_student_ids: list[str] | None = None
    class_group: str | None = Field(default=None, max_length=80)
    password: str | None = Field(default=None, max_length=64)
    status: Literal["scheduled", "cancelled"] | None = None


class JoinLectureRequest(BaseModel):
    password: str | None = None
    device_type: Literal["laptop", "phone"] = "laptop"
    camera_on: bool = True
    mic_on: bool = True


def _serialize_lecture(doc: dict, include_secret: bool = False) -> dict:
    now = _utc_now()
    started_at = doc.get("started_at")
    ended_at = doc.get("ended_at")
    elapsed_seconds = 0
    if started_at and doc.get("status") == "live":
        elapsed_seconds = max(
            0,
            int(
                (
                    now
                    - started_at.replace(
                        tzinfo=timezone.utc if started_at.tzinfo is None else started_at.tzinfo
                    )
                ).total_seconds()
            ),
        )
    elif started_at and ended_at:
        s_dt = started_at.replace(
            tzinfo=timezone.utc if started_at.tzinfo is None else started_at.tzinfo
        )
        e_dt = ended_at.replace(
            tzinfo=timezone.utc if ended_at.tzinfo is None else ended_at.tzinfo
        )
        elapsed_seconds = max(0, int((e_dt - s_dt).total_seconds()))

    out = {
        "id": str(doc["_id"]),
        "meeting_code": doc["meeting_code"],
        "join_path": f"/student/join/{doc['meeting_code']}",
        "title": doc["title"],
        "module_name": doc["module_name"],
        "description": doc.get("description", ""),
        "lecturer_id": str(doc["lecturer_id"]),
        "lecturer_name": doc.get("lecturer_name", ""),
        "scheduled_start": doc["scheduled_start"].isoformat(),
        "duration_minutes": doc["duration_minutes"],
        "enrolled_student_ids": [str(x) for x in doc.get("enrolled_student_ids", [])],
        "class_group": doc.get("class_group", ""),
        "password_required": bool(doc.get("password")),
        "camera_enabled_default": doc.get("camera_enabled_default", True),
        "mic_enabled_default": doc.get("mic_enabled_default", True),
        "status": doc.get("status", "scheduled"),
        "started_at": started_at.isoformat() if started_at else None,
        "ended_at": ended_at.isoformat() if ended_at else None,
        "elapsed_seconds": elapsed_seconds,
        "active_participants": [
            {
                "student_id": str(p["student_id"]),
                "student_name": p["student_name"],
                "student_code": p.get("student_code", ""),
                "device_type": p.get("device_type", "laptop"),
                "camera_on": p.get("camera_on", True),
                "mic_on": p.get("mic_on", True),
                "joined_at": p["joined_at"].isoformat() if p.get("joined_at") else None,
            }
            for p in doc.get("active_participants", [])
        ],
    }
    if include_secret:
        out["password"] = doc.get("password")
    return out


def _resolve_enrolled_students(db, student_ids: list[str], class_group: str) -> list[str]:
    users = db["users"]
    resolved: set[str] = set()

    for sid in student_ids:
        if ObjectId.is_valid(sid):
            u = users.find_one({"_id": ObjectId(sid), "role": "student"})
            if u:
                resolved.add(str(u["_id"]))
                continue
        u_by_code = users.find_one({"student_id": sid.strip(), "role": "student"})
        if u_by_code:
            resolved.add(str(u_by_code["_id"]))

    if class_group.strip():
        for u in users.find({"role": "student", "department": class_group.strip()}):
            resolved.add(str(u["_id"]))

    return sorted(resolved)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_lecture(
    payload: LectureCreateRequest,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    db = get_db()
    lectures = db["lectures"]

    enrolled_ids = _resolve_enrolled_students(db, payload.enrolled_student_ids, payload.class_group)
    sched_start = (
        payload.scheduled_start
        if payload.scheduled_start.tzinfo
        else payload.scheduled_start.replace(tzinfo=timezone.utc)
    )

    code = _generate_meeting_code()
    while lectures.find_one({"meeting_code": code}):
        code = _generate_meeting_code()

    doc = {
        "meeting_code": code,
        "title": payload.title.strip(),
        "module_name": payload.module_name.strip(),
        "description": payload.description.strip(),
        "lecturer_id": lecturer["_id"],
        "lecturer_name": lecturer["full_name"],
        "scheduled_start": sched_start,
        "duration_minutes": payload.duration_minutes,
        "enrolled_student_ids": enrolled_ids,
        "class_group": payload.class_group.strip(),
        "password": payload.password.strip() if payload.password and payload.password.strip() else None,
        "camera_enabled_default": payload.camera_enabled_default,
        "mic_enabled_default": payload.mic_enabled_default,
        "status": "scheduled",
        "started_at": None,
        "ended_at": None,
        "active_participants": [],
        "created_at": _utc_now(),
        "updated_at": _utc_now(),
    }
    res = lectures.insert_one(doc)
    doc["_id"] = res.inserted_id
    return {"lecture": _serialize_lecture(doc, include_secret=True)}


@router.get("")
def list_lectures(
    status_filter: str | None = Query(default=None, alias="status"),
    module_name: str | None = None,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    query: dict = {}

    if current_user["role"] == "lecturer":
        query["lecturer_id"] = current_user["_id"]
    else:
        uid_str = str(current_user["_id"])
        query["$or"] = [
            {"enrolled_student_ids": uid_str},
            {"enrolled_student_ids": {"$size": 0}},
        ]

    if status_filter:
        query["status"] = status_filter
    if module_name:
        query["module_name"] = {"$regex": module_name.strip(), "$options": "i"}

    docs = list(db["lectures"].find(query).sort("scheduled_start", 1))
    return {
        "lectures": [
            _serialize_lecture(d, include_secret=(current_user["role"] == "lecturer"))
            for d in docs
        ]
    }


@router.get("/my-schedule")
def student_schedule(student: dict = Depends(require_role(["student"]))):
    db = get_db()
    uid_str = str(student["_id"])
    docs = list(
        db["lectures"]
        .find(
            {
                "$or": [
                    {"enrolled_student_ids": uid_str},
                    {"enrolled_student_ids": {"$size": 0}},
                ]
            }
        )
        .sort("scheduled_start", 1)
    )
    now = _utc_now()
    live = [_serialize_lecture(d) for d in docs if d.get("status") == "live"]
    upcoming = [
        _serialize_lecture(d)
        for d in docs
        if d.get("status") == "scheduled"
        and d["scheduled_start"].replace(
            tzinfo=timezone.utc
            if d["scheduled_start"].tzinfo is None
            else d["scheduled_start"].tzinfo
        )
        >= now - timedelta(hours=1)
    ]
    completed = [_serialize_lecture(d) for d in docs if d.get("status") == "completed"]
    cancelled = [_serialize_lecture(d) for d in docs if d.get("status") == "cancelled"]

    return {
        "live_lectures": live,
        "upcoming_lectures": upcoming,
        "completed_lectures": completed,
        "cancelled_lectures": cancelled,
        "timetable": [_serialize_lecture(d) for d in docs if d.get("status") != "cancelled"],
    }


@router.get("/by-code/{meeting_code}")
def get_lecture_by_code(
    meeting_code: str,
    current_user: dict = Depends(get_current_user),
):
    doc = get_db()["lectures"].find_one({"meeting_code": meeting_code.strip().upper()})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture meeting not found.")
    return {"lecture": _serialize_lecture(doc, include_secret=(current_user["role"] == "lecturer"))}


@router.patch("/{lecture_id}")
def update_lecture(
    lecture_id: str,
    payload: LectureUpdateRequest,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    db = get_db()
    oid = _to_oid(lecture_id, "lecture_id")
    doc = db["lectures"].find_one({"_id": oid, "lecturer_id": lecturer["_id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")

    if doc.get("status") == "live":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End or pause the active meeting before editing schedule details.",
        )

    updates: dict = {"updated_at": _utc_now()}
    if payload.title is not None:
        updates["title"] = payload.title.strip()
    if payload.module_name is not None:
        updates["module_name"] = payload.module_name.strip()
    if payload.description is not None:
        updates["description"] = payload.description.strip()
    if payload.scheduled_start is not None:
        updates["scheduled_start"] = (
            payload.scheduled_start
            if payload.scheduled_start.tzinfo
            else payload.scheduled_start.replace(tzinfo=timezone.utc)
        )
    if payload.duration_minutes is not None:
        updates["duration_minutes"] = payload.duration_minutes
    if payload.class_group is not None:
        updates["class_group"] = payload.class_group.strip()
    if payload.enrolled_student_ids is not None:
        grp = payload.class_group if payload.class_group is not None else doc.get("class_group", "")
        updates["enrolled_student_ids"] = _resolve_enrolled_students(
            db, payload.enrolled_student_ids, grp
        )
    if payload.password is not None:
        updates["password"] = payload.password.strip() if payload.password.strip() else None
    if payload.status is not None:
        updates["status"] = payload.status

    db["lectures"].update_one({"_id": oid}, {"$set": updates})
    updated = db["lectures"].find_one({"_id": oid})
    return {"lecture": _serialize_lecture(updated, include_secret=True)}


@router.post("/{lecture_id}/start")
def start_lecture(
    lecture_id: str,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    db = get_db()
    oid = _to_oid(lecture_id, "lecture_id")
    doc = db["lectures"].find_one({"_id": oid, "lecturer_id": lecturer["_id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")
    if doc.get("status") == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot start a cancelled lecture."
        )

    now = _utc_now()
    started_at = doc.get("started_at") or now
    db["lectures"].update_one(
        {"_id": oid},
        {
            "$set": {
                "status": "live",
                "started_at": started_at,
                "ended_at": None,
                "updated_at": now,
            }
        },
    )
    updated = db["lectures"].find_one({"_id": oid})
    return {
        "message": "Meeting started.",
        "lecture": _serialize_lecture(updated, include_secret=True),
    }


@router.post("/{lecture_id}/end")
def end_lecture(
    lecture_id: str,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    db = get_db()
    oid = _to_oid(lecture_id, "lecture_id")
    doc = db["lectures"].find_one({"_id": oid, "lecturer_id": lecturer["_id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")

    now = _utc_now()
    started_at = doc.get("started_at") or now
    s_dt = started_at.replace(
        tzinfo=timezone.utc if started_at.tzinfo is None else started_at.tzinfo
    )
    meeting_seconds = max(0, int((now - s_dt).total_seconds()))

    for att in db["attendance"].find({"lecture_id": oid, "is_currently_in_meeting": True}):
        j_dt = att["joined_at"].replace(
            tzinfo=timezone.utc if att["joined_at"].tzinfo is None else att["joined_at"].tzinfo
        )
        session_sec = max(0, int((now - j_dt).total_seconds()))
        total_sec = int(att.get("duration_seconds", 0)) + session_sec
        pct = (
            min(100.0, round((total_sec / meeting_seconds) * 100.0, 1))
            if meeting_seconds > 0
            else 100.0
        )
        db["attendance"].update_one(
            {"_id": att["_id"]},
            {
                "$set": {
                    "left_at": now,
                    "is_currently_in_meeting": False,
                    "duration_seconds": total_sec,
                    "attendance_percentage": pct,
                }
            },
        )

    db["lectures"].update_one(
        {"_id": oid},
        {
            "$set": {
                "status": "completed",
                "ended_at": now,
                "active_participants": [],
                "updated_at": now,
            }
        },
    )
    updated = db["lectures"].find_one({"_id": oid})
    return {
        "message": "Meeting ended.",
        "lecture": _serialize_lecture(updated, include_secret=True),
    }


@router.post("/{lecture_id}/join")
def join_lecture(
    lecture_id: str,
    payload: JoinLectureRequest,
    student: dict = Depends(require_role(["student"])),
):
    db = get_db()
    oid = _to_oid(lecture_id, "lecture_id")
    lecture = db["lectures"].find_one({"_id": oid})
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")

    if lecture.get("status") not in ("scheduled", "live"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot join a lecture with status '{lecture.get('status')}'.",
        )

    stored_pw = (lecture.get("password") or "").strip()
    entered_pw = (getattr(payload, "password", None) or "").strip()
    if stored_pw and entered_pw and entered_pw != stored_pw:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid meeting password.",
        )

    uid_str = str(student["_id"])
    enrolled = lecture.get("enrolled_student_ids", [])
    if enrolled and uid_str not in enrolled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not enrolled in this lecture.",
        )

    other_live = db["lectures"].find_one(
        {
            "_id": {"$ne": oid},
            "status": "live",
            "active_participants.student_id": uid_str,
        }
    )
    if other_live:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"You are already in another active meeting ('{other_live['title']}'). "
                "Leave it before joining a new one."
            ),
        )

    now = _utc_now()
    participant_entry = {
        "student_id": uid_str,
        "student_name": student["full_name"],
        "student_code": student.get("student_id", ""),
        "device_type": payload.device_type,
        "camera_on": payload.camera_on,
        "mic_on": payload.mic_on,
        "joined_at": now,
    }

    db["lectures"].update_one(
        {"_id": oid},
        {
            "$pull": {"active_participants": {"student_id": uid_str}},
        },
    )
    db["lectures"].update_one(
        {"_id": oid},
        {
            "$push": {"active_participants": participant_entry},
            "$set": {"updated_at": now},
        },
    )

    existing_att = db["attendance"].find_one({"lecture_id": oid, "student_id": student["_id"]})
    if existing_att:
        db["attendance"].update_one(
            {"_id": existing_att["_id"]},
            {
                "$set": {
                    "joined_at": now,
                    "left_at": None,
                    "is_currently_in_meeting": True,
                    "device_type": payload.device_type,
                }
            },
        )
    else:
        db["attendance"].insert_one(
            {
                "lecture_id": oid,
                "lecture_title": lecture["title"],
                "module_name": lecture["module_name"],
                "student_id": student["_id"],
                "student_name": student["full_name"],
                "student_code": student.get("student_id", ""),
                "device_type": payload.device_type,
                "joined_at": now,
                "left_at": None,
                "duration_seconds": 0,
                "attendance_percentage": 0.0,
                "is_currently_in_meeting": True,
            }
        )

    updated_lecture = db["lectures"].find_one({"_id": oid})
    return {
        "message": "Joined meeting.",
        "lecture": _serialize_lecture(updated_lecture),
    }


@router.post("/{lecture_id}/leave")
def leave_lecture(
    lecture_id: str,
    student: dict = Depends(require_role(["student"])),
):
    db = get_db()
    oid = _to_oid(lecture_id, "lecture_id")
    lecture = db["lectures"].find_one({"_id": oid})
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")

    uid_str = str(student["_id"])
    now = _utc_now()

    db["lectures"].update_one(
        {"_id": oid},
        {
            "$pull": {"active_participants": {"student_id": uid_str}},
            "$set": {"updated_at": now},
        },
    )

    att = db["attendance"].find_one({"lecture_id": oid, "student_id": student["_id"]})
    if att and att.get("joined_at"):
        j_dt = att["joined_at"].replace(
            tzinfo=timezone.utc if att["joined_at"].tzinfo is None else att["joined_at"].tzinfo
        )
        added_sec = max(0, int((now - j_dt).total_seconds()))
        total_sec = int(att.get("duration_seconds", 0)) + added_sec

        started_at = lecture.get("started_at")
        pct = att.get("attendance_percentage", 0.0)
        if started_at:
            s_dt = started_at.replace(
                tzinfo=timezone.utc if started_at.tzinfo is None else started_at.tzinfo
            )
            end_ref = lecture.get("ended_at") or now
            e_dt = end_ref.replace(
                tzinfo=timezone.utc if end_ref.tzinfo is None else end_ref.tzinfo
            )
            total_meeting_sec = max(1, int((e_dt - s_dt).total_seconds()))
            pct = min(100.0, round((total_sec / total_meeting_sec) * 100.0, 1))

        db["attendance"].update_one(
            {"_id": att["_id"]},
            {
                "$set": {
                    "left_at": now,
                    "is_currently_in_meeting": False,
                    "duration_seconds": total_sec,
                    "attendance_percentage": pct,
                }
            },
        )

    return {"message": "Left meeting."}


@router.get("/{lecture_id}/participants")
def get_participants(
    lecture_id: str,
    current_user: dict = Depends(get_current_user),
):
    oid = _to_oid(lecture_id, "lecture_id")
    lecture = get_db()["lectures"].find_one({"_id": oid})
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")
    participants = _serialize_lecture(lecture)["active_participants"]
    return {"count": len(participants), "participants": participants}


@router.get("/attendance/history")
def student_attendance_history(student: dict = Depends(require_role(["student"]))):
    records = list(
        get_db()["attendance"]
        .find({"student_id": student["_id"]})
        .sort("joined_at", -1)
    )
    serialized = [
        {
            "id": str(r["_id"]),
            "lecture_id": str(r["lecture_id"]),
            "lecture_title": r.get("lecture_title", ""),
            "module_name": r.get("module_name", ""),
            "device_type": r.get("device_type", "laptop"),
            "joined_at": r["joined_at"].isoformat() if r.get("joined_at") else None,
            "left_at": r["left_at"].isoformat() if r.get("left_at") else None,
            "duration_seconds": r.get("duration_seconds", 0),
            "attendance_percentage": r.get("attendance_percentage", 0.0),
            "is_currently_in_meeting": r.get("is_currently_in_meeting", False),
        }
        for r in records
    ]
    avg_pct = (
        round(sum(x["attendance_percentage"] for x in serialized) / len(serialized), 1)
        if serialized
        else 0.0
    )
    return {
        "records": serialized,
        "attended_count": len(serialized),
        "average_attendance_percentage": avg_pct,
    }


@router.get("/{lecture_id}/attendance")
def lecture_attendance(
    lecture_id: str,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    oid = _to_oid(lecture_id, "lecture_id")
    lecture = get_db()["lectures"].find_one({"_id": oid, "lecturer_id": lecturer["_id"]})
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found.")

    records = list(get_db()["attendance"].find({"lecture_id": oid}).sort("joined_at", 1))
    return {
        "lecture_id": lecture_id,
        "records": [
            {
                "student_id": str(r["student_id"]),
                "student_name": r.get("student_name", ""),
                "student_code": r.get("student_code", ""),
                "device_type": r.get("device_type", "laptop"),
                "joined_at": r["joined_at"].isoformat() if r.get("joined_at") else None,
                "left_at": r["left_at"].isoformat() if r.get("left_at") else None,
                "duration_seconds": r.get("duration_seconds", 0),
                "attendance_percentage": r.get("attendance_percentage", 0.0),
                "is_currently_in_meeting": r.get("is_currently_in_meeting", False),
            }
            for r in records
        ],
    }