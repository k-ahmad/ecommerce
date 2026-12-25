"""Store settings: the payment accounts customers can pay to."""

from flask import Blueprint, current_app

from extensions import get_db
from utils import ApiError, admin_required, get_json, ok

bp = Blueprint("settings", __name__, url_prefix="/api")

COD = "Cash on Delivery"

# Methods the admin can fill in. Cash on Delivery is always available.
DEFAULT_METHODS = [
    {"key": "easypaisa", "label": "Easypaisa", "accountTitle": "", "accountNumber": "", "instructions": "", "enabled": False},
    {"key": "jazzcash", "label": "JazzCash", "accountTitle": "", "accountNumber": "", "instructions": "", "enabled": False},
    {"key": "bank", "label": "Bank Transfer", "accountTitle": "", "accountNumber": "", "instructions": "", "enabled": False},
]


def load_methods():
    doc = get_db().settings.find_one({"_id": "payment"}) or {}
    saved = {m.get("key"): m for m in doc.get("methods", [])}
    methods = []
    for default in DEFAULT_METHODS:
        method = dict(default)
        method.update({k: v for k, v in saved.get(default["key"], {}).items() if k in default})
        methods.append(method)
    return methods


def ready(method):
    """A method is shown to customers only when it is enabled and has an account number."""
    return bool(method["enabled"] and method["accountNumber"].strip())


@bp.get("/settings/payment")
def public_payment_settings():
    methods = [m for m in load_methods() if ready(m)]
    return ok({"cod": True, "methods": methods})


@bp.get("/admin/settings/payment")
@admin_required
def admin_payment_settings(admin):
    return ok({"methods": load_methods()})


@bp.put("/admin/settings/payment")
@admin_required
def save_payment_settings(admin):
    data = get_json()
    incoming = data.get("methods")
    if not isinstance(incoming, list):
        raise ApiError("methods must be a list.", 400)

    allowed = {m["key"] for m in DEFAULT_METHODS}
    clean = []
    for row in incoming:
        if not isinstance(row, dict) or row.get("key") not in allowed:
            raise ApiError("Unknown payment method.", 400)
        clean.append({
            "key": row["key"],
            "label": next(m["label"] for m in DEFAULT_METHODS if m["key"] == row["key"]),
            "accountTitle": str(row.get("accountTitle") or "").strip()[:80],
            "accountNumber": str(row.get("accountNumber") or "").strip()[:60],
            "instructions": str(row.get("instructions") or "").strip()[:300],
            "enabled": bool(row.get("enabled")),
        })

    get_db().settings.update_one({"_id": "payment"}, {"$set": {"methods": clean}}, upsert=True)
    return ok({"methods": load_methods()})


@bp.get("/admin/upload-config")
@admin_required
def upload_config(admin):
    """Where the admin apps send product photos (Cloudinary unsigned upload)."""
    cloud = current_app.config.get("CLOUDINARY_CLOUD_NAME", "")
    preset = current_app.config.get("CLOUDINARY_UPLOAD_PRESET", "")
    return ok({"enabled": bool(cloud and preset), "cloudName": cloud, "uploadPreset": preset})


# ---------------- STORE SETTINGS (delivery, contact) ----------------

def load_store():
    """Store settings: values saved by the admin, with the .env values as defaults."""
    cfg = current_app.config
    saved = (get_db().settings.find_one({"_id": "store"}) or {}).get("values", {})
    return {
        "deliveryFee": saved.get("deliveryFee", cfg["DELIVERY_FEE"]),
        "freeDeliveryAbove": saved.get("freeDeliveryAbove", cfg["FREE_DELIVERY_ABOVE"]),
        "whatsapp": saved.get("whatsapp", "923322083983"),
        "phone": saved.get("phone", "+923322083983"),
        "email": saved.get("email", "kashiinformation@gmail.com"),
    }


@bp.get("/settings/store")
def public_store_settings():
    return ok(load_store())


@bp.put("/admin/settings/store")
@admin_required
def save_store_settings(admin):
    data = get_json()
    values = load_store()

    for key in ("deliveryFee", "freeDeliveryAbove"):
        if key in data:
            try:
                number = int(data[key])
            except (TypeError, ValueError):
                raise ApiError(f"{key} must be a whole number.", 400)
            if not 0 <= number <= 1_000_000:
                raise ApiError(f"{key} must be between 0 and 1,000,000.", 400)
            values[key] = number

    if "whatsapp" in data:
        digits = "".join(ch for ch in str(data["whatsapp"]) if ch.isdigit())
        if digits and not 10 <= len(digits) <= 15:
            raise ApiError("WhatsApp number must be 10 to 15 digits with country code (e.g. 923001234567).", 400)
        values["whatsapp"] = digits

    if "phone" in data:
        values["phone"] = str(data["phone"] or "").strip()[:20]

    if "email" in data:
        email = str(data["email"] or "").strip()[:80]
        if email and ("@" not in email or "." not in email.split("@")[-1]):
            raise ApiError("Please enter a valid email address.", 400)
        values["email"] = email

    get_db().settings.update_one({"_id": "store"}, {"$set": {"values": values}}, upsert=True)
    return ok(load_store())
