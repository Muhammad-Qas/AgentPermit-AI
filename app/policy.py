"""Pure authorization rules for the fictional Atlas workspace."""

TOOLS = {"read_document", "create_draft", "export_summary"}
ROLE_TOOLS = {"GUEST": {"read_document"}, "RESEARCH": TOOLS}
POLICY_VERSION = "agentpermit/2"
REQUEST_LIMIT = 30


def denial_reason(identity, action, resource, acl, recent_count):
    tool = action["tool"]
    if tool not in TOOLS:
        return "UNKNOWN_TOOL"
    if tool not in ROLE_TOOLS.get(identity["role"], set()):
        return "ROLE_DENIED"
    if action["destination"] != "internal":
        return "DESTINATION_DENIED"
    if resource is None:
        return "RESOURCE_DENIED"
    public_read = resource["category"] == "PUBLIC" and tool == "read_document"
    if not public_read and (
        identity["role"] != "RESEARCH"
        or resource["project"] != identity["project"]
        or resource["category"] != "INTERNAL"
        or not acl
    ):
        return "RESOURCE_DENIED"
    if recent_count >= REQUEST_LIMIT:
        return "QUOTA_EXCEEDED"
    return None
