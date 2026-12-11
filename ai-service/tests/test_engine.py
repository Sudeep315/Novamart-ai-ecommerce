from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

SAMPLE_PRODUCTS = [
    {
        "id": "p1",
        "title": "AeroPulse ANC Wireless Headphones",
        "description": "Active noise cancelling Bluetooth over-ear headphones with 40h battery for travel",
        "category": "Audio",
        "brand": "SoundCraft",
        "price": 4499,
        "original_price": 6999,
        "rating": 4.8,
        "review_count": 42,
        "stock": 25,
        "tags": ["wireless", "anc", "travel", "bluetooth"],
        "specs": {"battery": "40h"},
        "sales_count": 120,
    },
    {
        "id": "p2",
        "title": "Lumina 4K Mechanical Keyboard",
        "description": "Compact wireless mechanical keyboard with hot-swap tactile switches for desk setup",
        "category": "Workspace",
        "brand": "KeyForge",
        "price": 5999,
        "original_price": 7499,
        "rating": 4.7,
        "review_count": 18,
        "stock": 4,
        "tags": ["mechanical", "wireless", "desk", "ergonomic"],
        "specs": {"layout": "75%"},
        "sales_count": 85,
    },
    {
        "id": "p3",
        "title": "StridePro Smart Fitness Watch",
        "description": "AMOLED GPS smartwatch with heart rate and sleep tracking for runners",
        "category": "Wearables",
        "brand": "PulseGear",
        "price": 3299,
        "original_price": 4999,
        "rating": 4.6,
        "review_count": 30,
        "stock": 65,
        "tags": ["fitness", "running", "smartwatch", "gps"],
        "specs": {"waterproof": "5ATM"},
        "sales_count": 15,
    },
]


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_semantic_search_extracts_price_filter():
    res = client.post(
        "/ai/search",
        json={"query": "wireless headphones for travel under 5000", "products": SAMPLE_PRODUCTS},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["extracted_filters"]["max_price"] == 5000.0
    assert data["results"][0]["product_id"] == "p1"


def test_recommend_excludes_cart_items():
    res = client.post(
        "/ai/recommend",
        json={"products": SAMPLE_PRODUCTS, "cart_product_ids": ["p1"], "limit": 2},
    )
    assert res.status_code == 200
    rec_ids = [r["product_id"] for r in res.json()["recommendations"]]
    assert "p1" not in rec_ids
    assert len(rec_ids) == 2


def test_chat_and_pricing_insights():
    chat_res = client.post(
        "/ai/chat",
        json={"message": "Show wireless audio under 5000", "products": SAMPLE_PRODUCTS},
    )
    assert chat_res.status_code == 200
    assert "p1" in chat_res.json()["recommended_product_ids"]

    pricing_res = client.post("/ai/pricing-insights", json={"products": SAMPLE_PRODUCTS})
    assert pricing_res.status_code == 200
    insights = pricing_res.json()["insights"]
    assert len(insights) >= 2
