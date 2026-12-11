from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ProductItem(BaseModel):
    id: str
    title: str
    description: str = ""
    category: str = ""
    brand: str = ""
    price: float
    original_price: Optional[float] = None
    rating: float = 4.5
    review_count: int = 0
    stock: int = 0
    tags: List[str] = Field(default_factory=list)
    specs: Dict[str, Any] = Field(default_factory=dict)
    sales_count: int = 0


class SearchRequest(BaseModel):
    query: str
    products: List[ProductItem]
    limit: int = 12


class SearchResultItem(BaseModel):
    product_id: str
    score: float
    match_reason: str


class SearchResponse(BaseModel):
    results: List[SearchResultItem]
    extracted_filters: Dict[str, Any]
    interpreted_query: str


class RecommendRequest(BaseModel):
    products: List[ProductItem]
    anchor_product_id: Optional[str] = None
    cart_product_ids: List[str] = Field(default_factory=list)
    viewed_product_ids: List[str] = Field(default_factory=list)
    user_preferences: List[str] = Field(default_factory=list)
    limit: int = 6


class RecommendItem(BaseModel):
    product_id: str
    score: float
    reason: str


class RecommendResponse(BaseModel):
    recommendations: List[RecommendItem]
    strategy: str


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    products: List[ProductItem]
    cart_product_ids: List[str] = Field(default_factory=list)
    history: List[ChatMessage] = Field(default_factory=list)


class ChatResponse(BaseModel):
    reply: str
    recommended_product_ids: List[str]
    suggested_prompts: List[str]
    intent: str


class ReviewItem(BaseModel):
    rating: int
    comment: str


class SentimentRequest(BaseModel):
    product_title: str
    reviews: List[ReviewItem]


class SentimentResponse(BaseModel):
    sentiment_label: str
    sentiment_score: float
    summary: str
    highlights: List[str]
    concerns: List[str]


class PricingInsightRequest(BaseModel):
    products: List[ProductItem]


class PricingInsightItem(BaseModel):
    product_id: str
    title: str
    current_price: float
    suggested_price: float
    action: str
    confidence: float
    rationale: str


class PricingInsightResponse(BaseModel):
    insights: List[PricingInsightItem]
