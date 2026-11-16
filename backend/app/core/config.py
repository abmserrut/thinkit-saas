from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 10080
    OLLAMA_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "thinkit-ai"
    FRONTEND_ORIGIN: str = "http://localhost:5173"
    PUBLIC_BASE_URL: str = "http://localhost:8000"

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()