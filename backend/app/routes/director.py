"""Generate and resolve conflicts using the shared narrative gateway."""
from fastapi import APIRouter, Request
from app import schemas as s
from app.ai.gateway import get_gateway

router = APIRouter()

@router.post('/director', response_model=s.DirectorResponse)
async def director(request: s.DirectorRequest, http_request: Request) -> s.DirectorResponse:
    return await get_gateway(http_request).generate('director', request)

@router.post('/director/resolve', response_model=s.ResolveResponse)
async def resolve(request: s.ResolveRequest, http_request: Request) -> s.ResolveResponse:
    return await get_gateway(http_request).generate('resolve', request)
