from pathlib import Path

import numpy as np
from keras.models import load_model

CLASS_NAMES = [
    "Airplane",
    "Automobile",
    "Bird",
    "Cat",
    "Deer",
    "Dog",
    "Frog",
    "Horse",
    "Ship",
    "Truck",
]


class ModelService:
    def __init__(self, model_path: Path):
        self.model = load_model(model_path)

    def predict(self, image_batch: np.ndarray) -> np.ndarray:
        output = np.asarray(self.model.predict(image_batch, verbose=0), dtype=np.float32)
        if output.shape != (1, len(CLASS_NAMES)):
            raise RuntimeError(
                f"Expected model output shape (1, {len(CLASS_NAMES)}), "
                f"received {output.shape}."
            )
        if not np.isfinite(output).all():
            raise RuntimeError("The model returned non-finite probabilities.")
        return output[0]
