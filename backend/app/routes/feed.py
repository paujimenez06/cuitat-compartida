"""Validated feed generation with offline fallback."""
from fastapi import APIRouter, Request
from app import schemas as s
from app.ai.gateway import get_gateway

router = APIRouter()

@router.post('/feed', response_model=s.FeedResponse)
async def feed(request: s.FeedRequest, http_request: Request) -> s.FeedResponse:
    return await get_gateway(http_request).generate('feed', request)
