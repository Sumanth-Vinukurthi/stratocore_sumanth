import os
import tempfile
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import EmailStr

from Database.db import get_db_dependency, User
from Auth.schemas import RegisterRequest, LoginRequest, UserResponse
from Auth.security import hash_password, verify_password, create_access_token
from Auth.dependencies import get_current_user
from Auth.face_service import generate_face_embedding, validate_face_image, is_face_already_registered


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED
)
async def register(
    name: str = Form(...),
    email: EmailStr = Form(...),
    password: str = Form(...),
    face: UploadFile = File(...),
    db: Session = Depends(get_db_dependency)
):

    # --------------------------------------------------------
    # Normalize input
    # --------------------------------------------------------

    name = name.strip()

    email = email.lower().strip()


    # --------------------------------------------------------
    # Basic validation
    # --------------------------------------------------------

    if len(name) < 2:

        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Name must contain at least 2 characters."
        )


    if len(name) > 100:

        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Name cannot exceed 100 characters."
        )


    if len(password) < 8:

        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must contain at least 8 characters."
        )


    if len(password) > 128:

        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password cannot exceed 128 characters."
        )


    # --------------------------------------------------------
    # Check whether email already exists
    # --------------------------------------------------------

    existing_user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )


    if existing_user:

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered."
        )


    # --------------------------------------------------------
    # Validate uploaded face image
    # --------------------------------------------------------

    if not face.content_type:

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Face image is required."
        )


    if not face.content_type.startswith("image/"):

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded face data must be an image."
        )


    # --------------------------------------------------------
    # Save temporary image
    # --------------------------------------------------------

    temp_path = None


    try:

        image_bytes = await face.read()


        if not image_bytes:

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Face image is empty."
            )


        with tempfile.NamedTemporaryFile(
            suffix=".jpg",
            delete=False
        ) as temp_file:

            temp_file.write(image_bytes)

            temp_path = temp_file.name


        # ----------------------------------------------------
        # Generate face embedding
        # ----------------------------------------------------

        try:

            face_embedding = generate_face_embedding(
                temp_path
            )

        except ValueError as e:

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e)
            )

        except Exception:

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Unable to detect a valid face. "
                    "Please make sure your face is clearly visible."
                )
            )
        
        # ----------------------------------------------------
        # CHECK FOR DUPLICATE REGISTERED FACE
        # ----------------------------------------------------

        existing_users = (
            db.query(User)
            .filter(
                User.face_embedding.isnot(None)
            )
            .all()
        )

        duplicate_result = is_face_already_registered(
            face_embedding,
            existing_users
        )

        if duplicate_result["duplicate"]:

            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "This face is already registered "
                    "to another account."
                )
            )


        # ----------------------------------------------------
        # Hash password
        # ----------------------------------------------------

        hashed_password = hash_password(
            password
        )


        # ----------------------------------------------------
        # Create user
        # ----------------------------------------------------

        user = User(

            name=name,

            email=email,

            password_hash=hashed_password,

            face_embedding=face_embedding,

            created_at=datetime.utcnow()

        )


        db.add(user)

        db.flush()


        return user


    finally:

        # ----------------------------------------------------
        # Always remove temporary image
        # ----------------------------------------------------

        if temp_path and os.path.exists(temp_path):

            os.remove(temp_path)


@router.post("/validate-face")
async def validate_face(
    face: UploadFile = File(...)
):

    # --------------------------------------------------------
    # Validate uploaded file
    # --------------------------------------------------------

    if (
        not face.content_type
        or not face.content_type.startswith("image/")
    ):

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Face image must be an image file."
        )


    temp_path = None


    try:

        # ----------------------------------------------------
        # Read image
        # ----------------------------------------------------

        content = await face.read()


        if not content:

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Face image is empty."
            )


        # ----------------------------------------------------
        # Save temporary image
        # ----------------------------------------------------

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=".jpg"
        ) as temp_file:

            temp_path = temp_file.name

            temp_file.write(content)


        # ----------------------------------------------------
        # Detect + generate embedding
        # ----------------------------------------------------

        try:

            embedding = generate_face_embedding(
                temp_path
            )

        except ValueError as e:

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e)
            )

        except Exception as e:

            print(
                "Face validation error:",
                e
            )

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Unable to detect a valid face. "
                    "Please make sure your face is clearly visible."
                )
            )


        # ----------------------------------------------------
        # Successful validation
        # ----------------------------------------------------

        return {
            "valid": True,
            "message": "Face detected successfully.",
            "embedding_dimensions": len(embedding)
        }


    finally:

        # ----------------------------------------------------
        # Remove temporary image
        # ----------------------------------------------------

        if (
            temp_path
            and os.path.exists(temp_path)
        ):

            os.remove(temp_path)


@router.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db_dependency)):
    # --------------------------------------------------------
    # Find user
    # --------------------------------------------------------
    user = (
        db.query(User)
        .filter(
            User.email == request.email.lower().strip()
        )
        .first()
    )

    # --------------------------------------------------------
    # Validate credentials
    # --------------------------------------------------------
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    if not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )
    
    # --------------------------------------------------------
    # Create JWT
    # --------------------------------------------------------

    access_token = create_access_token(
        user_id=user.id,
        email=user.email
    )

    # --------------------------------------------------------
    # Return token
    # --------------------------------------------------------
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email
        }
    }


@router.post("/face-login")
async def face_login(
    email: str = Form(...),
    face: UploadFile = File(...),
    db: Session = Depends(get_db_dependency)
):

    # --------------------------------------------------------
    # Find user
    # --------------------------------------------------------

    user = (
        db.query(User)
        .filter(
            User.email == email.lower().strip()
        )
        .first()
    )

    if not user:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or face."
        )

    # --------------------------------------------------------
    # Make sure the user has registered their face
    # --------------------------------------------------------

    if not user.face_embedding:

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Face authentication is not registered for this account."
        )

    # --------------------------------------------------------
    # Validate uploaded file
    # --------------------------------------------------------

    if (
        not face.content_type
        or not face.content_type.startswith("image/")
    ):

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Face image must be an image file."
        )

    temp_path = None

    try:

        # ----------------------------------------------------
        # Save uploaded image temporarily
        # ----------------------------------------------------

        suffix = os.path.splitext(
            face.filename or ".jpg"
        )[1]

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp_file:

            temp_path = temp_file.name

            content = await face.read()

            temp_file.write(content)

        # ----------------------------------------------------
        # Generate embedding from live/captured face
        # ----------------------------------------------------

        try:

            login_embedding = generate_face_embedding( temp_path )

        except ValueError as e:

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e)
            )

        except Exception as e:

            print("Face processing error:", e)

            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Unable to process the face image. Please try again."
            )

        # ----------------------------------------------------
        # Compare embeddings
        # ----------------------------------------------------

        import numpy as np

        stored_embedding = np.array(
            user.face_embedding,
            dtype=np.float32
        )

        captured_embedding = np.array(
            login_embedding,
            dtype=np.float32
        )

        # ----------------------------------------------------
        # Cosine distance
        # ----------------------------------------------------

        cosine_similarity = (
            np.dot(
                stored_embedding,
                captured_embedding
            )
            /
            (
                np.linalg.norm(stored_embedding)
                *
                np.linalg.norm(captured_embedding)
            )
        )

        cosine_distance = 1 - cosine_similarity

        # ----------------------------------------------------
        # FaceNet512 threshold
        # ----------------------------------------------------

        threshold = 0.30

        verified = (
            cosine_distance <= threshold
        )

        if not verified:

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Face does not match this account."
            )

        # ----------------------------------------------------
        # Create JWT
        # ----------------------------------------------------

        access_token = create_access_token(
            user_id=user.id,
            email=user.email
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email
            },
            "face_verified": True,
            "distance": float(cosine_distance)
        }

    finally:

        # ----------------------------------------------------
        # Delete temporary image
        # ----------------------------------------------------

        if temp_path and os.path.exists(temp_path):

            os.remove(temp_path)


