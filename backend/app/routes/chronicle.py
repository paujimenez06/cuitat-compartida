"""Fallback API routes; AI integration is a later task."""
from fastapi import APIRouter
from app import schemas as s
from app.routes import fallbacks

router = APIRouter()

@router.post('/chronicle', response_model=s.ChronicleResponse)
def chronicle(request: s.ChronicleRequest) -> s.ChronicleResponse:
    return fallbacks.chronicle(request)
