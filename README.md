# AI Financial Research — starter project

A no-login MVP: Next.js form -> FastAPI -> OpenAI Responses API -> PDF download.

## Important MVP limitations
- This starter generates a research narrative and a PDF. It does **not** connect to a licensed NSE/BSE live market-data feed yet.
- Never use model-generated prices, targets, volumes, NAVs or returns as factual data. Add verified data-provider integrations before offering actionable trading research.
- The demo report clearly labels data that was not supplied by a verified provider.
- This is a software prototype, not a registered research/advisory service. Obtain Indian regulatory advice before distributing paid or personalized recommendations.

## Prerequisites
- Node.js 20+
- Python 3.11+
- OpenAI API key (optional for local UI testing; required for AI report generation)

## 1. Start the backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Windows: copy .env.example .env
# Add OPENAI_API_KEY and choose a model available to your API project
uvicorn app.main:app --reload --port 8000
```
Backend health: http://localhost:8000/health

## 2. Start the frontend
In a second terminal:
```bash
cd frontend
npm install
cp .env.local.example .env.local   # Windows: copy .env.local.example .env.local
npm run dev
```
Open http://localhost:3000

## 3. Supabase database (optional in this first local run)
Run `backend/sql/schema.sql` in Supabase SQL Editor. The first MVP runs without Supabase; database persistence is the next integration step. Do not expose a Supabase service-role key in the browser.

## 4. Deploy later
- Frontend: deploy `frontend` to Vercel; set `NEXT_PUBLIC_API_BASE_URL` to the deployed FastAPI URL.
- Backend: deploy `backend` to Render; set `OPENAI_API_KEY`, `OPENAI_MODEL`, `FRONTEND_ORIGIN`, and `CORS_ORIGINS`.
- Add persistent object storage for PDFs before production. Local `/tmp` files are not durable on serverless/ephemeral hosting.

## API
- `GET /health` — health check
- `POST /api/v1/research` — accepts a research request and returns a PDF file directly

Example:
```json
{
  "research_type": "stock",
  "mode": "swing",
  "symbol_or_name": "RELIANCE",
  "exchange": "NSE",
  "capital_inr": 100000,
  "risk_appetite": "moderate",
  "investment_horizon": "2-8 weeks",
  "additional_notes": "Focus on fundamentals and technical setup"
}
```

## Next development milestones
1. Add instrument master search for all NSE/BSE-listed securities and validate symbol/exchange.
2. Integrate licensed market data, corporate actions, financial statements and news sources.
3. Build separate research pipelines for intraday, swing, long-term and mutual funds.
4. Add background jobs, progress polling, rate limits, abuse protection and durable PDF storage.
5. Add source-level citations, report expiry timestamps for intraday research, and compliance review.
