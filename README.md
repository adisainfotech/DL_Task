# CIFAR-10 AI Studio

A lightweight Flask demo for the existing CIFAR-10 ANN. It loads the saved
Keras model once when the application starts and predicts one of ten image
classes: Airplane, Automobile, Bird, Cat, Deer, Dog, Frog, Horse, Ship, or
Truck.

The model expects RGB images shaped `(32, 32, 3)`, converted to `float32` and
normalized by dividing pixel values by 255. This matches the preprocessing in
the original training script. The saved model is an ANN (Flatten, Dense(100),
Dense(30), and Softmax(10)); it is not retrained or modified by this app.

## Project files

- `app.py` — Flask routes and application startup
- `model_service.py` — one-time model loading and inference
- `image_processor.py` — in-memory image validation and preprocessing
- `templates/index.html` — dashboard markup
- `static/css/style.css` — responsive visual design
- `static/js/main.js` — upload, predictions, probabilities, and browser history
- `cifar10_intel.keras` — saved model artifact used for inference

## Run locally (Windows PowerShell)

Open PowerShell in this project folder and create a virtual environment:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python app.py
```

Then open <http://127.0.0.1:5000>. If PowerShell blocks activation, run
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that terminal,
then activate the environment again.

The project expects `cifar10_intel.keras` alongside `app.py`. To use a model
stored elsewhere, set `MODEL_PATH` to its absolute path before starting:

```powershell
$env:MODEL_PATH = "C:\path\to\cifar10_intel.keras"
python app.py
```

The optional `SECRET_KEY` environment variable is read by Flask. This
application does not use server-side sessions, so it can run locally without
setting a secret.

## Deploy to Render

1. Push the application source and saved model file to a Git repository. This
   repository includes the trained model, so it is publicly downloadable.
2. Set the Render service's Root Directory to `cifar10-webapp` if the repository
   root is the parent folder.
3. Use **Python** as the runtime, `pip install -r requirements.txt` as the
   build command, and this as the start command:

   ```text
   gunicorn --workers 1 --threads 4 --bind 0.0.0.0:$PORT app:app
   ```

4. The model loads from the repository by default. To provide a different model
   as a Render Secret File instead, set `MODEL_PATH` to
   `/etc/secrets/cifar10_intel.keras`. Add `SECRET_KEY` only if you later enable
   Flask session features.

The model is loaded once per application worker; keep the worker count modest
to avoid loading extra copies into memory. Uploaded images are validated and
processed in memory, never written to the server. Recent thumbnails and
prediction statistics are kept in the current browser tab's `sessionStorage`.

## Endpoints

- `GET /` — classification dashboard
- `POST /predict` — multipart form field `image`; returns the predicted class,
  class index, confidence percentage, and all ten probabilities as JSON
- `POST /clear` — acknowledges clearing the browser's current prediction
- `GET /health` — application and model availability status

Supported uploads are JPG, JPEG, and PNG, up to 5 MB. Debug mode is disabled.
