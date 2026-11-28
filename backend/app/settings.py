"""Load backend/.env independently of the server working directory."""
from dataclasses import dataclass
import os
from pathlib import Path
from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parents[1] / '.env'

@dataclass(frozen=True)
class Settings:
    anthropic_api_key: str
    model_fast: str
    model_smart: str
    demo_mode: bool

def load_settings() -> Settings:
    load_dotenv(ENV_PATH, override=False)
    return Settings(
        anthropic_api_key=os.getenv('ANTHROPIC_API_KEY', ''),
        model_fast=os.getenv('MODEL_FAST') or 'claude-haiku-5-5',
        model_smart=os.getenv('MODEL_SMART') or 'claude-sonnet-5-5',
        demo_mode=os.getenv('DEMO_MODE', 'false').lower() in {'true', '1', 'yes'},
    )

settings = load_settings()
