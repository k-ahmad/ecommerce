"""
App settings. All secrets come from the .env file,
no password is written inside the code.
"""

import os
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()


class Config:
    # Flask
    SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production")
    DEBUG = os.getenv("FLASK_DEBUG", "0") == "1"

    # MongoDB (local: mongodb://localhost:27017, online: MongoDB Atlas link)
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "novastore")

    # JWT login token
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "change-me-too-in-production")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        days=int(os.getenv("JWT_EXPIRES_DAYS", "7"))
    )

    # Which frontends may call this backend (comma-separated)
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    # Photo upload (Cloudinary, unsigned preset). Both are public values, not secrets.
    CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    CLOUDINARY_UPLOAD_PRESET = os.getenv("CLOUDINARY_UPLOAD_PRESET", "").strip()

    # Store settings
    FREE_DELIVERY_ABOVE = int(os.getenv("FREE_DELIVERY_ABOVE", "5000"))
    DELIVERY_FEE = int(os.getenv("DELIVERY_FEE", "250"))

    # Password reset email (SMTP). If empty, the code is only shown in the server log.
    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    MAIL_FROM = os.getenv("MAIL_FROM", "")
    RESET_CODE_MINUTES = int(os.getenv("RESET_CODE_MINUTES", "15"))


class TestConfig(Config):
    TESTING = True
    MONGO_URI = "mongomock://localhost"
    MONGO_DB_NAME = "novastore_test"
    JWT_SECRET_KEY = "test-secret-key-that-is-long-enough-123"
    SECRET_KEY = "test-secret"
