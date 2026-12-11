"""Online and offline features measure only activity preceding the current request."""

FEATURES = [
    "requests_60s",
    "denials_300s",
    "unique_resources_300s",
    "records_300s",
    "records_requested",
    "seconds_since_previous",
    "new_category",
    "is_export",
    "is_internal",
]


def build_features(now, history, action):
    recent = [event for event in history if 0 <= now - event["ts"] <= 300]
    previous = max((event["ts"] for event in recent), default=None)
    return [
        sum(now - event["ts"] <= 60 for event in recent),
        sum(event["decision"] == "BLOCK" for event in recent),
        len({event["resource_id"] for event in recent}),
        sum(event["records"] for event in recent),
        action["records"],
        now - previous if previous is not None else 300.0,
        int(bool(recent) and action["category"] not in {event["category"] for event in recent}),
        int(action["tool"] == "export_summary"),
        int(action["category"] == "INTERNAL"),
    ]
