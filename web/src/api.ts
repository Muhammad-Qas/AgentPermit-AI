export type Person = {
  username: string;
  role: "GUEST" | "RESEARCH" | "REVIEWER";
  agent: string;
  project: string;
};
export type Proposal = {
  tool: string;
  resource_id: string;
  records: number;
  destination: "internal" | "external";
};
export type Risk = {
  score: number;
  threshold: number;
  model_version: string;
  context: { feature: string; observed: number; training_median: number }[];
};
export type Receipt = {
  request_id: string;
  decision: string;
  reason: string;
  execution: string;
  policy_allowed: boolean;
  risk: Risk | null;
  result: { title: string; content?: string; effect_id?: number } | null;
  replayed?: boolean;
};
export type Audit = {
  id: number;
  ts: number;
  agent: string;
  tool: string;
  decision: string;
  reason: string;
  execution: string;
  request_id: string;
  score: number | null;
};
export type Review = {
  execution: string;
  id: string;
  request_id: string;
  agent: string;
  expires: number;
  action: Proposal;
  status: string;
  reason: string;
  risk: Risk | null;
};
export type Metrics = {
  feature_importance?: Record<string, number>;
  selected_model: string;
  dataset_rows: number;
  threshold: number;
  test: Measures & { confusion_matrix: number[][] };
  validation: Record<string, Measures>;
  splits: Record<string, { groups: number; rows: number; positive: number }>;
};
type Measures = {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  average_precision: number;
};
export type Catalog = {
  providers: {
    id: string;
    label: string;
    enabled: boolean;
    source: string;
    model: string | null;
  }[];
  cases: { id: string; title: string; scenario: string; expected: string }[];
};
export type Finding = {
  title: string;
  provider: string;
  model: string;
  source: string;
  expected: string;
  verdict: string;
  match: boolean;
};

let token = "";
export function setToken(value: string) {
  token = value;
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, body?: object): Promise<T> {
  const session = token;
  const headers: Record<string, string> = {};
  if (session) headers.Authorization = "Bearer " + session;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(40000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && session && session === token)
      window.dispatchEvent(new Event("session-expired"));
    throw new ApiError(
      response.status,
      typeof data.detail === "string" ? data.detail : "The request failed.",
    );
  }
  return (await response.json()) as T;
}
