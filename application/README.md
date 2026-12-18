# FaceSense AI — Real-Time Facial Expression Recognition & Classroom Engagement Platform

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue?logo=python&logoColor=white)](https://www.python.org/) [![PyTorch](https://img.shields.io/badge/PyTorch-MPS%20%7C%20CUDA%20%7C%20CPU-ee4c2c?logo=pytorch&logoColor=white)](https://pytorch.org/) [![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/) [![React](https://img.shields.io/badge/React%20%2B%20Vite-Frontend-61dafb?logo=react&logoColor=black)](https://vitejs.dev/) [![MongoDB](https://img.shields.io/badge/MongoDB-facesense__ai-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/) [![Test Accuracy](https://img.shields.io/badge/FER2013%20Test%20Acc-72.33%25-success)](#experimental-benchmarks--ablation-study) [![Macro F1](https://img.shields.io/badge/Macro%20F1-0.7092-informational)](#experimental-benchmarks--ablation-study)

**FaceSense AI** is a full-stack classroom engagement and facial expression analysis platform built for **PUSL3123: AI and Machine Learning (Assessment 2)**. It pairs a fine-tuned **ConvNeXt-Tiny** deep learning model (trained on FER2013 with Focal Loss and Test-Time Augmentation) with a **FastAPI** backend, **React + Vite** frontend, **WebSocket** live updates, and **MongoDB** expression logging.

> **Ethical & Scope Boundary:** Facial expression predictions represent classifications of **visible facial appearances only**. They are not definitive assessments of a person's internal emotional state, mental state, or classroom attention.

---

## System Overview & Key Capabilities

* **End-to-End Live Inference Pipeline:** Captures webcam frames, detects faces via OpenCV Haar Cascade (`haarcascade_frontalface_default.xml`), applies `12%` bounding-box padding (`FACE_PAD_RATIO = 0.12`), runs train-consistent `224×224` 3-channel grayscale ImageNet-normalized preprocessing, and performs inference accelerated on Apple Silicon (`mps`, with CUDA/CPU fallback).
* **Temporal Probability Smoothing (EMA):** Applies an Exponential Moving Average filter (`EMA_ALPHA = 0.35`) to reduce single-frame label jitter caused by blinks or minor head motion, resetting automatically when no face is detected.
* **Role-Based Classroom Workflow:** Supports lecturer and student flows with JWT authentication, lecture creation/joining via meeting codes, live WebSocket room updates (`/ws/lectures/...`), and activity suggestion approval/rejection.
* **Structured Telemetry Persistence:** Logs detected face frames (`predicted_expression`, `confidence`, all 7 class `probabilities`, `bbox`, `student_id`, `lecture_id`, and UTC `timestamp`) into MongoDB (`facesense_ai.expression_logs`).
* **Dual Deployment Modes:** Includes both the full-stack **FaceSense AI** web application (`application/`) and a standalone desktop webcam script (`03_webcam_demo.py`).

---

## Experimental Benchmarks & Ablation Study

Evaluated on **FER2013** (28,709 training images split 85/15 stratified into 24,402 train / 4,307 validation; 7,178 held-out test images strictly isolated until final testing). Models were ranked using a balanced composite metric: `0.5 × Val Accuracy + 0.5 × Val Macro F1`.

| Experiment Configuration | Params | Val Loss | Val Acc | Val Macro F1 |
| :--- | :---: | :---: | :---: | :---: |
| 0\. Baseline CNN (3-Block, `48×48`) | 2,731,015 | 3.4862 | 55.56% | 0.5338 |
| 1\. +BatchNorm & Dropout (`0.3`) | 2,731,463 | 1.4652 | 56.12% | 0.4686 |
| 2\. +Data Augmentation (Flip & ±10° Rot) | 2,731,463 | 1.1141 | 59.04% | 0.4927 |
| 3\. +Tempered Weights & Label Smoothing | 2,731,463 | 1.4640 | 53.66% | 0.4329 |
| 4\. ConvNeXt-Tiny (`224×224`) + Mixup + TTA | 27,825,511 | — | 72.88% | 0.7125 |
| **5. ConvNeXt-Tiny + Focal Loss FT (Final)** | **27,825,511** | — | **73.04%** | **0.7132** |

### Final Held-Out Test Set Performance (`7,178` images, 2-view flip TTA)

* **Overall Test Accuracy:** `72.33%`
* **Macro F1-Score:** `0.7092` (Precision: `0.7218`, Recall: `0.7010`)
* **Weighted F1-Score:** `0.7214`
* **Class Highlights:** Strongest separability on **Happy** (`0.8898` F1) and **Surprise** (`0.8347` F1); minority-class **Disgust** reached `0.7065` F1 (111 test samples); residual overlap remains between **Fear** (`0.5912` F1) and **Sad** (`0.5956` F1).

---

## Repository Structure

```text
facesense_ai/
├── 03_webcam_demo.py                 # Standalone OpenCV + PyTorch (MPS) webcam demo
├── PUSL3123.ipynb                    # Data pipeline, baseline CNN, ablation study & Focal Loss FT
├── Guide.md                          # Project documentation & setup notes
└── application/
    ├── README.md                     # Application-specific notes
    ├── requirements.txt              # Backend Python dependencies
    ├── backend/                      # FastAPI server
    │   ├── main.py                   # App entry point & CORS/router registration
    │   ├── db.py                     # MongoDB connection helper (facesense_ai)
    │   ├── auth_router.py            # JWT authentication & role guards
    │   ├── auth_utils.py             # Password hashing & token utilities
    │   ├── lectures_router.py        # Lecture & attendance management
    │   ├── vision_router.py          # Haar Cascade + ConvNeXt-Tiny + EMA inference API
    │   └── ws_router.py              # Live WebSocket room manager
    └── frontend/                     # React + Vite single-page app
        ├── package.json
        ├── vite.config.js
        └── src/                      # Pages (Auth, Lecturer, Student) & shared components
```

---

## Model Checkpoint Download

Because `convnext_tiny_fer2013_focal_best.pt` is `~106 MB` (above GitHub's standard 100 MB push limit), it is hosted separately in **GitHub Releases (`v1.0.0`)**:

1. Go to the **Releases** page of this repository and download `convnext_tiny_fer2013_focal_best.pt` (or its `.zip` archive).
2. Place `convnext_tiny_fer2013_focal_best.pt` in the **repository root directory** (`facesense_ai/convnext_tiny_fer2013_focal_best.pt`), or set `FER_MODEL_PATH` in `application/backend/.env`.

**Model Contract:**

* **Input:** `3-channel Grayscale` → `Resize(224, 224)` → `ToTensor()` → `Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])`
* **Classifier Head:** `Dropout(p=0.4)` → `Linear(768, 7)`
* **Class Order:** `['angry', 'disgust', 'fear', 'happy', 'neutral', 'sad', 'surprise']`

---

## Quickstart Guide

### Prerequisites

* **Python 3.10+** (with Apple Silicon `mps`, CUDA, or CPU)
* **Node.js 18+** & `npm`
* **MongoDB** running locally (`mongodb://localhost:27017`) or a MongoDB Atlas URI

### 1. Start the Backend (Terminal 1)

```bash
cd application/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r ../requirements.txt
pip install "opencv-python<5.0"   # Ensures cv2.CascadeClassifier is available
```

Create `application/backend/.env` with your local configuration:

```env
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB_NAME=facesense_ai
JWT_SECRET_KEY=replace-with-a-strong-random-secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440
```

Run the FastAPI server:

```bash
uvicorn main:app --reload
```

* API Base URL: `http://127.0.0.1:8000`
* Interactive Docs (Swagger UI): `http://127.0.0.1:8000/docs`

### 2. Start the Frontend (Terminal 2)

```bash
cd application/frontend
npm install
npm run dev
```

* Web App URL: `http://localhost:5173`

### 3. Run the Standalone Webcam Demo (Optional)

```bash
cd ../..
python 03_webcam_demo.py
```

* Press **`S`** to save a screenshot for documentation/reports.
* Press **`Q`** to quit.

---

## Inspecting Expression Logs in MongoDB

Verified live logging stores records inside `facesense_ai.expression_logs`. You can inspect recent documents using `pymongo`:

```bash
cd application/backend
source .venv/bin/activate
python -c "import os, pprint; from dotenv import load_dotenv; from pymongo import MongoClient; load_dotenv('.env'); db = MongoClient(os.environ['MONGODB_URI'])[os.environ.get('MONGODB_DB_NAME', 'facesense_ai')]; print('Count:', db['expression_logs'].count_documents({})); [pprint.pprint(doc) for doc in db['expression_logs'].find().sort('timestamp', -1).limit(5)]"
```

---

## Key Engineering Trade-Offs & Known Limitations

* **EMA Smoothing vs. Responsiveness:** `EMA_ALPHA = 0.35` suppresses single-frame jitter by weighting `35%` of the current frame against `65%` of prior state, which can introduce slight lag during rapid expression changes.
* **Haar Cascade Pose Sensitivity:** OpenCV's frontal Haar Cascade detector is lightweight for real-time capture but less resilient to steep head yaw (`>35°`), pitch, or partial occlusion than deep landmark-based detectors (e.g., MediaPipe Face Mesh).
* **Static-to-Video Domain Gap:** FER2013 consists largely of posed, low-resolution `48×48` grayscale snapshots, so subtle spontaneous expressions in live webcam video yield lower confidence than exaggerated expressions.
* **OpenCV Version Pinning:** `opencv-python` `5.x` removed `cv2.CascadeClassifier` in some environments; pin `opencv-python<5.0` (`4.14.0.94` verified) inside `application/backend/.venv`.

---
