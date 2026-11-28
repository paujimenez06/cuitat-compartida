"""Load backend/.env independently of the server working directory."""
from dataclasses import dataclass, field
import os
from pathlib import Path
from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parents[1] / '.env'
DEMO_PATH = Path(__file__).resolve().parent / 'demo'

@dataclass(frozen=True)
class Settings:
    anthropic_api_key: str = field(default='', repr=False)
    model_fast: str = 'claude-haiku-5-5'
    model_smart: str = 'claude-sonnet-5-5'
    demo_mode: bool = False
    record_demo: bool = False
    cache_ttl_seconds: float = 60
    cache_max_entries: int = 256
    demo_path: Path = DEMO_PATH

def load_settings() -> Settings:
    load_dotenv(ENV_PATH, override=False)
    return Settings(
        anthropic_api_key=os.getenv('ANTHROPIC_API_KEY', ''),
        model_fast=os.getenv('MODEL_FAST') or 'claude-haiku-5-5',
        model_smart=os.getenv('MODEL_SMART') or 'claude-sonnet-5-5',
        demo_mode=os.getenv('DEMO_MODE', 'false').lower() in {'true', '1', 'yes'},
        record_demo=os.getenv('RECORD_DEMO', 'false').lower() in {'true', '1', 'yes'},
        cache_ttl_seconds=max(0, float(os.getenv('CACHE_TTL_SECONDS', '60'))),
        cache_max_entries=max(1, int(os.getenv('CACHE_MAX_ENTRIES', '256'))),
    )

settings = load_settings()
