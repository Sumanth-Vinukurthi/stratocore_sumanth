from contextlib import contextmanager
from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, String, JSON, DateTime
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from datetime import date
from contextlib import contextmanager
from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, String, JSON, DateTime, ForeignKey,Float,UniqueConstraint,Date
from sqlalchemy.orm import DeclarativeBase, sessionmaker, relationship

DATABASE_URL = "sqlite:///Database/history.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine)

class Base(DeclarativeBase):
    pass

#

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    face_embedding = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    sessions = relationship("ChatSession", back_populates="user", cascade="all, delete-orphan")
    token_usage = relationship("UserTokenUsage",back_populates="user",cascade="all, delete-orphan")

class ChatSession(Base):
    __tablename__ = "sessions"
    id = Column(Integer, primary_key=True)
    session_id = Column( String, unique=True, nullable=False, index=True)
    title = Column(String, nullable=False, default="New Conversation")
    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True,
        index=True
    )
    messages = Column(JSON, default=list, nullable=False)
    created_at = Column( DateTime, default=datetime.utcnow)
    updated_at = Column( DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    user = relationship("User", back_populates="sessions")

class UserTokenUsage(Base):
    __tablename__ = "user_token_usage"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer,ForeignKey("users.id", ondelete="CASCADE"),nullable=False,index=True)
    usage_date = Column(Date, nullable=False, index=True)
    input_tokens = Column(Integer, default=0, nullable=False)
    output_tokens = Column(Integer, default=0, nullable=False)
    total_tokens = Column(Integer, default=0, nullable=False)
    cost = Column(Float, default=0.0, nullable=False)
    user = relationship("User", back_populates="token_usage")
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "usage_date",
            name="uq_user_usage_date"
        ),
    )


Base.metadata.create_all(engine)

@contextmanager
def get_db():
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

        
def get_db_dependency():
    db = SessionLocal()

    try:
        yield db
        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()

def update_tokens(token_usage,db,current_user):
    
    usage_date = date.today()
    usage = (
        db.query(UserTokenUsage)
        .filter(
            UserTokenUsage.user_id == current_user.id,
            UserTokenUsage.usage_date == usage_date
        )
        .first()
    )
    if usage is None:
        usage = UserTokenUsage(
            user_id=current_user.id,
            usage_date=usage_date,
            input_tokens=token_usage.get("input_tokens", 0),
            output_tokens=token_usage.get("output_tokens", 0),
            total_tokens=token_usage.get("total_tokens", 0),
            cost=token_usage.get("cost", 0.0)
        )
        db.add(usage)
    else:
        usage.input_tokens += token_usage.get("input_tokens", 0)
        usage.output_tokens += token_usage.get("output_tokens", 0)
        usage.total_tokens += token_usage.get("total_tokens", 0)
        usage.cost += token_usage.get("cost", 0.0)
    
    db.commit()
    print("Updated token Usage :",token_usage)