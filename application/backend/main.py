from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from auth_router import router as auth_router
from db import ping_db
from lectures_router import router as lectures_router
from vision_router import router as vision_router
from ws_router import router as ws_router

app = FastAPI(title="FaceSense AI Backend", version="0.3.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(lectures_router)
app.include_router(vision_router)
app.include_router(ws_router)


@app.get("/health")
def health_check():
    if not ping_db():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB connection unavailable.",
        )
    return {"status": "ok", "database": "connected"}