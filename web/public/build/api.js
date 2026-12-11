let token = "";
export function setToken(value) {
    token = value;
}
export class ApiError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
export async function api(path, body) {
    const session = token;
    const headers = {};
    if (session)
        headers.Authorization = "Bearer " + session;
    if (body !== undefined)
        headers["Content-Type"] = "application/json";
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
        throw new ApiError(response.status, typeof data.detail === "string" ? data.detail : "The request failed.");
    }
    return (await response.json());
}
