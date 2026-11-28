"""Keep every test independent from developer credentials and network access."""
import socket
import pytest
from app.ai.gateway import Gateway
from app.main import app
from app.settings import Settings

@pytest.fixture(autouse=True)
def offline_app(monkeypatch):
    original = app.state.gateway
    app.state.gateway = Gateway(Settings())
    def no_network(*args, **kwargs):
        raise AssertionError('Tests must not use the network')
    monkeypatch.setattr(socket.socket, 'connect', no_network)
    yield
    app.state.gateway = original
