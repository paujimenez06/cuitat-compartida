"""Development API scaffold. Every narrative endpoint uses local fallbacks."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import reactions, director, assembly, feed, chronicle, walk
from app.settings import settings

app = FastAPI(title='Ciutat Compartida', version='0.1.0')
app.state.settings = settings
# Development-only policy; review allowed origins before production deployment.
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_credentials=False,
                   allow_methods=['*'], allow_headers=['*'])
for router in (reactions.router, director.router, assembly.router, feed.router,
               chronicle.router, walk.router):
    app.include_router(router, prefix='/api')

@app.get('/api/health')
def health() -> dict[str, bool]:
    return {'ok': True}
