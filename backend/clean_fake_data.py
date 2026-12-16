"""
Remove the fake ratings and badges from the old seed data.

How to run (inside the backend folder, with the venv on):
    python clean_fake_data.py

- Products with no real reviews get their rating reset to 0.
- Badges such as "BEST SELLER", "POPULAR", "TRENDING" are removed
  (NEW, SALE, PREMIUM are kept).
"""

from app import create_app
from extensions import get_db

app = create_app()

with app.app_context():
    db = get_db()
    r1 = db.products.update_many(
        {"$or": [{"reviewCount": 0}, {"reviewCount": {"$exists": False}}]},
        {"$set": {"rating": 0, "reviewCount": 0}},
    )
    r2 = db.products.update_many(
        {"badge": {"$in": ["BEST SELLER", "POPULAR", "TRENDING"]}},
        {"$set": {"badge": ""}},
    )
    print(f"Ratings saaf: {r1.modified_count} products")
    print(f"Badges saaf:  {r2.modified_count} products")
