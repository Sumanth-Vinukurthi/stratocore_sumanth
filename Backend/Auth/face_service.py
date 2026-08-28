import truststore

truststore.inject_into_ssl()

from deepface import DeepFace


# ============================================================
# FACE CONFIGURATION
# ============================================================

MODEL_NAME = "Facenet512"
DETECTOR_BACKEND = "opencv"

# Existing anti-spoofing remains ENABLED.
ANTI_SPOOFING_ENABLED = True


# ============================================================
# VALIDATE FACE IMAGE
# ============================================================

def validate_face_image(
    image_path: str
) -> dict:

    """
    Validate a single uploaded/captured face image.

    Checks:

        1. A face exists.
        2. Exactly one face exists.
        3. Anti-spoofing/liveness check passes.

    This is the ONLY liveness mechanism now.

    No multi-frame challenge.
    No head-turn sequence.
    """

    try:

        result = DeepFace.extract_faces(
            img_path=image_path,
            detector_backend=DETECTOR_BACKEND,
            enforce_detection=True,
            align=True,
            anti_spoofing=ANTI_SPOOFING_ENABLED
        )

    except ValueError as e:

        error_message = str(e)

        if "Face could not be detected" in error_message:

            raise ValueError(
                "No face detected. "
                "Please position your face clearly "
                "inside the camera frame and try again."
            )

        raise ValueError(
            "Unable to detect a valid face."
        ) from e

    except Exception as e:

        print(
            "Face validation error:",
            e
        )

        raise ValueError(
            "Unable to process the face image."
        ) from e


    # ========================================================
    # NO FACE
    # ========================================================

    if not result:

        raise ValueError(
            "No face detected. "
            "Please position your face clearly "
            "inside the camera frame and try again."
        )


    # ========================================================
    # MULTIPLE FACES
    # ========================================================

    if len(result) > 1:

        raise ValueError(
            "Multiple faces detected. "
            "Only one person should be visible "
            "in the camera frame."
        )


    # ========================================================
    # SINGLE FACE
    # ========================================================

    face = result[0]


    # ========================================================
    # ANTI-SPOOFING
    # ========================================================

    if ANTI_SPOOFING_ENABLED:

        is_real = face.get(
            "is_real",
            False
        )

        if not is_real:

            raise ValueError(
                "Spoof detected. "
                "Please use your live camera instead "
                "of a photograph or screen image."
            )


    # ========================================================
    # SUCCESS
    # ========================================================

    return {
        "valid": True,
        "face_count": 1,
        "live": True
    }


# ============================================================
# GENERATE FACE EMBEDDING
# ============================================================

def generate_face_embedding(
    image_path: str
) -> list[float]:

    """
    Validate the face first.

    Only a valid live single face is allowed
    to reach FaceNet512 embedding generation.
    """

    # --------------------------------------------------------
    # SECURITY VALIDATION
    # --------------------------------------------------------

    validate_face_image(
        image_path
    )


    # --------------------------------------------------------
    # GENERATE EMBEDDING
    # --------------------------------------------------------

    try:

        result = DeepFace.represent(
            img_path=image_path,
            model_name=MODEL_NAME,
            detector_backend=DETECTOR_BACKEND,
            enforce_detection=True,
            align=True
        )

    except ValueError as e:

        error_message = str(e)

        if "Face could not be detected" in error_message:

            raise ValueError(
                "No face detected. "
                "Please position your face clearly "
                "inside the camera frame and try again."
            )

        raise

    except Exception as e:

        print(
            "Embedding generation error:",
            e
        )

        raise ValueError(
            "Unable to generate face embedding."
        ) from e


    # ========================================================
    # RESULT VALIDATION
    # ========================================================

    if not result:

        raise ValueError(
            "No face detected."
        )


    if len(result) > 1:

        raise ValueError(
            "Multiple faces detected. "
            "Only one person should be visible "
            "in the camera frame."
        )


    # ========================================================
    # GET EMBEDDING
    # ========================================================

    embedding = result[0].get(
        "embedding"
    )


    if not embedding:

        raise ValueError(
            "Unable to generate face embedding."
        )


    # ========================================================
    # EMBEDDING DIMENSION VALIDATION
    # ========================================================

    if len(embedding) != 512:

        raise ValueError(
            "Invalid face embedding generated."
        )


    return embedding


# ============================================================
# VERIFY TWO FACES
# ============================================================

def verify_faces(
    image1_path: str,
    image2_path: str
) -> dict:

    result = DeepFace.verify(
        img1_path=image1_path,
        img2_path=image2_path,
        model_name=MODEL_NAME,
        detector_backend=DETECTOR_BACKEND,
        enforce_detection=True,
        align=True,
        anti_spoofing=ANTI_SPOOFING_ENABLED
    )

    return {
        "verified": bool(
            result["verified"]
        ),
        "distance": float(
            result["distance"]
        ),
        "threshold": float(
            result["threshold"]
        )
    }


# ============================================================
# CHECK WHETHER FACE IS ALREADY REGISTERED
# ============================================================

def is_face_already_registered(
    new_embedding: list[float],
    existing_users
) -> dict:

    import numpy as np

    new_vector = np.array(
        new_embedding,
        dtype=np.float32
    )

    new_norm = np.linalg.norm(new_vector)

    if new_norm == 0:
        raise ValueError(
            "Invalid face embedding."
        )

    # --------------------------------------------------------
    # Compare against every registered user
    # --------------------------------------------------------

    for user in existing_users:

        if not user.face_embedding:
            continue

        stored_vector = np.array(
            user.face_embedding,
            dtype=np.float32
        )

        # Safety check
        if stored_vector.shape != new_vector.shape:
            continue

        stored_norm = np.linalg.norm(
            stored_vector
        )

        if stored_norm == 0:
            continue

        # ----------------------------------------------------
        # Cosine distance
        # ----------------------------------------------------

        cosine_similarity = (
            np.dot(
                stored_vector,
                new_vector
            )
            /
            (
                stored_norm *
                new_norm
            )
        )

        cosine_distance = (
            1 - cosine_similarity
        )

        # ----------------------------------------------------
        # Same threshold used by face-login
        # ----------------------------------------------------

        threshold = 0.30

        if cosine_distance <= threshold:

            return {
                "duplicate": True,
                "user_id": user.id,
                "distance": float(
                    cosine_distance
                )
            }

    return {
        "duplicate": False,
        "user_id": None,
        "distance": None
    }