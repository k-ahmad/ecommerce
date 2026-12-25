"""Push notifications through the Expo push service."""

import json
import urllib.request

from flask import current_app

from extensions import get_db
from utils import now

EXPO_URL = "https://exp.host/--/api/v2/push/send"


def valid_token(token):
    return isinstance(token, str) and token.startswith(("ExponentPushToken[", "ExpoPushToken[")) and token.endswith("]")


def post_messages(messages):
    """Send a list of messages. Kept separate so tests can replace it."""
    request = urllib.request.Request(
        EXPO_URL,
        data=json.dumps(messages).encode(),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=5) as response:
        return json.loads(response.read() or b"{}")


def notify(title, body, user_id=None, role=None, data=None):
    """Notify one user (user_id) or all users with a role (e.g. "admin").
    The notification is saved in the in-app inbox and also pushed to the phones.
    A failure here must never break the request, so errors are only logged."""
    try:
        query = {}
        if user_id is not None:
            query["user_id"] = user_id
        if role is not None:
            query["role"] = role
        if not query:
            return

        # Inbox entry (shown in the Notifications screen)
        get_db().notifications.insert_one({
            "user_id": user_id,
            "role": role,
            "title": title,
            "body": body,
            "to": (data or {}).get("to", ""),
            "read_by": [],
            "created_at": now(),
        })

        tokens = [row["token"] for row in get_db().push_tokens.find(query)]
        if not tokens:
            return

        post_messages([
            {
                "to": token,
                "title": title,
                "body": body,
                "data": data or {},
                "sound": "default",
                "channelId": "default",
            }
            for token in tokens
        ])
    except Exception as error:  # noqa: BLE001
        current_app.logger.warning("Push notification failed: %s", error)
