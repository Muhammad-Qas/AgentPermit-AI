"""Thin synchronous client. Protected effects belong to the gateway."""

from uuid import uuid4

import httpx


class GatewayError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


class AgentPermit:
    def __init__(self, base_url="http://127.0.0.1:8000"):
        url = httpx.URL(base_url)
        local = url.host in {"localhost", "127.0.0.1", "::1"}
        if (
            url.username
            or url.password
            or not (url.scheme == "https" or (url.scheme == "http" and local))
        ):
            raise ValueError("Use loopback HTTP or a trusted HTTPS gateway.")
        self._http = httpx.Client(
            base_url=base_url.rstrip("/") + "/api/", timeout=20, trust_env=False, follow_redirects=False
        )

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        try:
            if "Authorization" in self._http.headers:
                self.request("POST", "logout", {})
        except GatewayError as error:
            if exc_type is None and error.status != 401:
                raise
        finally:
            self._http.close()

    def request(self, method, path, data=None):
        # Keep the bearer on this client's configured service.
        if not path or ":" in path or path.startswith(("/", "\\")) or ".." in path or "\\" in path:
            raise ValueError("Expected a relative API path.")
        response = self._http.request(method, path, json=data)
        if not response.is_success:
            try:
                detail = response.json()["detail"]
            except (ValueError, KeyError, TypeError):
                detail = "Gateway request failed."
            raise GatewayError(response.status_code, str(detail))
        return response.json()

    def login(self, username, password):
        if "Authorization" in self._http.headers:
            self.request("POST", "logout", {})
            del self._http.headers["Authorization"]
        session = self.request("POST", "login", {"username": username, "password": password})
        self._http.headers["Authorization"] = "Bearer " + session["token"]
        return session["user"]

    def action(
        self, tool, resource, *, records=1, destination="internal", task_id=None, request_id=None
    ):
        body = dict(
            tool=tool,
            resource_id=resource,
            records=records,
            destination=destination,
            request_id=request_id or str(uuid4()),
        )
        if task_id is not None:
            body["task_id"] = task_id
        return self.request("POST", "actions", body)

    def audit(self):
        return self.request("GET", "audit")

    def register(self, label):
        return self.request("POST", "governance/agents", {"label": label})

    def grant(self, agent, task_id, resource, tool, minutes):
        return self.request(
            "POST",
            f"governance/agents/{agent}/grants",
            dict(task_id=task_id, resource_id=resource, tool=tool, minutes=minutes),
        )

    def review(self, review_id, approve, reason):
        return self.request("POST", "reviews/" + review_id, dict(approve=approve, reason=reason))
