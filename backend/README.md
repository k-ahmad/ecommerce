# NovaStore Backend (Flask + MongoDB)

This is the "brain" of both your website and your mobile app. All data (products, users, orders) is saved in the MongoDB database, not in the browser.

## What each file does

| File | Purpose |
|---|---|
| `app.py` | Starts the server |
| `config.py` | Settings (read from the `.env` file) |
| `extensions.py` | MongoDB connection |
| `utils.py` | Helper functions, login/admin checks |
| `mailer.py` | Password reset email |
| `routes/auth.py` | Register, login, profile, forgot password |
| `routes/products.py` | Products and categories |
| `routes/orders.py` | Orders and coupons |
| `routes/store.py` | Reviews, wishlist, contact, admin stats/customers |
| `seed.py` | Adds the starting data to the database |
| `tests/test_api.py` | Automated tests |

## How to run it (Windows)

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Now open the `.env` file and fill in:
- `MONGO_URI`: `mongodb://localhost:27017` if MongoDB is on your computer, otherwise your MongoDB Atlas link
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your admin login
- `SECRET_KEY` and `JWT_SECRET_KEY`: long random strings

Then:

```bash
python seed.py      # once: creates products, categories, coupons and the admin
python app.py       # the server starts at http://localhost:5000
```

To check it, open http://localhost:5000/api/health in your browser.

To run the tests: `pytest -q`

## How login works

On login/register the server returns a **token**. The frontend sends this header with every request:

```
Authorization: Bearer <token>
```

## Saari APIs

**Auth**
- `POST /api/auth/register`: `{name, email, password, phone}`
- `POST /api/auth/login`: `{email, password}`
- `GET /api/auth/me`, `PUT /api/auth/me` 🔒
- `PUT /api/auth/change-password` 🔒: `{currentPassword, newPassword}`
- `POST /api/auth/forgot-password`: `{email}` (the code is sent by email)
- `POST /api/auth/reset-password`: `{email, code, newPassword}`

**Products & Categories**
- `GET /api/products?search=&category=&minPrice=&maxPrice=&sort=&page=&limit=`
  - sort: `newest`, `price-low`, `price-high`, `rating`, `name`
- `GET /api/products/:id`
- `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` 👑
- `GET /api/categories`
- `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` 👑

**Orders & Coupons**
- `POST /api/orders` 🔒: `{customer: {name, phone, city, address}, items: [{productId, quantity}], couponCode}`
- `GET /api/orders/my` 🔒, `GET /api/orders/:id` 🔒
- `POST /api/orders/:id/cancel` 🔒 (Pending orders only)
- `POST /api/coupons/validate`: `{code, subtotal}`
- `GET/POST /api/coupons`, `PUT/DELETE /api/coupons/:id` 👑
- `GET /api/admin/orders?status=` 👑
- `PUT /api/admin/orders/:id/status` 👑: `{status}` (Pending, Shipped, Delivered, Cancelled)

**Reviews, Wishlist, Contact**
- `GET /api/products/:id/reviews`, `POST /api/products/:id/reviews` 🔒 `{rating, comment}`
- `DELETE /api/reviews/:id` 🔒
- `GET /api/wishlist` 🔒, `POST /api/wishlist/:productId` 🔒 (add/remove toggle)
- `POST /api/contact`: `{name, email, subject, message}`

**Admin**
- `GET /api/admin/stats` 👑
- `GET /api/admin/users` 👑, `PUT /api/admin/users/:id/block` 👑
- `GET /api/admin/messages` 👑

🔒 = login required   👑 = admin only

## Security features of this backend

- Passwords are hashed with **bcrypt**; the real password is never stored
- The admin password is not in the code, it is in `.env`
- Order prices are calculated by the server from the database; the price sent by the frontend is ignored
- Stock check and stock reduction happen together, so two people cannot buy the last piece at the same time
- When an order is cancelled the stock is restored, and only once
- A blocked user cannot login
