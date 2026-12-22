from io import BytesIO

import numpy as np
from PIL import Image, UnidentifiedImageError

SUPPORTED_FORMATS = {"JPEG", "PNG"}
MAX_IMAGE_PIXELS = 20_000_000


class InvalidImageError(ValueError):
    pass


def preprocess_image(image_bytes: bytes) -> np.ndarray:
    if not image_bytes:
        raise InvalidImageError("The uploaded image is empty.")

    try:
        with Image.open(BytesIO(image_bytes)) as image:
            if image.format not in SUPPORTED_FORMATS:
                raise InvalidImageError("The image must be a JPEG or PNG.")
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise InvalidImageError("The image dimensions are too large.")
            image.verify()

        with Image.open(BytesIO(image_bytes)) as image:
            rgb_image = image.convert("RGB").resize((32, 32))
            pixels = np.asarray(rgb_image, dtype=np.float32)
    except InvalidImageError:
        raise
    except (
        Image.DecompressionBombError,
        OSError,
        UnidentifiedImageError,
        ValueError,
    ) as error:
        raise InvalidImageError("The uploaded image could not be decoded.") from error

    return np.expand_dims(pixels / np.float32(255.0), axis=0)
