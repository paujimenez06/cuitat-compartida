"""Fallback API routes; AI integration is a later task."""
from fastapi import APIRouter
from app import schemas as s
from app.routes import fallbacks

router = APIRouter()

@router.post('/assembly', response_model=s.AssemblyTurnResponse)
def assembly(request: s.AssemblyTurnRequest) -> s.AssemblyTurnResponse:
    return fallbacks.assembly(request)
