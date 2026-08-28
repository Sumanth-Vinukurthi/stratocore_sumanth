import numpy as np

from deepface import DeepFace


MODEL_NAME = "Facenet512"
DETECTOR_BACKEND = "opencv"


def generate_face_embedding(
    image_path: str
) -> list[float]:

    result = DeepFace.represent(
        img_path=image_path,
        model_name=MODEL_NAME,
        detector_backend=DETECTOR_BACKEND,
        enforce_detection=True,
        align=True
    )

    if not result:
        raise ValueError(
            "No face detected."
        )

    embedding = result[0]["embedding"]

    if len(embedding) != 512:
        raise ValueError(
            f"Unexpected embedding size: "
            f"{len(embedding)}"
        )


    return [
        float(value)
        for value in embedding
    ]