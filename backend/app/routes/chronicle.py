"""Validated chronicle generation with offline fallback."""
from fastapi import APIRouter, Request
from app import schemas as s
from app.ai.gateway import get_gateway

router = APIRouter()

@router.post('/chronicle', response_model=s.ChronicleResponse)
async def chronicle(request: s.ChronicleRequest, http_request: Request) -> s.ChronicleResponse:
    return await get_gateway(http_request).generate('chronicle', request)
