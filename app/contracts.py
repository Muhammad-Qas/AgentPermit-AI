from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Login(Contract):
    username: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=1, max_length=128, repr=False)


class Action(Contract):
    request_id: str = Field(min_length=36, max_length=36)
    tool: str = Field(pattern=r"^[a-z_]{1,40}$")
    resource_id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    records: int = Field(ge=1, le=10)
    destination: Literal["internal", "external"] = "internal"

    @field_validator("request_id")
    @classmethod
    def canonical_uuid(cls, value):
        return str(UUID(value))


class Review(Contract):
    approve: bool
    reason: str = Field(min_length=3, max_length=240)


class ArenaRun(Contract):
    provider: Literal["fixture", "openai", "claude", "gemini", "ollama"]
    case: Literal["project-read", "outside-export", "guest-draft"]


class Comparison(Contract):
    case: Literal["all", "brief", "scope", "burst", "note", "export"] = "all"
    repetitions: int = Field(default=1, ge=1, le=3)
    model: str | None = Field(default=None, min_length=1, max_length=100)
