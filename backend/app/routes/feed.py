"""Fallback API routes; AI integration is a later task."""
from fastapi import APIRouter
from app import schemas as s
from app.routes import fallbacks

router = APIRouter()

@router.post('/feed', response_model=s.FeedResponse)
def feed(request: s.FeedRequest) -> s.FeedResponse:
    return fallbacks.feed(request)
