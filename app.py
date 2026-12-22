import logging
import os
from pathlib import Path

from flask import Flask, jsonify, render_template, request

from image_processor import InvalidImageError, preprocess_image
from model_service import CLASS_NAMES, ModelService

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
PROJECT_DIR = Path(__file__).resolve().parent
configured_model_path = Path(
    os.environ.get("MODEL_PATH", str(PROJECT_DIR / "cifar10_intel.keras"))
).expanduser()
MODEL_PATH = (
    configured_model_path
    if configured_model_path.is_absolute()
    else PROJECT_DIR / configured_model_path
)

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY")
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES + 64 * 1024

model_service = None
try:
    model_service = ModelService(MODEL_PATH)
except Exception:
    app.logger.exception("The CIFAR-10 model could not be loaded from %s", MODEL_PATH)


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/predict")
def predict():
    if model_service is None:
        return jsonify(error="The classification model is unavailable."), 503

    uploaded_file = request.files.get("image")
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify(error="Choose an image before predicting."), 400

    extension = Path(uploaded_file.filename).suffix.lower()
    if extension not in {".jpg", ".jpeg", ".png"}:
        return jsonify(error="Upload a JPG, JPEG, or PNG image."), 400

    image_bytes = uploaded_file.stream.read(MAX_UPLOAD_BYTES + 1)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        return jsonify(error="The image must be 5 MB or smaller."), 413

    try:
        image_batch = preprocess_image(image_bytes)
    except InvalidImageError:
        return jsonify(error="That file is not a valid supported image."), 400

    try:
        probabilities = model_service.predict(image_batch)
    except Exception:
        app.logger.exception("CIFAR-10 prediction failed")
        return jsonify(error="The image could not be classified. Please try again."), 500

    class_index = int(probabilities.argmax())
    confidence = float(probabilities[class_index]) * 100
    return jsonify(
        predicted_category=CLASS_NAMES[class_index],
        class_index=class_index,
        confidence=round(confidence, 2),
        probabilities=[
            {
                "class_name": class_name,
                "class_index": index,
                "probability": float(probability),
                "percentage": round(float(probability) * 100, 2),
            }
            for index, (class_name, probability) in enumerate(
                zip(CLASS_NAMES, probabilities)
            )
        ],
    )


@app.post("/clear")
def clear_prediction():
    return jsonify(success=True)


@app.get("/health")
def health():
    available = model_service is not None
    return jsonify(
        status="ok" if available else "degraded",
        model_available=available,
    ), 200 if available else 503


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify(error="The image must be 5 MB or smaller."), 413


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
