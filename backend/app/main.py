"""Development API with validated AI generation and deterministic fallbacks."""
from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.ai.gateway import Gateway
from app.routes import reactions, director, assembly, feed, chronicle, walk
from app.settings import settings

logging.basicConfig(level=logging.INFO, format='%(levelname)s %(name)s %(message)s')

@asynccontextmanager
async def lifespan(app):
    yield
    await app.state.gateway.close()

app = FastAPI(title='Ciutat Compartida', version='0.2.0', lifespan=lifespan)
app.state.settings = settings
app.state.gateway = Gateway(settings)
# Development-only policy; review allowed origins before production deployment.
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_credentials=False,
                   allow_methods=['*'], allow_headers=['*'])
for router in (reactions.router, director.router, assembly.router, feed.router,
               chronicle.router, walk.router):
    app.include_router(router, prefix='/api')

@app.get('/api/health')
def health() -> dict[str, bool]:
    return {'ok': True}
