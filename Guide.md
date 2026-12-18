================================================================================
PUSL3123 / COMP2000: AI and Machine Learning - Assessment 2
Facial Expression Recognition (FER2013) & Real-Time Webcam Application
================================================================================

1. SUBMISSION FOLDER CONTENTS

---

- PUSL3123_Assessment2_FER2013.ipynb : End-to-end Google Colab notebook covering
  Task 1 (Data Pipeline & Baseline) and
  Task 2 (Controlled Ablations & ConvNeXt-Tiny).
- 03_webcam_demo.py : Task 3 real-time webcam emotion recognition
  application with Haar Cascade face detection
  and exponential moving average smoothing.
- convnext_tiny_fer2013_focal_best.pt: Trained ConvNeXt-Tiny (224x224) checkpoint
  (73.04% Val Acc | 72.33% Test Acc |
  0.7092 Test Macro F1 with Flip-TTA).
- README.txt : Setup and execution instructions.

2. REQUIREMENTS & DEPENDENCIES

---

- Python 3.10 or higher
- Required Python packages:
  pip install torch torchvision "opencv-python<5.0" pillow numpy

  (Note: OpenCV 4.x is specified to ensure compatibility with Haar Cascade
  XML classifiers across macOS, Windows, and Linux.)

3. HOW TO RUN TASK 3: REAL-TIME WEBCAM DEMO (macOS / Windows / Linux)

---

Ensure `03_webcam_demo.py` and `convnext_tiny_fer2013_focal_best.pt` remain in
the same folder.

Step 1: Open a terminal/command prompt in the extracted submission folder:
cd path/to/extracted_folder

Step 2: Install dependencies (if not already installed):
pip install torch torchvision "opencv-python<5.0" pillow numpy

Step 3: Launch the webcam demo:
python 03_webcam_demo.py

Platform & Camera Notes:

- Hardware Acceleration: Automatically uses Apple Silicon GPU (`mps`) on macOS,
  CUDA GPU (`cuda`) on Windows/Linux if available, or falls back to CPU.
- Windows / Linux Camera Backend: If running on Windows or Linux, ensure line 154
  in `03_webcam_demo.py` uses `cv2.VideoCapture(CAMERA_INDEX)` (or cross-platform
  backend detection) rather than `cv2.CAP_AVFOUNDATION` (macOS-only).
- Camera Selection: If an external/virtual camera (such as iPhone Continuity
  Camera) opens instead of the built-in webcam, change `CAMERA_INDEX = 0` to
  `CAMERA_INDEX = 1` at the top of `03_webcam_demo.py`.
- Controls: Press `S` to save an annotated screenshot; press `Q` or `ESC` to quit.

4. HOW TO REPRODUCE TASKS 1 & 2 IN GOOGLE COLAB

---

1. Upload `PUSL3123_Assessment2_FER2013.ipynb` to Google Colab.
2. Enable GPU acceleration: Runtime -> Change runtime type -> T4 GPU.
3. Upload the FER2013 dataset archive (`W2 Dataset-20261204.zip`) to the root
   of your Google Drive (`MyDrive`).
4. Run all cells (`Runtime -> Run all`). The notebook automatically mounts Google
   Drive, extracts the dataset, executes the stratified 85/15 train/validation
   split, runs the controlled ablation study, and evaluates the final ConvNeXt-Tiny
   model on the held-out test set.
   ================================================================================
