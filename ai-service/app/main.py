from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .engine import CommerceAIEngine
from .models import (
    ChatRequest,
    ChatResponse,
    PricingInsightRequest,
    PricingInsightResponse,
    RecommendRequest,
    RecommendResponse,
    SearchRequest,
    SearchResponse,
    SentimentRequest,
    SentimentResponse,
)

app = FastAPI(
    title="NovaMart AI Engine",
    description="Python FastAPI + scikit-learn service for semantic search, recommendations, conversational concierge, review sentiment, and dynamic pricing.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = CommerceAIEngine()


@app.get("/health")
def health():
    return {"status": "ok", "service": "novamart-ai-engine", "engine": "tfidf-hybrid-ml"}


@app.post("/ai/search", response_model=SearchResponse)
def semantic_search(payload: SearchRequest):
    results, filters, interpreted = engine.semantic_search(
        query=payload.query,
        products=payload.products,
        limit=payload.limit,
    )
    return SearchResponse(
        results=results,
        extracted_filters=filters,
        interpreted_query=interpreted,
    )


@app.post("/ai/recommend", response_model=RecommendResponse)
def recommend_products(payload: RecommendRequest):
    recs, strategy = engine.recommend(
        products=payload.products,
        anchor_product_id=payload.anchor_product_id,
        cart_product_ids=payload.cart_product_ids,
        viewed_product_ids=payload.viewed_product_ids,
        user_preferences=payload.user_preferences,
        limit=payload.limit,
    )
    return RecommendResponse(recommendations=recs, strategy=strategy)


@app.post("/ai/chat", response_model=ChatResponse)
def chat_concierge(payload: ChatRequest):
    return engine.chat(
        message=payload.message,
        products=payload.products,
        cart_product_ids=payload.cart_product_ids,
    )


@app.post("/ai/review-sentiment", response_model=SentimentResponse)
def review_sentiment(payload: SentimentRequest):
    return engine.analyze_reviews(
        product_title=payload.product_title,
        reviews=payload.reviews,
    )


@app.post("/ai/pricing-insights", response_model=PricingInsightResponse)
def pricing_insights(payload: PricingInsightRequest):
    insights = engine.pricing_insights(payload.products)
    return PricingInsightResponse(insights=insights)
