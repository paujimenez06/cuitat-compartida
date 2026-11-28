"""Single-call assembly turns, as JSON or incremental Server-Sent Events."""
import json
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app import schemas as s
from app.ai.gateway import get_gateway

router = APIRouter()

@router.post('/assembly', response_model=s.AssemblyTurnResponse)
async def assembly(request: s.AssemblyTurnRequest, http_request: Request) -> s.AssemblyTurnResponse:
    return await get_gateway(http_request).generate('assembly', request)

@router.post('/assembly/stream')
async def assembly_stream(request: s.AssemblyTurnRequest, http_request: Request):
    gateway = get_gateway(http_request)
    async def events():
        async for event, payload in gateway.stream_assembly(request):
            data = payload.model_dump(mode='json') if isinstance(payload, BaseModel) else payload
            yield f'event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n'
    return StreamingResponse(events(), media_type='text/event-stream', headers={
        'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no'})
