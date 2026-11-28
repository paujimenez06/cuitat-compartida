"""Fallback API routes; AI integration is a later task."""
from fastapi import APIRouter
from app import schemas as s
from app.routes import fallbacks

router = APIRouter()

@router.post('/director', response_model=s.DirectorResponse)
def director(request: s.DirectorRequest) -> s.DirectorResponse:
    return fallbacks.director(request)

@router.post('/director/resolve', response_model=s.ResolveResponse)
def resolve(request: s.ResolveRequest) -> s.ResolveResponse:
    return fallbacks.resolve(request)
