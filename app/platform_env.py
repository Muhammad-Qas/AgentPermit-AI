import os


def on_railway():
    return any(key in os.environ for key in (
        "RAILWAY_SERVICE_ID", "RAILWAY_DEPLOYMENT_ID", "RAILWAY_PROJECT_ID", "RAILWAY_PUBLIC_DOMAIN"
    ))
