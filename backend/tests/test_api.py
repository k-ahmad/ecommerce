"""Backend tests. To run (inside the backend folder):  pytest -q"""

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app  # noqa: E402
from config import TestConfig  # noqa: E402
from extensions import get_db  # noqa: E402
from seed import seed  # noqa: E402

ADMIN = ("admin@test.com", "AdminPass123")


@pytest.fixture
def client():
    app = create_app(TestConfig)
    with app.app_context():
        db = get_db()
        for name in db.list_collection_names():
            db[name].delete_many({})
        seed(db, *ADMIN)
    yield app.test_client()


def login(client, email, password):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.json
    return {"Authorization": f"Bearer {r.json['data']['token']}"}


def register(client, email="ali@test.com", password="Password123"):
    r = client.post("/api/auth/register", json={"name": "Ali", "email": email, "password": password, "phone": "0300"})
    assert r.status_code == 201, r.json
    return {"Authorization": f"Bearer {r.json['data']['token']}"}


def first_product(client, **params):
    r = client.get("/api/products", query_string={"limit": 100, **params})
    return r.json["data"][0]


CUSTOMER = {"name": "Ali", "phone": "03001234567", "city": "Lahore", "address": "Street 1"}


def test_health_and_seed(client):
    assert client.get("/api/health").status_code == 200
    r = client.get("/api/products", query_string={"limit": 100})
    assert r.json["pagination"]["total"] == 39
    cats = client.get("/api/categories").json["data"]
    assert {c["name"] for c in cats} == {"Electronics", "Fashion", "Accessories", "Lifestyle"}
    assert sum(c["productCount"] for c in cats) == 39


def test_register_login_and_password_rules(client):
    register(client)
    r = client.post("/api/auth/register", json={"name": "A", "email": "ali@test.com", "password": "Password123"})
    assert r.status_code == 409
    r = client.post("/api/auth/register", json={"name": "A", "email": "b@test.com", "password": "short"})
    assert r.status_code == 400
    r = client.post("/api/auth/login", json={"email": "ali@test.com", "password": "wrong"})
    assert r.status_code == 401
    h = login(client, "ali@test.com", "Password123")
    me = client.get("/api/auth/me", headers=h).json["data"]
    assert me["email"] == "ali@test.com" and "password_hash" not in me


def test_customer_cannot_use_admin_routes(client):
    h = register(client)
    assert client.get("/api/admin/stats", headers=h).status_code == 403
    assert client.post("/api/products", json={"name": "x"}, headers=h).status_code == 403
    assert client.get("/api/admin/stats").status_code == 401


def test_search_filter_sort(client):
    r = client.get("/api/products", query_string={"category": "Electronics", "limit": 100})
    assert r.json["pagination"]["total"] == 10
    r = client.get("/api/products", query_string={"sort": "price-low", "limit": 100})
    prices = [p["price"] for p in r.json["data"]]
    assert prices == sorted(prices)
    r = client.get("/api/products", query_string={"search": "headphones"})
    assert any("Headphones" in p["name"] for p in r.json["data"])
    r = client.get("/api/products", query_string={"search": ".*("})  # regex injection safe
    assert r.status_code == 200


def test_on_sale_filter_only_returns_discounted_products(client):
    r = client.get("/api/products", query_string={"onSale": "true", "limit": 500})
    assert r.status_code == 200
    items = r.json["data"]
    assert items, "seed data should contain discounted products"
    assert all(p.get("oldPrice") and p["oldPrice"] > p["price"] for p in items)
    total = client.get("/api/products", query_string={"limit": 500}).json["pagination"]["total"]
    assert r.json["pagination"]["total"] <= total


def test_admin_product_crud(client):
    h = login(client, *ADMIN)
    r = client.post("/api/products", headers=h, json={
        "name": "Test Lamp", "category": "Lifestyle", "price": 1500, "stock": 3,
        "image": "https://example.com/a.jpg",
    })
    assert r.status_code == 201
    pid = r.json["data"]["id"]
    r = client.post("/api/products", headers=h, json={"name": "X", "category": "Nope", "price": 1, "stock": 1})
    assert r.status_code == 400
    r = client.put(f"/api/products/{pid}", headers=h, json={"price": 1800})
    assert r.json["data"]["price"] == 1800
    assert client.delete(f"/api/products/{pid}", headers=h).status_code == 200
    assert client.get(f"/api/products/{pid}").status_code == 404
    assert client.get("/api/products/not-an-id").status_code == 400


def test_gallery_sizes_colors_and_order_options(client):
    admin = login(client, *ADMIN)
    r = client.post("/api/products", headers=admin, json={
        "name": "Test Shirt", "category": "Lifestyle", "price": 1500, "stock": 5,
        "images": ["https://example.com/1.jpg", "https://example.com/2.jpg"],
        "sizes": "S, M, L", "colors": ["Black", "Blue"],
    })
    assert r.status_code == 201, r.json
    shirt = r.json["data"]
    assert shirt["images"] == ["https://example.com/1.jpg", "https://example.com/2.jpg"]
    assert shirt["sizes"] == ["S", "M", "L"]
    bad = client.post("/api/products", headers=admin, json={
        "name": "Bad", "category": "Lifestyle", "price": 10, "stock": 1, "images": ["not-a-url"],
    })
    assert bad.status_code == 400

    h = register(client)
    base = {"customer": CUSTOMER}
    # A size and colour are required when the product has them
    r = client.post("/api/orders", headers=h, json={**base, "items": [{"productId": shirt["id"], "quantity": 1}]})
    assert r.status_code == 400 and "size" in r.json["error"]
    r = client.post("/api/orders", headers=h, json={**base, "items": [
        {"productId": shirt["id"], "quantity": 1, "size": "XXL", "color": "Black"}]})
    assert r.status_code == 400
    # Nothing was reserved by the failed orders
    assert client.get(f"/api/products/{shirt['id']}").json["data"]["stock"] == 5
    r = client.post("/api/orders", headers=h, json={**base, "items": [
        {"productId": shirt["id"], "quantity": 2, "size": "M", "color": "Blue"}]})
    assert r.status_code == 201, r.json
    item = r.json["data"]["items"][0]
    assert (item["size"], item["color"]) == ("M", "Blue")
    assert client.get(f"/api/products/{shirt['id']}").json["data"]["stock"] == 3


def test_order_history_and_return_requests(client):
    admin = login(client, *ADMIN)
    h = register(client)
    p = first_product(client, category="Electronics")
    order = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]}).json["data"]
    oid = order["id"]
    assert [x["status"] for x in order["history"]] == ["Pending"]

    # Complaint is allowed any time, return only after delivery
    r = client.post(f"/api/orders/{oid}/requests", headers=h, json={"type": "Return", "message": "Wrong item"})
    assert r.status_code == 409
    r = client.post(f"/api/orders/{oid}/requests", headers=h, json={"type": "Complaint", "message": "Late delivery"})
    assert r.status_code == 201
    r = client.post(f"/api/orders/{oid}/requests", headers=h, json={"type": "Complaint", "message": "Again please"})
    assert r.status_code == 409  # one open complaint at a time
    r = client.post(f"/api/orders/{oid}/requests", headers=h, json={"type": "Complaint", "message": "x"})
    assert r.status_code == 400

    for status in ("Shipped", "Delivered"):
        client.put(f"/api/admin/orders/{oid}/status", headers=admin, json={"status": status})
    order = client.get(f"/api/orders/{oid}", headers=h).json["data"]
    assert [x["status"] for x in order["history"]] == ["Pending", "Shipped", "Delivered"]

    r = client.post(f"/api/orders/{oid}/requests", headers=h, json={"type": "Return", "message": "Wrong item"})
    assert r.status_code == 201

    # Other customers cannot create or read requests for this order
    other = register(client, email="sara@test.com")
    assert client.post(f"/api/orders/{oid}/requests", headers=other, json={"type": "Complaint", "message": "hello"}).status_code == 404
    assert client.get(f"/api/orders/{oid}/requests", headers=other).status_code == 404
    assert client.get("/api/admin/requests", headers=h).status_code == 403

    rows = client.get("/api/admin/requests", headers=admin).json["data"]
    assert len(rows) == 2
    ret = next(x for x in rows if x["type"] == "Return")
    r = client.put(f"/api/admin/requests/{ret['id']}", headers=admin, json={"status": "Resolved", "reply": "Pickup tomorrow"})
    assert r.json["data"]["status"] == "Resolved"
    mine = client.get(f"/api/orders/{oid}/requests", headers=h).json["data"]
    assert any(x["reply"] == "Pickup tomorrow" for x in mine)
    stats = client.get("/api/admin/stats", headers=admin).json["data"]
    assert stats["openRequests"] == 1
    assert stats["topProducts"][0]["name"] == p["name"] and stats["topProducts"][0]["quantity"] == 1
    assert all(item["stock"] <= 5 for item in stats["lowStockList"])


def test_manual_payment_methods(client):
    admin = login(client, *ADMIN)
    h = register(client)
    p = first_product(client, category="Electronics")
    order_body = {"customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]}

    # Nothing is available until the admin fills in an account
    assert client.get("/api/settings/payment").json["data"]["methods"] == []
    r = client.post("/api/orders", headers=h, json={**order_body, "paymentMethod": "Easypaisa", "transactionId": "T12345"})
    assert r.status_code == 400

    r = client.put("/api/admin/settings/payment", headers=admin, json={"methods": [
        {"key": "easypaisa", "accountTitle": "NovaStore", "accountNumber": "03001234567", "enabled": True},
        {"key": "jazzcash", "accountTitle": "NovaStore", "accountNumber": "", "enabled": True},
    ]})
    assert r.status_code == 200
    shown = client.get("/api/settings/payment").json["data"]["methods"]
    assert [m["label"] for m in shown] == ["Easypaisa"]  # JazzCash has no number yet
    assert client.put("/api/admin/settings/payment", headers=h, json={"methods": []}).status_code == 403

    # A transfer needs a transaction ID and starts as "Awaiting Verification"
    r = client.post("/api/orders", headers=h, json={**order_body, "paymentMethod": "Easypaisa"})
    assert r.status_code == 400
    r = client.post("/api/orders", headers=h, json={**order_body, "paymentMethod": "Easypaisa", "transactionId": "T12345"})
    assert r.status_code == 201, r.json
    order = r.json["data"]
    assert (order["paymentStatus"], order["transactionId"]) == ("Awaiting Verification", "T12345")
    r = client.put(f"/api/admin/orders/{order['id']}/payment", headers=admin, json={"paymentStatus": "Paid"})
    assert r.json["data"]["paymentStatus"] == "Paid"
    assert client.put(f"/api/admin/orders/{order['id']}/payment", headers=admin, json={"paymentStatus": "x"}).status_code == 400

    # Cash on Delivery is marked paid when delivered
    cod = client.post("/api/orders", headers=h, json=order_body).json["data"]
    assert (cod["paymentMethod"], cod["paymentStatus"]) == ("Cash on Delivery", "Unpaid")
    done = client.put(f"/api/admin/orders/{cod['id']}/status", headers=admin, json={"status": "Delivered"}).json["data"]
    assert done["paymentStatus"] == "Paid"


def test_push_notifications(client, monkeypatch):
    import push
    sent = []
    monkeypatch.setattr(push, "post_messages", lambda messages: sent.extend(messages))

    admin = login(client, *ADMIN)
    h = register(client)
    p = first_product(client, category="Electronics")

    assert client.post("/api/push/register", headers=h, json={"token": "bad"}).status_code == 400
    assert client.post("/api/push/register", headers=admin, json={"token": "ExponentPushToken[admin1]"}).status_code == 200
    assert client.post("/api/push/register", headers=h, json={"token": "ExponentPushToken[cust1]"}).status_code == 200
    # Registering the same token again must not create a duplicate
    client.post("/api/push/register", headers=h, json={"token": "ExponentPushToken[cust1]"})

    order = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]}).json["data"]
    assert [m["to"] for m in sent] == ["ExponentPushToken[admin1]"]  # only the admin hears about a new order
    assert sent[0]["title"] == "New order"

    sent.clear()
    client.put(f"/api/admin/orders/{order['id']}/status", headers=admin, json={"status": "Shipped"})
    assert [m["to"] for m in sent] == ["ExponentPushToken[cust1]"]
    assert "Shipped" in sent[0]["title"]

    sent.clear()
    client.post("/api/contact", json={"name": "Ali", "email": "a@b.com", "message": "Hello there"})
    assert [m["to"] for m in sent] == ["ExponentPushToken[admin1]"]

    # A failing push service must never break the request
    def boom(messages):
        raise OSError("network down")
    monkeypatch.setattr(push, "post_messages", boom)
    r = client.put(f"/api/admin/orders/{order['id']}/status", headers=admin, json={"status": "Delivered"})
    assert r.status_code == 200

    client.delete("/api/push/register", headers=h, json={"token": "ExponentPushToken[cust1]"})
    sent.clear()
    monkeypatch.setattr(push, "post_messages", lambda messages: sent.extend(messages))
    client.post("/api/orders", headers=h, json={"customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]})
    assert [m["to"] for m in sent] == ["ExponentPushToken[admin1]"]


def test_upload_config_is_admin_only(client):
    admin = login(client, *ADMIN)
    h = register(client)
    assert client.get("/api/admin/upload-config", headers=h).status_code == 403
    cfg = client.get("/api/admin/upload-config", headers=admin).json["data"]
    assert cfg["enabled"] is False  # nothing configured in tests

    client.application.config["CLOUDINARY_CLOUD_NAME"] = "demo"
    client.application.config["CLOUDINARY_UPLOAD_PRESET"] = "novastore"
    cfg = client.get("/api/admin/upload-config", headers=admin).json["data"]
    assert cfg == {"enabled": True, "cloudName": "demo", "uploadPreset": "novastore"}


def test_notification_inbox(client, monkeypatch):
    import push
    monkeypatch.setattr(push, "post_messages", lambda messages: None)
    admin = login(client, *ADMIN)
    h = register(client)
    p = first_product(client, category="Electronics")

    order = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]}).json["data"]
    # Admin sees the new order, the customer sees nothing yet
    box = client.get("/api/notifications", headers=admin).json["data"]
    assert box["unread"] == 1 and box["items"][0]["title"] == "New order" and box["items"][0]["read"] is False
    assert client.get("/api/notifications", headers=h).json["data"]["items"] == []

    client.put(f"/api/admin/orders/{order['id']}/status", headers=admin, json={"status": "Shipped"})
    client.put(f"/api/admin/orders/{order['id']}/payment", headers=admin, json={"paymentStatus": "Paid"})
    mine = client.get("/api/notifications", headers=h).json["data"]
    assert mine["unread"] == 2
    assert {x["title"] for x in mine["items"]} == {"Order Shipped", "Payment update"}

    client.post("/api/notifications/read", headers=h)
    assert client.get("/api/notifications", headers=h).json["data"]["unread"] == 0
    assert client.get("/api/notifications", headers=admin).json["data"]["unread"] == 1  # admin's own state

    # A customer cancelling tells the admin
    second = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]}).json["data"]
    assert client.post(f"/api/orders/{second['id']}/cancel", headers=h).status_code == 200
    titles = [x["title"] for x in client.get("/api/notifications", headers=admin).json["data"]["items"]]
    assert "Order cancelled" in titles
    assert client.get("/api/notifications").status_code == 401


def test_store_settings_change_delivery_fee(client):
    admin = login(client, *ADMIN)
    h = register(client)
    p = first_product(client, category="Electronics")
    body = {"customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}]}

    default = client.get("/api/settings/store").json["data"]
    assert default["deliveryFee"] == 250 and default["freeDeliveryAbove"] == 5000

    assert client.put("/api/admin/settings/store", headers=h, json={"deliveryFee": 1}).status_code == 403
    assert client.put("/api/admin/settings/store", headers=admin, json={"deliveryFee": "abc"}).status_code == 400
    assert client.put("/api/admin/settings/store", headers=admin, json={"whatsapp": "123"}).status_code == 400

    r = client.put("/api/admin/settings/store", headers=admin, json={
        "deliveryFee": 400, "freeDeliveryAbove": 10**6, "whatsapp": "+92 300 1234567", "phone": "+923001234567"})
    assert r.status_code == 200
    saved = client.get("/api/settings/store").json["data"]
    assert (saved["deliveryFee"], saved["whatsapp"]) == (400, "923001234567")

    order = client.post("/api/orders", headers=h, json=body).json["data"]
    assert order["deliveryFee"] == 400  # the server uses the new fee


def test_order_uses_server_price_and_reduces_stock(client):
    h = register(client)
    p = first_product(client, category="Electronics")
    r = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER,
        "items": [{"productId": p["id"], "quantity": 2, "price": 1}],  # fake price ignored
    })
    assert r.status_code == 201, r.json
    order = r.json["data"]
    assert order["subtotal"] == p["price"] * 2
    assert order["status"] == "Pending"
    assert client.get(f"/api/products/{p['id']}").json["data"]["stock"] == p["stock"] - 2
    assert len(client.get("/api/orders/my", headers=h).json["data"]) == 1


def test_order_rejects_too_much_stock_and_rolls_back(client):
    h = register(client)
    products = client.get("/api/products", query_string={"limit": 2}).json["data"]
    a, b = products
    r = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER,
        "items": [{"productId": a["id"], "quantity": 1}, {"productId": b["id"], "quantity": b["stock"] + 1}],
    })
    assert r.status_code == 409
    assert client.get(f"/api/products/{a['id']}").json["data"]["stock"] == a["stock"]


def test_coupon_and_delivery(client):
    h = register(client)
    p = first_product(client, category="Electronics", sort="price-high")
    r = client.post("/api/coupons/validate", json={"code": "nova10", "subtotal": p["price"]})
    assert r.json["data"]["discount"] == round(p["price"] * 0.1)
    assert client.post("/api/coupons/validate", json={"code": "SAVE500", "subtotal": 100}).status_code == 400
    r = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "couponCode": "NOVA10",
        "items": [{"productId": p["id"], "quantity": 1}],
    })
    o = r.json["data"]
    assert o["discount"] == round(p["price"] * 0.1)
    assert o["deliveryFee"] == 0  # above free-delivery limit
    assert o["total"] == p["price"] - o["discount"]


def test_active_coupons_are_public_and_hide_inactive_or_expired(client):
    # No login needed
    r = client.get("/api/coupons/active")
    assert r.status_code == 200
    codes = {c["code"] for c in r.json["data"]}
    assert {"NOVA10", "SAVE500"} <= codes
    # Only safe fields are exposed
    assert set(r.json["data"][0]) == {"code", "type", "value", "minOrder", "expiry"}

    h = login(client, *ADMIN)
    coupons = client.get("/api/coupons", headers=h).json["data"]
    nova = next(c for c in coupons if c["code"] == "NOVA10")
    save = next(c for c in coupons if c["code"] == "SAVE500")
    client.put(f"/api/coupons/{nova['id']}", headers=h, json={"active": False})
    client.put(f"/api/coupons/{save['id']}", headers=h, json={"expiry": "2000-01-01"})
    assert client.get("/api/coupons/active").json["data"] == []


def test_cancel_restores_stock_once(client):
    h = register(client)
    admin = login(client, *ADMIN)
    p = first_product(client)
    oid = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}],
    }).json["data"]["id"]
    assert client.post(f"/api/orders/{oid}/cancel", headers=h).status_code == 200
    assert client.post(f"/api/orders/{oid}/cancel", headers=h).status_code == 409
    r = client.put(f"/api/admin/orders/{oid}/status", headers=admin, json={"status": "Shipped"})
    assert r.status_code == 409
    assert client.get(f"/api/products/{p['id']}").json["data"]["stock"] == p["stock"]


def test_other_user_cannot_see_order(client):
    h1 = register(client, "one@test.com")
    h2 = register(client, "two@test.com")
    p = first_product(client)
    oid = client.post("/api/orders", headers=h1, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}],
    }).json["data"]["id"]
    assert client.get(f"/api/orders/{oid}", headers=h2).status_code == 404
    assert client.post(f"/api/orders/{oid}/cancel", headers=h2).status_code == 404


def test_admin_status_stats_and_block(client):
    h = register(client)
    admin = login(client, *ADMIN)
    p = first_product(client)
    oid = client.post("/api/orders", headers=h, json={
        "customer": CUSTOMER, "items": [{"productId": p["id"], "quantity": 1}],
    }).json["data"]["id"]
    client.put(f"/api/admin/orders/{oid}/status", headers=admin, json={"status": "Delivered"})
    s = client.get("/api/admin/stats", headers=admin).json["data"]
    assert s["totalOrders"] == 1 and s["deliveredOrders"] == 1 and s["totalUsers"] == 1
    uid = client.get("/api/admin/users", headers=admin).json["data"][0]["id"]
    client.put(f"/api/admin/users/{uid}/block", headers=admin)
    assert client.get("/api/auth/me", headers=h).status_code == 403
    r = client.post("/api/auth/login", json={"email": "ali@test.com", "password": "Password123"})
    assert r.status_code == 403


def test_reviews_update_rating(client):
    h = register(client)
    p = first_product(client)
    r = client.post(f"/api/products/{p['id']}/reviews", headers=h, json={"rating": 4, "comment": "Good"})
    assert r.status_code == 201
    assert client.post(f"/api/products/{p['id']}/reviews", headers=h, json={"rating": 5}).status_code == 409
    prod = client.get(f"/api/products/{p['id']}").json["data"]
    assert prod["rating"] == 4 and prod["reviewCount"] == 1


def test_wishlist_toggle(client):
    h = register(client)
    p = first_product(client)
    assert client.post(f"/api/wishlist/{p['id']}", headers=h).json["data"]["inWishlist"] is True
    assert len(client.get("/api/wishlist", headers=h).json["data"]) == 1
    assert client.post(f"/api/wishlist/{p['id']}", headers=h).json["data"]["inWishlist"] is False


def test_forgot_and_reset_password(client, monkeypatch):
    register(client)
    sent = {}
    import routes.auth as auth_module
    monkeypatch.setattr(auth_module, "send_email", lambda to, s, body: sent.update(body=body))
    assert client.post("/api/auth/forgot-password", json={"email": "ali@test.com"}).status_code == 200
    code = sent["body"].split("code is: ")[1][:6]
    assert "code" not in client.post("/api/auth/forgot-password", json={"email": "ali@test.com"}).json.get("data", {})
    # a new code was sent, the old one is now invalid
    code = sent["body"].split("code is: ")[1][:6]
    bad = client.post("/api/auth/reset-password", json={"email": "ali@test.com", "code": "000000" if code != "000000" else "111111", "newPassword": "NewPass123"})
    assert bad.status_code == 400
    r = client.post("/api/auth/reset-password", json={"email": "ali@test.com", "code": code, "newPassword": "NewPass123"})
    assert r.status_code == 200
    login(client, "ali@test.com", "NewPass123")


def test_contact_message(client):
    r = client.post("/api/contact", json={"name": "Sara", "email": "sara@test.com", "message": "Hello"})
    assert r.status_code == 201
    admin = login(client, *ADMIN)
    assert len(client.get("/api/admin/messages", headers=admin).json["data"]) == 1
