from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    DATABASE_SSL: str = "require"
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 10080

    AI_PROVIDER: str = "ollama"
    STT_PROVIDER: str = "local"
    EMBEDDING_PROVIDER: str = "local"
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"

    OLLAMA_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "thinkit-ai"

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "qwen/qwen3.8-27b"
    GROQ_STT_MODEL: str = "whisper-large-v3-turbo"
    HF_TOKEN: str = ""

    FRONTEND_ORIGIN: str = "http://localhost:5173"
    FRONTEND_APP_URL: str = ""
    PUBLIC_BASE_URL: str = "http://localhost:8000"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_KEY: str = ""
    SUPABASE_BUCKET: str = "thinkit-uploads"
    STORAGE_PROVIDER: str = "auto"
    SUPABASE_VIDEO_BUCKET: str = "thinkit-videos"
    MAX_VIDEO_SIZE_MB: int = 15
    MAX_VIDEO_DURATION_SEC: int = 60
    MAX_VIDEOS_PER_USER: int = 10
    MAX_VIDEO_USER_QUOTA_MB: int = 100
    MAX_VIDEO_GLOBAL_QUOTA_MB: int = 850
    DISABLE_DOCS: bool = False

    EMAIL_PROVIDER: str = "console"
    EMAIL_FROM: str = ""
    EMAIL_FROM_NAME: str = "Think it"
    RESEND_API_KEY: str = ""
    BREVO_API_KEY: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
