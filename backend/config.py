import os

UPLOAD_FOLDER = "uploads"
PROCESSED_FOLDER = "processed"
PROCESSED_VIDEOS_FOLDER = "processed_videos"

for folder in [UPLOAD_FOLDER, PROCESSED_FOLDER, PROCESSED_VIDEOS_FOLDER]:
    os.makedirs(folder, exist_ok=True)

CLASS_MAPPING = {
    0: "fire",
    1: "fire-smoke",
    2: "fog",
    4: "factory-smoke",
}

def get_model_path() -> str:
    candidates = [
        os.path.join("models", "fire_detection_model.pt"),
        os.path.join("models", "fire_detection_model.pth"),
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return candidates[0]