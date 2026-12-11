export const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
export function byId(id) {
    const node = document.getElementById(id);
    if (!node)
        throw new Error("Missing interface control: " + id);
    return node;
}
export const label = (value) => value.replaceAll("_", " ").toLowerCase();
export const pct = (value) => (value * 100).toFixed(1) + "%";
export const time = (value) => new Date(value * 1000).toLocaleTimeString();
export const message = (error) => error instanceof Error ? error.message : "Request interrupted.";
export const tag = (value) => '<span class="tag ' +
    esc(value.toLowerCase()) +
    '">' +
    esc(value) +
    "</span>";
export const head = (title, subtitle) => '<header class="head"><h1>' +
    esc(title) +
    "</h1><p>" +
    esc(subtitle) +
    "</p></header>";
export const rows = (pairs) => '<dl class="rows">' +
    pairs
        .map(([key, value]) => "<div><dt>" + esc(key) + "</dt><dd>" + esc(value) + "</dd></div>")
        .join("") +
    "</dl>";
export const table = (headers, body) => '<div class="scroll" tabindex="0"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    body
        .map((row) => "<tr>" +
        row.map((cell) => "<td>" + esc(cell) + "</td>").join("") +
        "</tr>")
        .join("") +
    "</tbody></table></div>";
