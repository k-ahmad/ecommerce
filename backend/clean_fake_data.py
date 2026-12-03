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