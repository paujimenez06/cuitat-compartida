"""Validated reactions generation with offline fallback."""
from fastapi import APIRouter, Request
from app import schemas as s
from app.ai.gateway import get_gateway

router = APIRouter()

@router.post('/reactions', response_model=s.ReactionsResponse)
async def reactions(request: s.ReactionsRequest, http_request: Request) -> s.ReactionsResponse:
    return await get_gateway(http_request).generate('reactions', request)
