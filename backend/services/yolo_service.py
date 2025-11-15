import os
from ultralytics import YOLO
from typing import Optional

_model: Optional[YOLO] = None

def load_model(model_path: str) -> YOLO:
    global _model
    if _model is None:
        _model = YOLO(model_path)
    return _model

def get_model(model_path: str) -> YOLO:
    return load_model(model_path)