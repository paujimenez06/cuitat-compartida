"""Fallback API routes; AI integration is a later task."""
from fastapi import APIRouter
from app import schemas as s
from app.routes import fallbacks

router = APIRouter()

@router.post('/reactions', response_model=s.ReactionsResponse)
def reactions(request: s.ReactionsRequest) -> s.ReactionsResponse:
    return fallbacks.reactions(request)
