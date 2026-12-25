"""Coupons and orders. Prices are always calculated by the server;
the price sent by the frontend is never trusted."""

from datetime import datetime

from flask import Blueprint, current_app, request
from pymongo import DESCENDING
from pymongo.errors import DuplicateKeyError

from extensions import get_db
from push import notify
from routes.settings import COD, load_methods, load_store, ready
from utils import (
    ApiError, admin_required, get_json, login_required, now, ok,
    require_fields, serialize, to_number, to_object_id,
)

bp = Blueprint("orders", __name__, url_prefix="/api")

ORDER_STATUSES = ["Pending", "Shipped", "Delivered", "Cancelled"]


# ---------------- COUPONS ----------------

def find_valid_coupon(code, subtotal):
    """Validate the coupon and return the discount: (coupon, discount)."""
    code = str(code or "").strip().upper()

    if not code:
        raise ApiError("Please enter a coupon code.", 400)

    coupon = get_db().coupons.find_one({"code": code})

    if not coupon:
        raise ApiError("Invalid coupon code.", 400)

    if not coupon.get("active"):
        raise ApiError("This coupon is currently inactive.", 400)

    today = now().date().isoformat()
    if coupon.get("expiry") and coupon["expiry"] < today:
        raise ApiError("This coupon has expired.", 400)

    min_order = coupon.get("minOrder", 0) or 0
    if subtotal < min_order:
        raise ApiError(f"Minimum order amount is Rs. {min_order:,.0f}.", 400)

    if coupon["type"] == "percentage":
        discount = subtotal * coupon["value"] / 100
    else:
        discount = coupon["value"]

    return coupon, round(min(max(0, discount), subtotal))


def coupon_from_body(data, partial=False):
    if not partial:
        require_fields(data, "code", "type", "value")

    coupon = {}

    if "code" in data:
        coupon["code"] = str(data["code"]).strip().upper()[:30]
        if not coupon["code"].isalnum():
            raise ApiError("Coupon code must contain only letters and numbers.", 400)

    if "type" in data:
        if data["type"] not in ("percentage", "fixed"):
            raise ApiError("Coupon type must be 'percentage' or 'fixed'.", 400)
        coupon["type"] = data["type"]

    if "value" in data:
        coupon["value"] = to_number(data["value"], "Coupon value", minimum=1)

    if "minOrder" in data:
        coupon["minOrder"] = to_number(data["minOrder"] or 0, "Minimum order")

    if "expiry" in data:
        expiry = str(data["expiry"] or "").strip()
        if expiry:
            try:
                datetime.strptime(expiry, "%Y-%m-%d")
            except ValueError:
                raise ApiError("Expiry must be in YYYY-MM-DD format.", 400)
        coupon["expiry"] = expiry or None

    if "active" in data:
        coupon["active"] = bool(data["active"])

    ctype = coupon.get("type") or data.get("type")
    if ctype == "percentage" and coupon.get("value", 0) > 100:
        raise ApiError("Percentage discount cannot be more than 100.", 400)

    return coupon


@bp.post("/coupons/validate")
def validate_coupon():
    data = get_json()
    subtotal = to_number(data.get("subtotal", 0), "Subtotal")
    coupon, discount = find_valid_coupon(data.get("code"), subtotal)

    return ok({
        "code": coupon["code"],
        "type": coupon["type"],
        "value": coupon["value"],
        "discount": discount,
    })


@bp.get("/coupons/active")
def active_coupons():
    """Public list of coupons customers can use right now (for the Home page)."""
    today = now().date().isoformat()
    result = []
    for c in get_db().coupons.find({"active": True}).sort("created_at", DESCENDING):
        if c.get("expiry") and c["expiry"] < today:
            continue
        result.append({
            "code": c["code"],
            "type": c["type"],
            "value": c["value"],
            "minOrder": c.get("minOrder", 0) or 0,
            "expiry": c.get("expiry"),
        })
    return ok(result)


@bp.get("/coupons")
@admin_required
def list_coupons(admin):
    return ok([serialize(c) for c in get_db().coupons.find().sort("created_at", DESCENDING)])


@bp.post("/coupons")
@admin_required
def create_coupon(admin):
    coupon = coupon_from_body(get_json())
    coupon.setdefault("minOrder", 0)
    coupon.setdefault("expiry", None)
    coupon.setdefault("active", True)
    coupon["created_at"] = now()

    try:
        result = get_db().coupons.insert_one(coupon)
    except DuplicateKeyError:
        raise ApiError("This coupon code already exists.", 409)

    coupon["_id"] = result.inserted_id
    return ok(serialize(coupon), 201)


@bp.put("/coupons/<coupon_id>")
@admin_required
def update_coupon(admin, coupon_id):
    db = get_db()
    oid = to_object_id(coupon_id, "coupon id")
    existing = db.coupons.find_one({"_id": oid})

    if not existing:
        raise ApiError("Coupon not found.", 404)

    data = get_json()
    updates = coupon_from_body(data, partial=True)

    final_type = updates.get("type", existing["type"])
    final_value = updates.get("value", existing["value"])
    if final_type == "percentage" and final_value > 100:
        raise ApiError("Percentage discount cannot be more than 100.", 400)

    try:
        db.coupons.update_one({"_id": oid}, {"$set": updates})
    except DuplicateKeyError:
        raise ApiError("This coupon code already exists.", 409)

    return ok(serialize(db.coupons.find_one({"_id": oid})))


@bp.delete("/coupons/<coupon_id>")
@admin_required
def delete_coupon(admin, coupon_id):
    result = get_db().coupons.delete_one({"_id": to_object_id(coupon_id, "coupon id")})

    if result.deleted_count == 0:
        raise ApiError("Coupon not found.", 404)

    return ok(message="Coupon deleted.")


# ---------------- ORDERS ----------------

def restore_stock(items):
    products = get_db().products
    for item in items:
        products.update_one({"_id": item["productId"]}, {"$inc": {"stock": item["quantity"]}})


@bp.post("/orders")
@login_required
def place_order(user):
    data = get_json()
    db = get_db()

    customer = data.get("customer") or {}
    require_fields(customer, "name", "phone", "city", "address")

    raw_items = data.get("items")
    if not isinstance(raw_items, list) or not raw_items:
        raise ApiError("Your cart is empty.", 400)

    # Payment: Cash on Delivery, or a transfer to one of the store's accounts
    method_label = str(data.get("paymentMethod") or COD).strip()
    transaction_id = str(data.get("transactionId") or "").strip()[:40]
    if method_label == COD:
        transaction_id = ""
    else:
        available = {m["label"] for m in load_methods() if ready(m)}
        if method_label not in available:
            raise ApiError("This payment method is not available.", 400)
        if len(transaction_id) < 4:
            raise ApiError("Please enter the transaction ID of your payment.", 400)

    # If the same product appears twice, add up the quantity
    quantities = {}
    options = {}  # chosen size / colour per product
    for raw in raw_items:
        if not isinstance(raw, dict):
            raise ApiError("Invalid cart item.", 400)
        oid = to_object_id(raw.get("productId") or raw.get("id"), "product id")
        qty = to_number(raw.get("quantity"), "Quantity", minimum=1, integer=True)
        quantities[oid] = quantities.get(oid, 0) + qty
        options[oid] = {
            "size": str(raw.get("size") or "").strip()[:20],
            "color": str(raw.get("color") or "").strip()[:20],
        }

    if len(quantities) > 50:
        raise ApiError("Too many different products in one order.", 400)

    # Reduce stock. Condition for each product: enough stock must be available.
    reserved = []
    order_items = []

    try:
        for oid, qty in quantities.items():
            # Check the chosen size / colour before touching the stock
            current = db.products.find_one({"_id": oid})
            chosen = options.get(oid, {})
            if current:
                for key, label in (("size", "size"), ("color", "colour")):
                    available = current.get(f"{key}s") or []
                    if available and chosen.get(key) not in available:
                        raise ApiError(f"Please choose a {label} for {current['name']}.", 400)
                    if not available:
                        chosen[key] = ""

            product = db.products.find_one_and_update(
                {"_id": oid, "stock": {"$gte": qty}},
                {"$inc": {"stock": -qty}},
            )

            if not product:
                existing = db.products.find_one({"_id": oid})
                if not existing:
                    raise ApiError(
                        "A product in your cart is no longer available. Please refresh your cart.", 409
                    )
                raise ApiError(
                    f"Sorry! Only {existing.get('stock', 0)} units of {existing['name']} are available.", 409
                )

            reserved.append({"productId": oid, "quantity": qty})
            order_items.append({
                "productId": oid,
                "name": product["name"],
                "image": product.get("image", ""),
                "category": product.get("category", ""),
                "price": product["price"],
                "quantity": qty,
                "size": chosen.get("size", ""),
                "color": chosen.get("color", ""),
                "lineTotal": product["price"] * qty,
            })

        subtotal = sum(item["lineTotal"] for item in order_items)

        coupon_info, discount = None, 0
        if data.get("couponCode"):
            coupon, discount = find_valid_coupon(data["couponCode"], subtotal)
            coupon_info = {"code": coupon["code"], "type": coupon["type"], "value": coupon["value"]}

        store = load_store()
        delivery = 0 if subtotal >= store["freeDeliveryAbove"] else store["deliveryFee"]

        order = {
            "user_id": user["_id"],
            "email": user["email"],
            "customer": {
                "name": str(customer["name"]).strip()[:80],
                "phone": str(customer["phone"]).strip()[:20],
                "city": str(customer["city"]).strip()[:60],
                "address": str(customer["address"]).strip()[:300],
                "email": user["email"],
            },
            "items": order_items,
            "subtotal": subtotal,
            "discount": discount,
            "deliveryFee": delivery,
            "coupon": coupon_info,
            "total": max(0, subtotal - discount) + delivery,
            "paymentMethod": method_label,
            "transactionId": transaction_id,
            "paymentStatus": "Unpaid" if method_label == COD else "Awaiting Verification",
            "status": "Pending",
            "history": [{"status": "Pending", "at": now()}],
            "created_at": now(),
            "updated_at": now(),
        }

        result = db.orders.insert_one(order)
        order["_id"] = result.inserted_id

    except Exception:
        # If anything goes wrong, restore the stock that was reduced
        restore_stock(reserved)
        raise

    notify(
        "New order",
        f"{order['customer']['name']} placed an order of Rs. {int(order['total']):,} ({order['paymentMethod']})",
        role="admin",
        data={"to": "/admin/orders"},
    )
    return ok(serialize(order), 201)


@bp.get("/orders/my")
@login_required
def my_orders(user):
    orders = get_db().orders.find({"user_id": user["_id"]}).sort("created_at", DESCENDING)
    return ok([serialize(o) for o in orders])


def load_order(order_id):
    order = get_db().orders.find_one({"_id": to_object_id(order_id, "order id")})
    if not order:
        raise ApiError("Order not found.", 404)
    return order


@bp.get("/orders/<order_id>")
@login_required
def get_order(user, order_id):
    order = load_order(order_id)

    if order["user_id"] != user["_id"] and user.get("role") != "admin":
        raise ApiError("Order not found.", 404)

    return ok(serialize(order))


def set_status(order, new_status):
    """Change status. When cancelled, the stock is restored only once."""
    db = get_db()
    old_status = order["status"]

    if old_status == new_status:
        return order

    if old_status == "Cancelled":
        raise ApiError("A cancelled order cannot be changed.", 409)

    # Update only if the status is still the old one (protects against double clicks)
    updated = db.orders.find_one_and_update(
        {"_id": order["_id"], "status": old_status},
        {
            "$set": {"status": new_status, "updated_at": now()},
            "$push": {"history": {"status": new_status, "at": now()}},
        },
        return_document=True,
    )

    if not updated:
        raise ApiError("Order was updated by someone else. Please refresh.", 409)

    if new_status == "Cancelled":
        restore_stock(order["items"])

    # Cash on Delivery is paid when the order is delivered
    if new_status == "Delivered" and updated.get("paymentMethod") == COD:
        db.orders.update_one({"_id": updated["_id"]}, {"$set": {"paymentStatus": "Paid"}})
        updated["paymentStatus"] = "Paid"

    notify(
        f"Order {new_status}",
        f"Your order #{str(updated['_id'])[-6:].upper()} is now {new_status}.",
        user_id=updated["user_id"],
        data={"to": f"/orders/{updated['_id']}"},
    )

    return updated


@bp.post("/orders/<order_id>/cancel")
@login_required
def cancel_order(user, order_id):
    order = load_order(order_id)

    if order["user_id"] != user["_id"]:
        raise ApiError("Order not found.", 404)

    if order["status"] != "Pending":
        raise ApiError("Only pending orders can be cancelled.", 409)

    cancelled = set_status(order, "Cancelled")
    notify(
        "Order cancelled",
        f"{cancelled['customer']['name']} cancelled order #{str(cancelled['_id'])[-6:].upper()}.",
        role="admin",
        data={"to": "/admin/orders"},
    )
    return ok(serialize(cancelled))


PAYMENT_STATUSES = ["Unpaid", "Awaiting Verification", "Paid", "Rejected"]


@bp.put("/admin/orders/<order_id>/payment")
@admin_required
def update_payment_status(admin, order_id):
    status = get_json().get("paymentStatus")
    if status not in PAYMENT_STATUSES:
        raise ApiError(f"Payment status must be one of: {', '.join(PAYMENT_STATUSES)}", 400)

    order = load_order(order_id)
    updated = get_db().orders.find_one_and_update(
        {"_id": order["_id"]},
        {"$set": {"paymentStatus": status, "updated_at": now()}},
        return_document=True,
    )
    notify(
        "Payment update",
        f"Payment for order #{str(updated['_id'])[-6:].upper()}: {status}.",
        user_id=updated["user_id"],
        data={"to": f"/orders/{updated['_id']}"},
    )
    return ok(serialize(updated))


@bp.get("/admin/orders")
@admin_required
def all_orders(admin):
    query = {}
    status = request.args.get("status")
    if status and status != "All":
        query["status"] = status

    orders = get_db().orders.find(query).sort("created_at", DESCENDING)
    return ok([serialize(o) for o in orders])


@bp.put("/admin/orders/<order_id>/status")
@admin_required
def update_order_status(admin, order_id):
    data = get_json()
    new_status = data.get("status")

    if new_status not in ORDER_STATUSES:
        raise ApiError(f"Status must be one of: {', '.join(ORDER_STATUSES)}", 400)

    return ok(serialize(set_status(load_order(order_id), new_status)))


# ---------------- RETURNS AND COMPLAINTS ----------------

REQUEST_TYPES = ["Return", "Complaint"]
REQUEST_STATUSES = ["Open", "In Progress", "Resolved", "Rejected"]


@bp.post("/orders/<order_id>/requests")
@login_required
def create_request(user, order_id):
    order = load_order(order_id)

    if order["user_id"] != user["_id"]:
        raise ApiError("Order not found.", 404)

    data = get_json()
    kind = data.get("type")
    if kind not in REQUEST_TYPES:
        raise ApiError("Type must be Return or Complaint.", 400)

    message = str(data.get("message") or "").strip()
    if len(message) < 5:
        raise ApiError("Please describe the problem (at least 5 characters).", 400)

    if order["status"] == "Cancelled":
        raise ApiError("This order was cancelled.", 409)
    if kind == "Return" and order["status"] != "Delivered":
        raise ApiError("You can request a return only after the order is delivered.", 409)

    db = get_db()
    if db.order_requests.find_one({
        "order_id": order["_id"], "type": kind, "status": {"$in": ["Open", "In Progress"]},
    }):
        raise ApiError(f"You already have an open {kind.lower()} request for this order.", 409)

    request_doc = {
        "order_id": order["_id"],
        "user_id": user["_id"],
        "userName": user.get("name", ""),
        "email": user.get("email", ""),
        "type": kind,
        "message": message[:1000],
        "status": "Open",
        "reply": "",
        "created_at": now(),
        "updated_at": now(),
    }
    result = db.order_requests.insert_one(request_doc)
    request_doc["_id"] = result.inserted_id
    notify(
        f"New {kind.lower()} request",
        f"{user.get('name', 'A customer')}: {message[:80]}",
        role="admin",
        data={"to": "/admin/requests"},
    )
    return ok(serialize(request_doc), 201)


@bp.get("/orders/<order_id>/requests")
@login_required
def order_requests(user, order_id):
    order = load_order(order_id)

    if order["user_id"] != user["_id"] and user.get("role") != "admin":
        raise ApiError("Order not found.", 404)

    rows = get_db().order_requests.find({"order_id": order["_id"]}).sort("created_at", DESCENDING)
    return ok([serialize(r) for r in rows])


@bp.get("/requests/my")
@login_required
def my_requests(user):
    rows = get_db().order_requests.find({"user_id": user["_id"]}).sort("created_at", DESCENDING)
    return ok([serialize(r) for r in rows])


@bp.get("/admin/requests")
@admin_required
def all_requests(admin):
    query = {}
    status = request.args.get("status")
    if status and status != "All":
        query["status"] = status

    rows = get_db().order_requests.find(query).sort("created_at", DESCENDING)
    return ok([serialize(r) for r in rows])


@bp.put("/admin/requests/<request_id>")
@admin_required
def update_request(admin, request_id):
    data = get_json()
    updates = {}

    if "status" in data:
        if data["status"] not in REQUEST_STATUSES:
            raise ApiError(f"Status must be one of: {', '.join(REQUEST_STATUSES)}", 400)
        updates["status"] = data["status"]

    if "reply" in data:
        updates["reply"] = str(data["reply"] or "").strip()[:1000]

    if not updates:
        raise ApiError("Nothing to update.", 400)

    updates["updated_at"] = now()
    updated = get_db().order_requests.find_one_and_update(
        {"_id": to_object_id(request_id, "request id")},
        {"$set": updates},
        return_document=True,
    )
    if not updated:
        raise ApiError("Request not found.", 404)

    notify(
        f"Your {updated['type'].lower()} request",
        updated.get("reply") or f"Status: {updated['status']}",
        user_id=updated["user_id"],
        data={"to": f"/orders/{updated['order_id']}"},
    )
    return ok(serialize(updated))
