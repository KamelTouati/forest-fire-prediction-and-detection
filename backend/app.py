from flask import Flask, request, jsonify, send_from_directory
import os
import numpy as np
import pandas as pd
import base64
import cv2
from flask_cors import CORS
import sys
import uuid
import time
from werkzeug.utils import secure_filename
import threading
import logging
from config import UPLOAD_FOLDER, PROCESSED_FOLDER, PROCESSED_VIDEOS_FOLDER, CLASS_MAPPING, get_model_path
from services.yolo_service import get_model as get_yolo_model

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

sys.path.append(os.path.dirname(__file__))

app = Flask(__name__)

CORS(app, resources={
    r"/api/*": {
        "origins": ["http://localhost:5500", "http://127.0.0.1:5500", "http://localhost:3000"],
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

model_ref = None

# Store video processing status
video_status = {}

def ensure_model_loaded():
    global model_ref
    if model_ref is None:
        model_path = get_model_path()
        model_ref = get_yolo_model(model_path)

try:
    ensure_model_loaded()
except Exception as e:
    logger.warning(f"Could not load model on startup: {e}")

class_mapping = CLASS_MAPPING

@app.route('/')
def index():
    return jsonify({"status": "Forest Fire API is running"})

@app.route('/api/predict', methods=['POST', 'OPTIONS'])
def predict():
    if request.method == 'OPTIONS':
        # Handle preflight CORS request
        response = jsonify({'status': 'ok'})
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
        return response
        
    try:
        # Get data from request
        data = request.json
        
        # Create DataFrame with required columns
        input_data = pd.DataFrame([{
            'date': data.get('date'),
            'temperature': float(data.get('temperature')),
            'max_temperature': float(data.get('max_temperature')),
            'min_temperature': float(data.get('min_temperature')),
            'humidity': float(data.get('humidity')),
            'wind_speed': float(data.get('wind_speed')),
            'precipitation': float(data.get('precipitation')),
            'pressure': float(data.get('pressure')),
            'forest_density': data.get('forest_density')
        }])
        
        from services.prediction_service import load_models_and_predict
        
        # Make prediction
        model_path = os.path.join(os.path.dirname(__file__), 'models', 'fire_prediction_model.pkl')
        result = load_models_and_predict(input_data, model_path=model_path)
        
        # Return prediction results
        return jsonify({
            'fire_risk_probability': float(result['fire_risk_probability'].values[0]),
            'risk_level': result['risk_level'].values[0],
            'kmeans_risk': float(result['kmeans_risk'].values[0]),
            'gmm_risk': float(result['gmm_risk'].values[0]),
            'anomaly_risk': float(result['anomaly_risk'].values[0])
        })
    
    except Exception as e:
        import traceback
        error_traceback = traceback.format_exc()
        logger.error(f"Error in prediction: {e}")
        logger.error(error_traceback)
        return jsonify({"error": str(e), "traceback": error_traceback}), 500
        

@app.route("/api/detect", methods=["POST", "OPTIONS"])
def detect_fire():
    if request.method == 'OPTIONS':
        # Handle preflight CORS request
        response = jsonify({'status': 'ok'})
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
        return response
    
    ensure_model_loaded()

    # Check if file exists in request
    if "image" not in request.files:
        return jsonify({"error": "No image file provided"}), 400

    file = request.files["image"]
    
    # Check if filename is empty
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    # Get confidence threshold from request (default: 0.25)
    confidence_threshold = float(request.form.get("confidence_threshold", 0.25))
    
    file_path = None
    try:
        # Save the uploaded file
        filename = secure_filename(file.filename)
        timestamp = str(int(time.time()))
        filename = f"{timestamp}_{filename}"
        file_path = os.path.join(UPLOAD_FOLDER, filename)
        file.save(file_path)
        
        logger.info(f"Processing image: {filename}")
        
        # Run detection
        results = model_ref(file_path, conf=confidence_threshold)[0]
        
        # Process results
        detections = []
        img = cv2.imread(file_path)
        
        if img is None:
            raise ValueError("Could not read the uploaded image file")
        
        for box in results.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            confidence = float(box.conf[0])
            class_id = int(box.cls[0])
            class_name = class_mapping.get(class_id, f"class-{class_id}")
            
            # Draw bounding box
            color = (0, 0, 255) if "fire" in class_name else (0, 165, 255)  # Red for fire, Orange for smoke
            cv2.rectangle(img, (int(x1), int(y1)), (int(x2), int(y2)), color, 2)
            
            # Add label
            label = f"{class_name}: {confidence:.2f}"
            cv2.putText(img, label, (int(x1), int(y1) - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            
            # Add to detections list
            detections.append({
                "class": class_name,
                "confidence": confidence,
                "bbox": [int(x1), int(y1), int(x2), int(y2)]
            })
        
        # Save processed image
        processed_filename = f"processed_{filename}"
        processed_path = os.path.join(PROCESSED_FOLDER, processed_filename)
        success = cv2.imwrite(processed_path, img)
        
        if not success:
            raise ValueError("Could not save processed image")
        
        # Convert image to base64 for sending to frontend
        _, buffer = cv2.imencode(".jpg", img)
        img_base64 = base64.b64encode(buffer).decode("utf-8")
        
        logger.info(f"Detection completed: {len(detections)} detections found")
        
        # Return results
        return jsonify({
            "processed_image": img_base64,
            "detections": detections
        })
        
    except Exception as e:
        logger.error(f"Error processing image: {str(e)}")
        return jsonify({"error": f"Error processing image: {str(e)}"}), 500
    
    finally:
        # Cleanup
        if file_path and os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception as e:
                logger.warning(f"Could not remove temp file: {e}")

@app.route("/api/detect_video", methods=["POST", "OPTIONS"])
def detect_video():
    if request.method == 'OPTIONS':
        # Handle preflight CORS request
        response = jsonify({'status': 'ok'})
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
        return response
    
    ensure_model_loaded()

    # Check if file exists in request
    if "video" not in request.files:
        return jsonify({"error": "No video file provided"}), 400

    file = request.files["video"]
    
    # Check if filename is empty
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400
    
    # Get confidence threshold from request (default: 0.25)
    confidence_threshold = float(request.form.get("confidence_threshold", 0.25))
    
    try:
        # Save the uploaded file with unique ID
        video_id = str(uuid.uuid4())
        filename = f"{video_id}_{secure_filename(file.filename)}"
        file_path = os.path.join(UPLOAD_FOLDER, filename)
        file.save(file_path)
        
        logger.info(f"Starting video processing: {filename}")
        
        # Start processing in a separate thread
        video_status[video_id] = {
            "status": "processing",
            "progress": 0,
            "file_path": file_path
        }
        
        thread = threading.Thread(
            target=process_video, 
            args=(file_path, video_id, confidence_threshold)
        )
        thread.daemon = True
        thread.start()
        
        # Return the video ID so the client can check progress
        return jsonify({
            "video_id": video_id,
            "status": "processing",
            "message": "Video processing started"
        })
        
    except Exception as e:
        logger.error(f"Error starting video processing: {str(e)}")
        return jsonify({"error": f"Error processing video: {str(e)}"}), 500

def process_video(video_path, video_id, confidence_threshold=0.25):
    try:
        logger.info(f"Processing video {video_id}")
        
        # Open the video
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            video_status[video_id] = {"status": "failed", "error": "Could not open video file"}
            return
        
        # Get video properties
        fps = cap.get(cv2.CAP_PROP_FPS)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        
        logger.info(f"Video properties: {width}x{height}, {fps} fps, {total_frames} frames")
        
        # Create output video file
        output_filename = os.path.basename(video_path).replace(".", "_processed.")
        if not output_filename.endswith(".mp4"):
            output_filename += ".mp4"
        output_path = os.path.join(PROCESSED_VIDEOS_FOLDER, output_filename)
        
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))
        
        # Detection statistics
        frame_count = 0
        fire_count = 0
        smoke_count = 0
        
        # Process each frame
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break
            
            # Update progress
            frame_count += 1
            progress = int((frame_count / total_frames) * 100)
            video_status[video_id]["progress"] = progress
            
            # Skip frames for faster processing (optional)
            if frame_count % 3 != 0 and total_frames > 300:
                out.write(frame)
                continue
            
            # Run detection on frame
            results = model_ref(frame, conf=confidence_threshold)[0]
            
            # Process results
            for box in results.boxes:
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                confidence = float(box.conf[0])
                class_id = int(box.cls[0])
                class_name = class_mapping.get(class_id, f"class-{class_id}")
                
                # Count detections
                if "fire" in class_name and "smoke" not in class_name:
                    fire_count += 1
                elif "smoke" in class_name or class_name == "fog":
                    smoke_count += 1
                
                # Draw bounding box
                color = (0, 0, 255) if "fire" in class_name else (0, 165, 255)  # Red for fire, Orange for smoke
                cv2.rectangle(frame, (int(x1), int(y1)), (int(x2), int(y2)), color, 2)
                
                # Add label
                label = f"{class_name}: {confidence:.2f}"
                cv2.putText(frame, label, (int(x1), int(y1) - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            
            # Write frame to output video
            out.write(frame)
        
        # Release resources
        cap.release()
        out.release()
        
        logger.info(f"Video processing completed for {video_id}")
        
        # Update status
        video_status[video_id] = {
            "status": "completed",
            "progress": 100,
            "processed_video_path": f"processed_videos/{output_filename}",
            "summary": {
                "fire_count": fire_count // 3,  # Adjust count based on frame skipping
                "smoke_count": smoke_count // 3
            }
        }
        
    except Exception as e:
        logger.error(f"Error processing video {video_id}: {str(e)}")
        video_status[video_id] = {
            "status": "failed",
            "error": str(e)
        }
    
    finally:
        # Cleanup
        try:
            if os.path.exists(video_path):
                os.remove(video_path)
        except Exception as e:
            logger.warning(f"Could not remove video file: {e}")

@app.route("/api/video_progress/<video_id>", methods=["GET", "OPTIONS"])
def video_progress(video_id):
    if request.method == 'OPTIONS':
        # Handle preflight CORS request
        response = jsonify({'status': 'ok'})
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
        return response
    
    if video_id not in video_status:
        return jsonify({"error": "Video ID not found"}), 404
    
    return jsonify(video_status[video_id])

@app.route("/api/video_result/<video_id>", methods=["GET"])
def video_result(video_id):
    if video_id not in video_status:
        return jsonify({"error": "Video ID not found"}), 404
    
    status = video_status[video_id]
    if status["status"] != "completed":
        return jsonify({"error": "Video processing not completed"}), 400
    
    return jsonify(status)

@app.route("/processed_videos/<filename>", methods=["GET"])
def get_processed_video(filename):
    try:
        return send_from_directory(PROCESSED_VIDEOS_FOLDER, filename)
    except FileNotFoundError:
        return jsonify({"error": "Processed video not found"}), 404

@app.route("/health", methods=["GET"])
def health_check():
    model_path = get_model_path()
    return jsonify({
        "status": "ok",
        "model_loaded": model_ref is not None,
        "model_path": model_path,
        "model_exists": os.path.exists(model_path)
    })

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "Endpoint not found"}), 404

@app.errorhandler(405)
def method_not_allowed(error):
    return jsonify({"error": "Method not allowed"}), 405

@app.errorhandler(500)
def internal_error(error):
    logger.error(f"Internal server error: {error}")
    return jsonify({"error": "Internal server error"}), 500

if __name__ == '__main__':
    logger.info("Starting Flask application...")
    mp = get_model_path()
    logger.info(f"Model path: {mp}")
    logger.info(f"Model exists: {os.path.exists(mp)}")
    app.run(debug=True, host='0.0.0.0', port=5000)