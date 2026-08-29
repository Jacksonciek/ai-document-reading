# type: ignore
import os

from dotenv import load_dotenv
from sqlalchemy import create_engine, func
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base

load_dotenv(override=True)

# Load DB credentials from .env
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = str(os.getenv("DB_PASSWORD")).replace("@", "%40").replace("%23", "#")
DB_HOST = os.getenv("DB_HOST")
DB_NAME = os.getenv("DB_NAME")
DB_PORT = os.getenv("DB_PORT")

# Construct URI
db_uri = f"mysql+mysqlconnector://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"

# db_uri = "mysql+pymysql://kenrickmh:F5n9t0f5k!@localhost/flask_db"
# SQLAlchemy Engine Setup
engine_db = create_engine(
    db_uri,
    pool_size=10,
    max_overflow=20,
    pool_recycle=1800,
    pool_timeout=30,
    pool_pre_ping=True,
)

# Provide a sessionmaker factory so that each operation can obtain an
# independent SQLAlchemy Session instance.  Using a simple factory instead
# of ``scoped_session`` avoids accidentally reusing sessions across threads
# or requests.
session_local = sessionmaker(
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    bind=engine_db,
)

Base = declarative_base()


