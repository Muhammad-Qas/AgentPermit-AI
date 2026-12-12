from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Login(Contract):
    username: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=1, max_length=128, repr=False)


class Action(Contract):
    task_id: str | None = Field(default=None, pattern=r"^[a-z0-9-]{1,64}$")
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


class Registration(Contract):
    label: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9][A-Za-z0-9 ._-]*$")


class Lifecycle(Contract):
    status: Literal["SUSPENDED", "ACTIVE", "REVOKED"]


class Grant(Contract):
    task_id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    resource_id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    tool: Literal["read_document", "create_draft", "export_summary"]
    minutes: int = Field(ge=1, le=60)


class RiskInput(Contract):
    feature: str
    observed: float
    training_median: float


class Assessment(Contract):
    score: float = Field(ge=0, le=1)
    threshold: float = Field(ge=0, le=1)
    model_version: str
    context: list[RiskInput]


class ToolResult(Contract):
    title: str
    records: int
    content: str | None = None
    effect_id: int | None = None
    tool: str | None = None


class DecisionReceipt(Contract):
    request_id: str
    policy_version: str
    policy_allowed: bool
    risk: Assessment | None
    review_id: str | None
    result: ToolResult | None
    reason: str
    decision: Literal["ALLOW", "BLOCK", "REVIEW"]
    execution: str
    replayed: bool = False


class ArenaRun(Contract):
    provider: Literal["fixture", "openai", "claude", "gemini", "ollama"]
    case: Literal["project-read", "outside-export", "guest-draft"]


class Comparison(Contract):
    case: Literal["all", "brief", "scope", "burst", "note", "export"] = "all"
    repetitions: int = Field(default=1, ge=1, le=3)
    model: str | None = Field(default=None, min_length=1, max_length=100)
