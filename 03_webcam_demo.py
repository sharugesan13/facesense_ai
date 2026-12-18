import platform
import time
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image
from torchvision import transforms
from torchvision.models import convnext_tiny

CKPT_PATH = Path(__file__).resolve().parent / "convnext_tiny_fer2013_focal_best.pt"
CAMERA_INDEX = 0
IMG_SIZE = 224
EMA_ALPHA = 0.35
FACE_PAD_RATIO = 0.12

DEFAULT_CLASSES = ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"]

EMOTION_COLORS = {
    "angry": (45, 45, 230),
    "disgust": (45, 160, 75),
    "fear": (190, 75, 175),
    "happy": (40, 200, 70),
    "neutral": (180, 180, 180),
    "sad": (220, 130, 45),
    "surprise": (35, 205, 245),
}


def get_device() -> torch.device:
    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


def open_camera(camera_index: int) -> cv2.VideoCapture:
    system_name = platform.system()

    if system_name == "Darwin":
        cap = cv2.VideoCapture(camera_index, cv2.CAP_AVFOUNDATION)
    elif system_name == "Windows":
        cap = cv2.VideoCapture(camera_index, cv2.CAP_DSHOW)
        if not cap.isOpened():
            cap.release()
            cap = cv2.VideoCapture(camera_index)
    else:
        cap = cv2.VideoCapture(camera_index)

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
    return cap


def load_fer_model(ckpt_path: Path, device: torch.device):
    if not ckpt_path.exists():
        raise FileNotFoundError(
            f"Checkpoint not found at: {ckpt_path}\n"
            "Move 'convnext_tiny_fer2013_focal_best.pt' into this folder first."
        )

    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    class_names = ckpt.get("class_names", DEFAULT_CLASSES) if isinstance(ckpt, dict) else DEFAULT_CLASSES
    img_size = int(ckpt.get("img_size", IMG_SIZE)) if isinstance(ckpt, dict) else IMG_SIZE

    model = convnext_tiny(weights=None)
    in_features = model.classifier[2].in_features
    model.classifier[2] = nn.Sequential(
        nn.Dropout(p=0.4),
        nn.Linear(in_features, len(class_names)),
    )

    state_dict = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
    model.load_state_dict(state_dict)
    model.to(device).eval()

    dummy = torch.zeros(1, 3, img_size, img_size, device=device)
    with torch.no_grad():
        _ = model(dummy)

    return model, class_names, img_size


def build_preprocess(img_size: int):
    return transforms.Compose([
        transforms.Grayscale(num_output_channels=3),
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])


class EmotionSmoother:
    def __init__(self, num_classes: int, alpha: float = 0.35):
        self.alpha = alpha
        self.probs = None
        self.num_classes = num_classes

    def update(self, new_probs: np.ndarray) -> np.ndarray:
        if self.probs is None:
            self.probs = new_probs.copy()
        else:
            self.probs = self.alpha * new_probs + (1.0 - self.alpha) * self.probs
        return self.probs

    def reset(self):
        self.probs = None


def draw_probability_panel(frame: np.ndarray, class_names: list[str], probs: np.ndarray, fps: float, device_name: str):
    h, w, _ = frame.shape
    panel_w = 290
    overlay = frame.copy()
    cv2.rectangle(overlay, (w - panel_w, 0), (w, h), (20, 20, 24), -1)
    cv2.addWeighted(overlay, 0.72, frame, 0.28, 0, frame)

    x0 = w - panel_w + 16
    cv2.putText(frame, "FER2013 Live Inference", (x0, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.62, (255, 255, 255), 2)
    cv2.putText(
        frame,
        f"Backend: {device_name.upper()} | FPS: {fps:.1f}",
        (x0, 56),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.46,
        (180, 220, 255),
        1,
    )

    bar_max_w = panel_w - 32
    y_start = 92
    row_gap = 46

    top_idx = int(np.argmax(probs))
    for idx, cname in enumerate(class_names):
        y = y_start + idx * row_gap
        p = float(probs[idx])
        color = EMOTION_COLORS.get(cname, (200, 200, 200))
        weight = 2 if idx == top_idx else 1

        cv2.putText(
            frame,
            f"{cname.capitalize():<9} {p * 100:5.1f}%",
            (x0, y),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.50,
            (255, 255, 255) if idx == top_idx else (200, 200, 200),
            weight,
        )
        cv2.rectangle(frame, (x0, y + 8), (x0 + bar_max_w, y + 20), (55, 55, 62), -1)
        fill_w = max(2, int(bar_max_w * p))
        cv2.rectangle(frame, (x0, y + 8), (x0 + fill_w, y + 20), color, -1)

    cv2.putText(frame, "[Q] Quit   [S] Screenshot", (x0, h - 20), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (170, 170, 170), 1)


def main():
    device = get_device()
    print(f"Loading ConvNeXt-Tiny on device: {device}")
    model, class_names, img_size = load_fer_model(CKPT_PATH, device)
    preprocess = build_preprocess(img_size)
    smoother = EmotionSmoother(len(class_names), alpha=EMA_ALPHA)

    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    face_cascade = cv2.CascadeClassifier(cascade_path)
    if face_cascade.empty():
        raise RuntimeError(f"Failed to load Haar Cascade from {cascade_path}")

    cap = open_camera(CAMERA_INDEX)

    if not cap.isOpened():
        raise RuntimeError(
            f"Could not open camera at index {CAMERA_INDEX} on {platform.system()}.\n"
            "1. Check OS camera privacy settings and ensure no other app is using the webcam.\n"
            "2. If another camera or virtual camera is active, try changing CAMERA_INDEX = 1."
        )

    prev_time = time.perf_counter()
    fps_ema = 30.0
    last_probs = np.ones(len(class_names), dtype=np.float32) / len(class_names)

    print("Webcam active. Press 'Q' to quit or 'S' to save a screenshot for your report.")

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                continue

            frame = cv2.flip(frame, 1)
            h, w, _ = frame.shape
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            gray_eq = cv2.equalizeHist(gray)

            faces = face_cascade.detectMultiScale(
                gray_eq,
                scaleFactor=1.15,
                minNeighbors=5,
                minSize=(80, 80),
            )

            if len(faces) > 0:
                x, y, fw, fh = max(faces, key=lambda b: b[2] * b[3])
                pad_x = int(fw * FACE_PAD_RATIO)
                pad_y = int(fh * FACE_PAD_RATIO)
                x1 = max(0, x - pad_x)
                y1 = max(0, y - pad_y)
                x2 = min(w - 290, x + fw + pad_x)
                y2 = min(h, y + fh + pad_y)

                if x2 > x1 and y2 > y1:
                    face_crop_bgr = frame[y1:y2, x1:x2]
                    face_pil = Image.fromarray(cv2.cvtColor(face_crop_bgr, cv2.COLOR_BGR2RGB))
                    tensor = preprocess(face_pil).unsqueeze(0).to(device)

                    with torch.no_grad():
                        logits = model(tensor)
                        raw_probs = F.softmax(logits, dim=1).squeeze(0).cpu().numpy()

                    last_probs = smoother.update(raw_probs)
                    pred_idx = int(np.argmax(last_probs))
                    pred_label = class_names[pred_idx]
                    pred_conf = float(last_probs[pred_idx]) * 100.0
                    box_color = EMOTION_COLORS.get(pred_label, (0, 255, 0))

                    cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, 2)
                    banner_text = f"{pred_label.upper()} ({pred_conf:.1f}%)"
                    (tw, th), _ = cv2.getTextSize(banner_text, cv2.FONT_HERSHEY_SIMPLEX, 0.72, 2)
                    cv2.rectangle(frame, (x1, max(0, y1 - th - 14)), (x1 + tw + 12, y1), box_color, -1)
                    cv2.putText(
                        frame,
                        banner_text,
                        (x1 + 6, max(th + 4, y1 - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.72,
                        (255, 255, 255),
                        2,
                    )
            else:
                smoother.reset()
                cv2.putText(
                    frame,
                    "No face detected - center face in frame",
                    (24, 42),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (80, 180, 255),
                    2,
                )

            now = time.perf_counter()
            inst_fps = 1.0 / max(now - prev_time, 1e-6)
            prev_time = now
            fps_ema = 0.2 * inst_fps + 0.8 * fps_ema

            draw_probability_panel(frame, class_names, last_probs, fps_ema, device.type)
            cv2.imshow("PUSL3123 Task 3 - Real-Time Facial Expression Recognition", frame)

            key = cv2.waitKey(1) & 0xFF
            if key in (ord("q"), ord("Q"), 27):
                break
            if key in (ord("s"), ord("S")):
                shot_name = f"webcam_demo_{int(time.time())}.png"
                cv2.imwrite(shot_name, frame)
                print(f"Saved screenshot: {shot_name}")
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()