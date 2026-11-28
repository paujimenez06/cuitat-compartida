"""Fallback API routes; AI integration is a later task."""
from fastapi import APIRouter
from app import schemas as s
from app.routes import fallbacks

router = APIRouter()

@router.post('/walk', response_model=s.WalkResponse)
def walk(request: s.WalkRequest) -> s.WalkResponse:
    return fallbacks.walk(request)
