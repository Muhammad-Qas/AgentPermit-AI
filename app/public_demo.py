"""Restricted, disposable demonstration entry point. Launch with one worker."""

from app.main import create_app

app = create_app(public_demo=True)
