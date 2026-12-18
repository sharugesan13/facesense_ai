import os
from dotenv import load_dotenv
from pymongo import ASCENDING, MongoClient

load_dotenv()

MONGODB_URI = os.environ["MONGODB_URI"]
MONGODB_DB_NAME = os.environ.get("MONGODB_DB_NAME", "facesense_ai")

_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
    return _client


def get_db():
    db = get_client()[MONGODB_DB_NAME]
    db["users"].create_index([("email", ASCENDING)], unique=True)
    db["lectures"].create_index([("meeting_code", ASCENDING)], unique=True)
    db["lectures"].create_index([("lecturer_id", ASCENDING), ("scheduled_start", ASCENDING)])
    db["attendance"].create_index([("lecture_id", ASCENDING), ("student_id", ASCENDING)], unique=True)
    db["expression_logs"].create_index([("lecture_id", ASCENDING), ("timestamp", ASCENDING)])
    db["activity_suggestions"].create_index([("lecture_id", ASCENDING), ("created_at", ASCENDING)])
    return db


def ping_db() -> bool:
    try:
        res = get_client().admin.command("ping")
        return bool(res.get("ok"))
    except Exception:
        return False