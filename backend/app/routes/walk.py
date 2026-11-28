"""Validated walk generation with offline fallback."""
from fastapi import APIRouter, Request
from app import schemas as s
from app.ai.gateway import get_gateway

router = APIRouter()

@router.post('/walk', response_model=s.WalkResponse)
async def walk(request: s.WalkRequest, http_request: Request) -> s.WalkResponse:
    return await get_gateway(http_request).generate('walk', request)
