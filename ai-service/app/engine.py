import math
import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

from .models import (
    ChatResponse,
    PricingInsightItem,
    ProductItem,
    RecommendItem,
    ReviewItem,
    SearchResultItem,
    SentimentResponse,
)

STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "he",
    "in", "is", "it", "its", "of", "on", "that", "the", "to", "was", "were",
    "will", "with", "your", "you", "this", "or", "all", "can", "my",
}


def _tokenize(text: str) -> List[str]:
    tokens = [t for t in re.findall(r"[a-z0-9]+", text.lower()) if t not in STOP_WORDS and len(t) > 1]
    bigrams = [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]
    return tokens + bigrams


class PureTfidfSpace:
    """Lightweight TF-IDF + L2-normalized cosine vector space (zero native DLL dependencies)."""

    def __init__(self, docs: List[str]):
        self.doc_tokens = [_tokenize(d) for d in docs]
        self.n_docs = len(docs)
        df: Counter = Counter()
        for toks in self.doc_tokens:
            df.update(set(toks))
        self.idf: Dict[str, float] = {
            term: math.log((1 + self.n_docs) / (1 + freq)) + 1.0
            for term, freq in df.items()
        }
        self.doc_vectors = [self._vectorize_tokens(toks) for toks in self.doc_tokens]

    def _vectorize_tokens(self, toks: List[str]) -> Dict[str, float]:
        tf = Counter(toks)
        vec: Dict[str, float] = {}
        norm_sq = 0.0
        for term, count in tf.items():
            if term in self.idf:
                w = (1.0 + math.log(count)) * self.idf[term]
                vec[term] = w
                norm_sq += w * w
        norm = math.sqrt(norm_sq) or 1.0
        return {k: v / norm for k, v in vec.items()}

    def vectorize_text(self, text: str) -> Dict[str, float]:
        return self._vectorize_tokens(_tokenize(text))

    @staticmethod
    def cosine(v1: Dict[str, float], v2: Dict[str, float]) -> float:
        if len(v1) > len(v2):
            v1, v2 = v2, v1
        return sum(val * v2.get(k, 0.0) for k, val in v1.items())


def _product_corpus_text(p: ProductItem) -> str:
    specs_text = " ".join(f"{k} {v}" for k, v in (p.specs or {}).items())
    tags_text = " ".join(p.tags or [])
    return (
        f"{p.title} {p.title} {p.brand} {p.category} {p.category} "
        f"{tags_text} {tags_text} {p.description} {specs_text}"
    ).lower()


def _extract_price_constraints(query: str) -> Tuple[Optional[float], Optional[float], str]:
    q = query.lower()
    min_price: Optional[float] = None
    max_price: Optional[float] = None

    between_match = re.search(
        r"(?:between|from)\s*(?:rs\.?|inr|₹|\$)?\s*(\d+(?:,\d+)*)\s*(?:and|to|-)\s*(?:rs\.?|inr|₹|\$)?\s*(\d+(?:,\d+)*)",
        q,
    )
    if between_match:
        min_price = float(between_match.group(1).replace(",", ""))
        max_price = float(between_match.group(2).replace(",", ""))
        q = q.replace(between_match.group(0), " ")
    else:
        under_match = re.search(
            r"(?:under|below|less than|max|budget|cheaper than|<=)\s*(?:rs\.?|inr|₹|\$)?\s*(\d+(?:,\d+)*)(k)?",
            q,
        )
        if under_match:
            val = float(under_match.group(1).replace(",", ""))
            if under_match.group(2) == "k":
                val *= 1000
            max_price = val
            q = q.replace(under_match.group(0), " ")

        over_match = re.search(
            r"(?:over|above|more than|min|at least|>=)\s*(?:rs\.?|inr|₹|\$)?\s*(\d+(?:,\d+)*)(k)?",
            q,
        )
        if over_match:
            val = float(over_match.group(1).replace(",", ""))
            if over_match.group(2) == "k":
                val *= 1000
            min_price = val
            q = q.replace(over_match.group(0), " ")

    cleaned = re.sub(r"\s+", " ", q).strip()
    return min_price, max_price, cleaned


class CommerceAIEngine:
    """Self-contained NLP + ML recommendation and merchandising engine."""

    POSITIVE_WORDS = {
        "amazing", "great", "excellent", "awesome", "love", "loved", "fast",
        "comfortable", "crisp", "premium", "worth", "reliable", "sleek", "best",
        "superb", "smooth", "perfect", "bright", "durable", "quiet", "clean",
    }
    NEGATIVE_WORDS = {
        "bad", "poor", "slow", "broken", "cheap", "noisy", "heavy", "disappointed",
        "late", "overpriced", "issue", "problem", "weak", "hot", "flimsy", "worst",
        "uncomfortable", "lag", "battery",
    }

    def _build_space(self, products: List[ProductItem]) -> PureTfidfSpace:
        return PureTfidfSpace([_product_corpus_text(p) for p in products])

    def semantic_search(
        self, query: str, products: List[ProductItem], limit: int = 12
    ) -> Tuple[List[SearchResultItem], Dict[str, Any], str]:
        if not products:
            return [], {}, query

        min_price, max_price, cleaned_query = _extract_price_constraints(query)
        extracted_filters: Dict[str, Any] = {}
        if min_price is not None:
            extracted_filters["min_price"] = min_price
        if max_price is not None:
            extracted_filters["max_price"] = max_price

        categories = {p.category.lower(): p.category for p in products if p.category}
        matched_category = None
        for cat_lower, cat_original in categories.items():
            if cat_lower in query.lower():
                matched_category = cat_original
                extracted_filters["category"] = cat_original
                break

        effective_query = cleaned_query if cleaned_query else query.lower()
        space = self._build_space(products)
        query_vec = space.vectorize_text(effective_query)

        query_tokens = set(re.findall(r"[a-z0-9]+", effective_query))
        results: List[SearchResultItem] = []

        for idx, product in enumerate(products):
            if min_price is not None and product.price < min_price:
                continue
            if max_price is not None and product.price > max_price:
                continue

            base_sim = space.cosine(query_vec, space.doc_vectors[idx])
            title_tokens = set(re.findall(r"[a-z0-9]+", product.title.lower()))
            tag_tokens = set(re.findall(r"[a-z0-9]+", " ".join(product.tags).lower()))
            overlap = query_tokens & (title_tokens | tag_tokens)

            boost = 0.0
            reasons: List[str] = []

            if overlap:
                boost += min(0.35, 0.12 * len(overlap))
                reasons.append(f"Matches {', '.join(sorted(overlap)[:3])}")
            if matched_category and product.category.lower() == matched_category.lower():
                boost += 0.15
                reasons.append(f"In {product.category}")
            if max_price is not None and product.price <= max_price:
                reasons.append(f"Within ₹{int(max_price):,} budget")
            if product.rating >= 4.6:
                boost += 0.05

            final_score = round(min(0.99, base_sim + boost), 4)
            if base_sim > 0.03 or boost > 0.1 or not cleaned_query:
                if not reasons:
                    reasons.append("Semantic catalog match")
                results.append(
                    SearchResultItem(
                        product_id=product.id,
                        score=final_score,
                        match_reason=" · ".join(reasons),
                    )
                )

        if not results:
            filtered = [
                p for p in products
                if (min_price is None or p.price >= min_price)
                and (max_price is None or p.price <= max_price)
            ]
            for p in sorted(filtered, key=lambda x: (x.rating, x.sales_count), reverse=True)[:limit]:
                results.append(
                    SearchResultItem(
                        product_id=p.id,
                        score=0.25,
                        match_reason="Top rated match for your filters",
                    )
                )

        results.sort(key=lambda r: r.score, reverse=True)
        return results[:limit], extracted_filters, effective_query

    def recommend(
        self,
        products: List[ProductItem],
        anchor_product_id: Optional[str] = None,
        cart_product_ids: Optional[List[str]] = None,
        viewed_product_ids: Optional[List[str]] = None,
        user_preferences: Optional[List[str]] = None,
        limit: int = 6,
    ) -> Tuple[List[RecommendItem], str]:
        if not products:
            return [], "empty"

        cart_set = set(cart_product_ids or [])
        viewed_set = set(viewed_product_ids or [])
        exclude_set = set(cart_set)
        if anchor_product_id:
            exclude_set.add(anchor_product_id)

        id_to_idx = {p.id: i for i, p in enumerate(products)}
        space = self._build_space(products)

        weighted_seeds: List[Tuple[Dict[str, float], float]] = []
        strategy = "popularity-hybrid"

        if anchor_product_id and anchor_product_id in id_to_idx:
            weighted_seeds.append((space.doc_vectors[id_to_idx[anchor_product_id]], 1.4))
            strategy = "item-to-item-content"

        for cid in cart_set:
            if cid in id_to_idx:
                weighted_seeds.append((space.doc_vectors[id_to_idx[cid]], 1.2))
                strategy = "cart-cross-sell-hybrid"

        for vid in viewed_set:
            if vid in id_to_idx:
                weighted_seeds.append((space.doc_vectors[id_to_idx[vid]], 0.8))
                if strategy == "popularity-hybrid":
                    strategy = "session-personalized"

        if user_preferences:
            weighted_seeds.append((space.vectorize_text(" ".join(user_preferences)), 0.9))

        profile_vec: Dict[str, float] = {}
        if weighted_seeds:
            for vec, weight in weighted_seeds:
                for k, v in vec.items():
                    profile_vec[k] = profile_vec.get(k, 0.0) + v * weight
            norm = math.sqrt(sum(v * v for v in profile_vec.values())) or 1.0
            profile_vec = {k: v / norm for k, v in profile_vec.items()}

        anchor_category = (
            products[id_to_idx[anchor_product_id]].category
            if anchor_product_id and anchor_product_id in id_to_idx
            else None
        )

        scored: List[RecommendItem] = []
        max_sales = max((p.sales_count for p in products), default=1) or 1

        for idx, p in enumerate(products):
            if p.id in exclude_set or p.stock <= 0:
                continue

            sim_score = space.cosine(profile_vec, space.doc_vectors[idx]) if profile_vec else 0.0
            pop_score = (p.rating / 5.0) * 0.18 + (p.sales_count / max_sales) * 0.14
            diversity_bonus = 0.08 if (cart_set and anchor_category and p.category != anchor_category) else 0.0
            total = round(min(0.99, sim_score * 0.72 + pop_score + diversity_bonus), 4)

            if anchor_product_id and sim_score > 0.12:
                reason = f"Similar style & specs in {p.category}"
            elif cart_set and sim_score > 0.08:
                reason = "Pairs well with items in your cart"
            elif viewed_set and sim_score > 0.08:
                reason = "Based on your recent browsing"
            elif p.sales_count > max_sales * 0.65:
                reason = "Trending bestseller"
            else:
                reason = f"Top rated in {p.category}"

            scored.append(RecommendItem(product_id=p.id, score=total, reason=reason))

        scored.sort(key=lambda x: x.score, reverse=True)
        return scored[:limit], strategy

    def chat(
        self,
        message: str,
        products: List[ProductItem],
        cart_product_ids: Optional[List[str]] = None,
    ) -> ChatResponse:
        msg_lower = message.lower().strip()
        cart_ids = cart_product_ids or []
        cart_items = [p for p in products if p.id in set(cart_ids)]

        if any(w in msg_lower for w in ["cart", "bundle", "complete my", "checkout", "promo", "coupon", "discount"]):
            recs, _ = self.recommend(products, cart_product_ids=cart_ids, limit=3)
            rec_ids = [r.product_id for r in recs]
            rec_titles = [p.title for p in products if p.id in rec_ids]
            if cart_items:
                cart_total = sum(p.price for p in cart_items)
                promo_hint = (
                    "Apply code **NOVA15** for 15% off orders over ₹3,000, or **AI10** for 10% off!"
                    if cart_total >= 2000
                    else "Add one more item to cross ₹3,000 and unlock **NOVA15** (15% off)!"
                )
                reply = (
                    f"You currently have {len(cart_items)} item(s) in your cart totaling ₹{cart_total:,.0f}. "
                    f"{promo_hint} Based on your selection, these pair really well: {', '.join(rec_titles)}."
                )
            else:
                reply = (
                    "Your cart is empty right now! Use code **AI10** at checkout for 10% off your first order, "
                    "or **NOVA15** on orders above ₹3,000. Here are our top-rated picks to get started:"
                )
            return ChatResponse(
                reply=reply,
                recommended_product_ids=rec_ids,
                suggested_prompts=[
                    "Find wireless audio under ₹5,000",
                    "Show bestselling workspace gear",
                    "Compare top smartwatches",
                ],
                intent="cart_and_deals",
            )

        if "compare" in msg_lower or "vs" in msg_lower or "difference" in msg_lower:
            search_res, _, _ = self.semantic_search(message, products, limit=3)
            rec_ids = [r.product_id for r in search_res]
            matched = [p for p in products if p.id in rec_ids]
            if len(matched) >= 2:
                a, b = matched[0], matched[1]
                reply = (
                    f"Here's a quick AI comparison:\n"
                    f"• **{a.title}** (₹{a.price:,.0f}, ★ {a.rating}) — {a.description[:95]}...\n"
                    f"• **{b.title}** (₹{b.price:,.0f}, ★ {b.rating}) — {b.description[:95]}...\n"
                    f"If you want maximum value per rupee, pick **{(a if a.price <= b.price else b).title}**; "
                    f"for highest customer satisfaction, go with **{(a if a.rating >= b.rating else b).title}**."
                )
            else:
                reply = "Tell me which two categories or products you'd like to compare, and I'll break down specs, price, and ratings!"
            return ChatResponse(
                reply=reply,
                recommended_product_ids=rec_ids,
                suggested_prompts=[
                    "Show budget picks under ₹3,000",
                    "What's trending right now?",
                    "Any active discount codes?",
                ],
                intent="product_comparison",
            )

        if msg_lower in {"hi", "hello", "hey", "help", "start"}:
            top = sorted(products, key=lambda p: (p.rating, p.sales_count), reverse=True)[:3]
            return ChatResponse(
                reply=(
                    "Hi! I'm **Nova**, your AI Shopping Concierge. Tell me your budget, use case "
                    "(e.g., *'work from home setup under ₹8,000'* or *'gift for a fitness enthusiast'*), "
                    "and I'll curate the best matches from our live inventory."
                ),
                recommended_product_ids=[p.id for p in top],
                suggested_prompts=[
                    "Wireless headphones under ₹6,000",
                    "Build a minimalist desk setup",
                    "Any promo codes for my cart?",
                ],
                intent="greeting",
            )

        search_res, filters, _ = self.semantic_search(message, products, limit=4)
        rec_ids = [r.product_id for r in search_res]
        matched = [p for p in products if p.id in rec_ids]
        filter_notes = []
        if "max_price" in filters:
            filter_notes.append(f"under ₹{int(filters['max_price']):,}")
        if "min_price" in filters:
            filter_notes.append(f"above ₹{int(filters['min_price']):,}")
        if "category" in filters:
            filter_notes.append(f"in {filters['category']}")

        scope = " ".join(filter_notes) if filter_notes else "matching your request"
        if matched:
            highlights = ", ".join(f"**{p.title}** (₹{p.price:,.0f})" for p in matched[:3])
            reply = (
                f"I found {len(matched)} great option(s) {scope}. Top picks: {highlights}. "
                f"Click any product card below to inspect specs or add it straight to your cart!"
            )
        else:
            reply = "I couldn't find an exact match for those filters—try broadening your budget or exploring another category."

        return ChatResponse(
            reply=reply,
            recommended_product_ids=rec_ids,
            suggested_prompts=[
                "Compare the top two picks",
                "Check my cart & discount codes",
                "Show items under ₹3,000",
            ],
            intent="product_discovery",
        )

    def analyze_reviews(self, product_title: str, reviews: List[ReviewItem]) -> SentimentResponse:
        if not reviews:
            return SentimentResponse(
                sentiment_label="Neutral",
                sentiment_score=0.5,
                summary=f"No customer reviews yet for {product_title}.",
                highlights=[],
                concerns=[],
            )

        avg_rating = sum(r.rating for r in reviews) / len(reviews)
        pos_hits: Dict[str, int] = {}
        neg_hits: Dict[str, int] = {}

        for r in reviews:
            tokens = re.findall(r"[a-z]+", r.comment.lower())
            for tok in tokens:
                if tok in self.POSITIVE_WORDS:
                    pos_hits[tok] = pos_hits.get(tok, 0) + 1
                if tok in self.NEGATIVE_WORDS:
                    neg_hits[tok] = neg_hits.get(tok, 0) + 1

        pos_count = sum(pos_hits.values())
        neg_count = sum(neg_hits.values())
        lexicon_score = (pos_count + 1) / (pos_count + neg_count + 2)
        combined = round(0.65 * (avg_rating / 5.0) + 0.35 * lexicon_score, 3)

        if combined >= 0.72:
            label = "Overwhelmingly Positive"
        elif combined >= 0.55:
            label = "Mostly Positive"
        elif combined >= 0.42:
            label = "Mixed"
        else:
            label = "Needs Attention"

        highlights = [w.capitalize() for w, _ in sorted(pos_hits.items(), key=lambda kv: kv[1], reverse=True)[:4]]
        concerns = [w.capitalize() for w, _ in sorted(neg_hits.items(), key=lambda kv: kv[1], reverse=True)[:3]]

        summary = (
            f"Across {len(reviews)} verified review(s), {product_title} averages {avg_rating:.1f}/5.0 "
            f"with {label.lower()} sentiment."
        )
        if highlights:
            summary += f" Shoppers frequently praise: {', '.join(highlights).lower()}."
        if concerns:
            summary += f" Minor watch-outs mentioned: {', '.join(concerns).lower()}."

        return SentimentResponse(
            sentiment_label=label,
            sentiment_score=combined,
            summary=summary,
            highlights=highlights,
            concerns=concerns,
        )

    def pricing_insights(self, products: List[ProductItem]) -> List[PricingInsightItem]:
        insights: List[PricingInsightItem] = []
        for p in products:
            if p.stock <= 5 and p.sales_count >= 40:
                suggested = round(p.price * 1.06, -1)
                action = "Increase Price (+6%)"
                rationale = f"High velocity ({p.sales_count} sold) with low stock ({p.stock} left) — protect margin."
                conf = 0.87
            elif p.stock >= 50 and p.sales_count < 25:
                suggested = round(p.price * 0.88, -1)
                action = "Run Flash Promo (-12%)"
                rationale = f"High inventory ({p.stock} units) and slower turnover ({p.sales_count} sold) — stimulate demand."
                conf = 0.84
            elif p.rating >= 4.7 and p.original_price and p.original_price > p.price:
                suggested = p.price
                action = "Hold Optimal Price"
                rationale = f"Strong rating ({p.rating}★) at existing discount — conversion sweet spot."
                conf = 0.91
            else:
                continue

            insights.append(
                PricingInsightItem(
                    product_id=p.id,
                    title=p.title,
                    current_price=p.price,
                    suggested_price=suggested,
                    action=action,
                    confidence=conf,
                    rationale=rationale,
                )
            )
        return insights[:8]
