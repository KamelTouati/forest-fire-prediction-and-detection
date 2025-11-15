# Forest Fire Website

A lightweight web backend for detecting fires and smoke in images/videos using YOLO, and predicting forest fire risk using classical ML models.

## Overview
- REST API built with `Flask`.
- Image/video detection powered by `Ultralytics YOLO` and `OpenCV`.
- Fire risk prediction using `scikit-learn` models with `pandas` preprocessing.
- CORS enabled for local development.

## Project Structure
```
backend/
  app.py                  # Flask application and routes
  config.py               # Directories, class mapping, model path helpers
  requirements.txt        # Python dependencies
  models/                 # Model artifacts (weights, pickles)
    fire_detection_model.pth
    fire_prediction_model.pkl   # expected; provide your trained pickle
  services/
    yolo_service.py       # YOLO model loader (lazy singleton)
    prediction_service.py # Fire risk prediction logic
  uploads/                # uploaded files (created at runtime)
  processed/              # processed images (created at runtime)
  processed_videos/       # processed videos (created at runtime)
```

## Prerequisites
- Python 3.x
- `pip` installed
- Model artifacts:
  - YOLO weights at `backend/models/fire_detection_model.pt` or `.pth`.
  - Risk model pickle at `backend/models/fire_prediction_model.pkl`.

## Setup
- Install dependencies:
  - `cd backend`
  - `pip install -r requirements.txt`

## Run
- Start the API:
  - `python app.py`
- Default server: `http://localhost:5000`

## API Endpoints
- `GET /` — service status.
- `GET /health` — model load status and paths.
- `POST /api/predict` — predict forest fire risk.
  - Body (JSON):
    ```json
    {
      "date": "2025-07-10",
      "temperature": 28.4,
      "max_temperature": 32.1,
      "min_temperature": 24.8,
      "humidity": 45.2,
      "wind_speed": 3.6,
      "precipitation": 0.0,
      "pressure": 1012.3,
      "forest_density": "dense"
    }
    ```
- `POST /api/detect` — detect fire/smoke in an image.
  - Form-data: `image` (file), optional `confidence_threshold` (float, default 0.25).
- `POST /api/detect_video` — detect fire/smoke in a video.
  - Form-data: `video` (file), optional `confidence_threshold`.
- `GET /api/video_progress/{video_id}` — processing status.
- `GET /api/video_result/{video_id}` — final summary and processed video path.
- `GET /processed_videos/{filename}` — download processed video.

## Notes
- CORS origins for local dev are configured in `backend/app.py`. Adjust as needed for deployment.
- Runtime folders (`uploads`, `processed`, `processed_videos`) are created automatically.
- If using GPU, install a CUDA-enabled `torch` build per PyTorch docs.

## License
- Add your license information here.