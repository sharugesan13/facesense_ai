# FaceSense AI

FaceSense AI is a full-stack classroom attendance and engagement platform. It uses a React frontend and a FastAPI backend with MongoDB for accounts, lectures, live classroom sessions, and AI-powered expression analysis.

## Features

- Student and lecturer registration and login
- Lecture creation and meeting-code joining
- Role-based dashboards and protected routes
- Live attendance and classroom WebSocket updates
- Facial-expression analysis using a ConvNeXt model
- Lecture insights and activity suggestions

## Project Structure

- `frontend/` - React + Vite user interface
- `backend/` - FastAPI API, WebSocket server, MongoDB integration, and vision processing

## Prerequisites

- Python 3.11 or newer
- Node.js 20 or newer
- MongoDB Atlas or a local MongoDB instance
- The ConvNeXt checkpoint file for expression analysis

## Backend Setup

From the `application` directory:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r ..\requirements.txt
```

Create or update `backend/.env` with your own values:

```dotenv
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB_NAME=facesense_ai
JWT_SECRET_KEY=replace-with-a-long-random-secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440
```

The checkpoint is loaded from the project root by default. To use a different file, set `FER_MODEL_PATH` in `backend/.env` to its absolute path.

Start the API:

```powershell
uvicorn main:app --reload
```

The API will be available at `http://127.0.0.1:8000`. API documentation is available at `http://127.0.0.1:8000/docs`. The frontend development server proxies API and WebSocket requests to this backend.

## Frontend Setup

In a second terminal:

```powershell
cd application\frontend
npm install
npm run dev
```

The frontend is available at `http://localhost:5173` by default.

To use a backend URL other than `http://127.0.0.1:8000`, bypass the development proxy by creating `frontend/.env.local`:

```dotenv
VITE_API_BASE_URL=http://your-backend-host:8000
VITE_WS_BASE_URL=ws://your-backend-host:8000
```

## Available Frontend Commands

- `npm run dev` - Start the Vite development server
- `npm run build` - Create a production build
- `npm run lint` - Run ESLint
- `npm run preview` - Preview the production build
