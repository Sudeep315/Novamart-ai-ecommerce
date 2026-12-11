# NovaMart AI — AI-Powered E-Commerce Platform

An interactive, full-stack, modular **AI-Powered E-Commerce Platform** built from scratch using:

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS
- **Backend API:** Node.js + Express + TypeScript (modular commerce domain architecture)
- **Database:** PostgreSQL (`pg` Pool for external/Docker Postgres + automatic embedded **PGlite** PostgreSQL fallback for zero-setup local runs)
- **Cache & Rate Limiting:** Redis (`ioredis` + automatic in-memory Redis-compatible fallback when Redis isn't running locally)
- **AI Microservice:** Python FastAPI + TF-IDF Cosine Vector Space & Hybrid ML Engine
- **Payments:** Razorpay Order API + HMAC-SHA256 signature verification (supports live/test keys + interactive Razorpay Sandbox Gateway)

---

## Key Features

1. **AI Semantic Search** — Natural language queries like `"wireless headphones under 5000"` automatically extract price bounds & category intent and rank products by TF-IDF cosine similarity + metadata boosts.
2. **Hybrid ML Recommendations** — Real-time recommendations (`item-to-item-content`, `cart-cross-sell-hybrid`, `session-personalized`) that adapt live as users browse or update their cart.
3. **Nova AI Shopping Concierge** — Slide-over conversational assistant capable of product discovery, budget filtering, side-by-side comparison, and cart promo advice.
4. **AI Review Sentiment & Dynamic Pricing** — Summarizes customer review highlights/concerns on product pages and generates stock-velocity pricing insights with 1-click apply in the Admin Studio.
5. **JWT Auth & Role-Based Access Control** — Customer and Admin accounts (`bcryptjs` password hashing + JWT bearer auth).
6. **Cart, Promo Codes & Razorpay Checkout** — Persistent cart, coupons (`AI10`, `NOVA15`, `WELCOME20`), 18% GST calculation, atomic inventory decrement, and HMAC-SHA256 payment verification.

---

## Architecture

```text
React Storefront & Admin UI (:5173)
        │
        ▼  /api/* (Vite Proxy)
Node.js + Express API (:5000) ──► Redis (:6379) [Catalog Cache & Rate Limiter]
        │                     └──► Razorpay Gateway [Order + HMAC-SHA256 Verify]
        ├──► PostgreSQL (:5432 / PGlite) [Users, Products, Carts, Orders, Reviews, Events]
        └──► Python FastAPI AI Engine (:8000) [/ai/search, /ai/recommend, /ai/chat, /ai/review-sentiment, /ai/pricing-insights]
```

---

## Quick Start (Local Development)

### Option 1: One-Command Windows Launcher
```powershell
.\start-dev.ps1
```

### Option 2: Manual 3-Terminal Start
1. **Python AI Microservice (`:8000`)**
   ```powershell
   cd ai-service
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
   ```
2. **Node.js Backend (`:5000`)**
   ```powershell
   cd backend
   npm.cmd run dev
   ```
3. **React Frontend (`:5173`)**
   ```powershell
   cd frontend
   npm.cmd run dev
   ```

### Option 3: Docker Compose (Full Postgres 16 + Redis 7 Stack)
```bash
docker compose up --build
```

---

## Demo Accounts & Promo Codes

- **Demo Customer:** `priya@novamart.ai` / `customer123`
- **Demo Admin:** `admin@novamart.ai` / `admin123`
- **Promo Codes:** `AI10` (10% off ₹500+), `NOVA15` (15% off ₹3,000+), `WELCOME20` (20% off ₹4,500+)

---

## Verification & Tests

- **Python AI Tests:** `cd ai-service; .\.venv\Scripts\python.exe -m pytest -v`
- **Backend API & Razorpay Tests:** `cd backend; npm.cmd test`
- **Frontend Production Build:** `cd frontend; npm.cmd run build`
