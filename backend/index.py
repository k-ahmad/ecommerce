"""
Entry file for Vercel.
Vercel looks for an object named "app" in this file and runs it.
On your own computer you can still run:  python app.py
"""

from flask import jsonify

from app import create_app

app = create_app()


@app.get("/")
def home():
    return jsonify({
        "success": True,
        "message": "NovaStore API is running. Try /api/health or /api/products",
    })