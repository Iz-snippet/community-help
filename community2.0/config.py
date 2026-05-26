import os
from dotenv import load_dotenv

# Load environment variables from .env file if it exists
load_dotenv()

class Config:
    SECRET_KEY = os.getenv('SECRET_KEY', 'super_secret_glassmorphic_key_for_ngo_platform_2026')
    
    # SQLAlchemy configuration
    SQLALCHEMY_DATABASE_URI = os.getenv('DATABASE_URL', 'sqlite:///database.db')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Upload folder directories
    UPLOAD_FOLDER = os.getenv('UPLOAD_FOLDER', os.path.join('static', 'uploads'))
    QRCODE_FOLDER = os.getenv('QRCODE_FOLDER', os.path.join('static', 'qrcodes'))
    
    # App-level limits
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5MB limit
