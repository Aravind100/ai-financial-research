
import io
import os
import re
from datetime import datetime, timezone
from typing import Literal, Optional
from xml.sax.saxutils import escape

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, model_validator

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)

# ============================================================
# 1. ENVIRONMENT CONFIGURATION
# ============================================================

load_dotenv()

app = FastAPI(
    title="AI Financial Research API",
    description="AI-powered Indian stock and mutual fund research platform",
    version="1.0.0",
)

origins = [
    x.strip()
    for x in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000"
    ).split(",")
    if x.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# ============================================================
# 2. RESEARCH REQUEST MODEL
# ============================================================

ResearchType = Literal[
    "stock",
    "mutual_fund",
    "sector",
    "ipo",
    "index",
]


class ResearchRequest(BaseModel):

    research_type: ResearchType

    mode: str = Field(
        default="swing",
        max_length=40
    )

    symbol_or_name: str = Field(
        min_length=1,
        max_length=120
    )

    exchange: Optional[Literal["NSE", "BSE"]] = "NSE"

    capital_inr: Optional[float] = Field(
        default=None,
        ge=0,
        le=100000000000
    )

    risk_appetite: Optional[
        Literal["low", "moderate", "high"]
    ] = "moderate"

    investment_horizon: Optional[str] = Field(
        default=None,
        max_length=80
    )

    additional_notes: Optional[str] = Field(
        default=None,
        max_length=1500
    )

    @model_validator(mode="after")
    def check_type(self):

        self.symbol_or_name = self.symbol_or_name.strip()

        if len(self.symbol_or_name) < 2:
            raise ValueError(
                "Please enter a valid research subject"
            )

        if self.research_type == "stock" and not self.exchange:
            raise ValueError(
                "Exchange is required for stock research"
            )

        return self


# ============================================================
# 3. GROQ AI RESEARCH ENGINE
# ============================================================

def generate_research(req: ResearchRequest) -> tuple[str, str]:

    """
    Generate a professional financial research report
    using Groq AI and its built-in browser search.

    This prototype does not connect to a licensed
    NSE/BSE live market-data provider.
    """

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail=(
                "AI research is not configured. "
                "Please add GROQ_API_KEY in Render environment variables."
            )
        )

    model = os.getenv(
        "GROQ_MODEL",
        "openai/gpt-oss-20b"
    )

    try:

        from openai import OpenAI

        # Groq supports the OpenAI-compatible Responses API.
        client = OpenAI(
            api_key=api_key,
            base_url="https://api.groq.com/openai/v1",
            timeout=180.0,
            max_retries=1,
        )

        title = (
            f"{req.symbol_or_name.upper()} — "
            f"{req.research_type.replace('_', ' ').title()} Research"
        )

        prompt = f"""
You are a professional Indian financial research analyst.

Prepare a detailed, objective, well-structured research report
based on the user's research request.

USER REQUEST
------------

Research type: {req.research_type}

Research mode/category: {req.mode}

Stock / Fund / Subject: {req.symbol_or_name}

Exchange: {req.exchange or "Not applicable"}

Investment or trading capital (INR):
{req.capital_inr if req.capital_inr is not None else "Not provided"}

Risk appetite: {req.risk_appetite or "Not provided"}

Investment horizon:
{req.investment_horizon or "Not provided"}

Additional instructions:
{req.additional_notes or "None"}


RESEARCH INSTRUCTIONS
---------------------

1. Use browser search to find recent, relevant information.

2. Prefer reliable primary sources, including:
   - NSE India
   - BSE India
   - SEBI
   - AMFI
   - RBI
   - Company investor relations websites
   - Official AMC websites
   - Government publications

3. Include source names, publication dates and URLs
   wherever available.

4. Never invent:
   - Stock prices
   - Mutual fund NAV
   - Returns
   - Trading volume
   - Financial statements
   - Valuation figures
   - Entry prices
   - Stop losses
   - Price targets

5. Clearly distinguish verified information,
   analytical interpretation and unavailable data.

6. If reliable information cannot be found,
   explicitly mention the data gap.

7. Do not provide guaranteed returns or personalized
   buy, sell or hold instructions.

8. Do not describe web-search information as live
   exchange data.

9. Clearly mention the date of the information
   wherever it can be verified.


REPORT STRUCTURE
----------------

1. Executive Summary

2. Company / Fund / Instrument Overview

3. Industry and Market Analysis

4. Fundamental Analysis
   Include relevant financial indicators only when verified.

5. Technical Analysis
   Explain indicators and trends only where reliable
   historical price data is available.

6. Growth Opportunities

7. Risk Factors

8. Peer and Benchmark Comparison
   Where relevant and supported by available information.

9. Bull, Base and Bear Scenarios

10. Key Factors to Monitor

11. Data Gaps and Verification Checklist

12. Research Conclusion

13. Sources and Methodology


SPECIAL INSTRUCTIONS
--------------------

For intraday research:
Clearly disclose that no licensed live NSE/BSE market-data
feed is currently connected. Do not generate actionable
live trading levels.

For swing trading:
Discuss trend, momentum, volatility and technical factors
only when verified price history is available.

For long-term investment:
Emphasize business quality, financial strength,
growth prospects, valuation and business risks.

For mutual funds:
Discuss category, investment strategy, benchmark,
performance consistency, expense ratio and portfolio
characteristics only when reliable data is available.

For sector research:
Discuss industry structure, demand, competition,
regulatory environment and growth drivers.

For IPO research:
Discuss business model, financial performance,
valuation, issue details and risks only when verified.

For index research:
Discuss index composition, sector exposure,
market structure and relevant macroeconomic factors.


WRITING STYLE
-------------

- Professional institutional research style.
- Clear headings and subheadings.
- Detailed but easy-to-understand explanations.
- Use INR (₹) for Indian currency.
- Avoid unnecessary repetition.
- No fabricated statistics.
- Suitable for a professionally designed PDF report.

Finish with an appropriate financial research
and educational-use disclaimer.
"""

        # Groq browser search is supported by GPT-OSS models.
        response = client.responses.create(
            model=model,
            input=prompt,
            tool_choice="required",
            tools=[
                {
                    "type": "browser_search"
                }
            ],
        )

        report_text = (response.output_text or "").strip()

        if not report_text:
            raise RuntimeError(
                "The AI returned an empty research report."
            )

        return title, report_text

    except HTTPException:
        raise

    except Exception as exc:

        print(
            "Groq research error:",
            type(exc).__name__,
            str(exc)[:500]
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "AI research could not be completed. "
                "Please check the Groq API configuration, "
                "model availability and API usage limits."
            )
        ) from exc


# ============================================================
# 4. PDF GENERATION ENGINE
# ============================================================

def build_pdf(
    title: str,
    body: str,
    req: ResearchRequest
) -> bytes:

    buffer = io.BytesIO()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=19 * mm,
        title=title,
        author="AI Financial Research",
    )

    styles = getSampleStyleSheet()

    styles.add(
        ParagraphStyle(
            name="Brand",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            textColor=colors.HexColor("#167D58"),
            alignment=TA_CENTER,
            spaceAfter=8,
        )
    )

    styles.add(
        ParagraphStyle(
            name="ReportTitle",
            parent=styles["Title"],
            fontName="Helvetica-Bold",
            fontSize=19,
            leading=25,
            textColor=colors.HexColor("#102A43"),
            alignment=TA_CENTER,
            spaceAfter=12,
        )
    )

    styles.add(
        ParagraphStyle(
            name="Section",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            leading=16,
            textColor=colors.HexColor("#167D58"),
            spaceBefore=12,
            spaceAfter=6,
            keepWithNext=True,
        )
    )

    styles.add(
        ParagraphStyle(
            name="BodyCustom",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=9,
            leading=14,
            textColor=colors.HexColor("#243B53"),
            spaceAfter=6,
            alignment=0,
        )
    )

    styles.add(
        ParagraphStyle(
            name="BulletCustom",
            parent=styles["BodyCustom"],
            leftIndent=12,
            firstLineIndent=-8,
        )
    )

    story = []

    # --------------------------------------------------------
    # REPORT HEADER
    # --------------------------------------------------------

    story.append(
        Paragraph(
            "AI FINANCIAL RESEARCH",
            styles["Brand"]
        )
    )

    story.append(
        Paragraph(
            escape(title),
            styles["ReportTitle"]
        )
    )

    story.append(
        HRFlowable(
            width="100%",
            thickness=1,
            color=colors.HexColor("#D9E2EC"),
            spaceAfter=10,
        )
    )

    # --------------------------------------------------------
    # REPORT INFORMATION TABLE
    # --------------------------------------------------------

    generated_at = datetime.now(
        timezone.utc
    ).strftime("%d %b %Y, %H:%M UTC")

    meta = [
        [
            "Research type",
            req.research_type.replace("_", " ").title(),
            "Mode",
            req.mode.title(),
        ],
        [
            "Instrument",
            req.symbol_or_name,
            "Exchange",
            req.exchange or "N/A",
        ],
        [
            "Generated",
            generated_at,
            "Data status",
            "No live feed",
        ],
    ]

    table = Table(
        meta,
        colWidths=[
            27 * mm,
            53 * mm,
            24 * mm,
            48 * mm,
        ],
    )

    table.setStyle(
        TableStyle(
            [
                (
                    "BACKGROUND",
                    (0, 0),
                    (-1, -1),
                    colors.HexColor("#F1F5F9"),
                ),
                (
                    "TEXTCOLOR",
                    (0, 0),
                    (-1, -1),
                    colors.HexColor("#243B53"),
                ),
                (
                    "FONTNAME",
                    (0, 0),
                    (-1, -1),
                    "Helvetica",
                ),
                (
                    "FONTSIZE",
                    (0, 0),
                    (-1, -1),
                    7.5,
                ),
                (
                    "GRID",
                    (0, 0),
                    (-1, -1),
                    0.35,
                    colors.HexColor("#D9E2EC"),
                ),
                (
                    "VALIGN",
                    (0, 0),
                    (-1, -1),
                    "MIDDLE",
                ),
                (
                    "LEFTPADDING",
                    (0, 0),
                    (-1, -1),
                    6,
                ),
                (
                    "RIGHTPADDING",
                    (0, 0),
                    (-1, -1),
                    6,
                ),
                (
                    "TOPPADDING",
                    (0, 0),
                    (-1, -1),
                    7,
                ),
                (
                    "BOTTOMPADDING",
                    (0, 0),
                    (-1, -1),
                    7,
                ),
            ]
        )
    )

    story.append(table)

    story.append(Spacer(1, 12))

    # --------------------------------------------------------
    # IMPORTANT DATA DISCLAIMER
    # --------------------------------------------------------

    story.append(
        Paragraph(
            "IMPORTANT DATA LIMITATION",
            styles["Section"]
        )
    )

    disclaimer = (
        "This research prototype does not currently connect "
        "to a licensed live NSE/BSE market-data or mutual-fund "
        "data provider. Browser-search information is not a "
        "substitute for verified exchange data. No current "
        "price, NAV, return, volume, target or trading level "
        "should be inferred unless explicitly supported by "
        "a reliable dated source. Verify time-sensitive "
        "information independently before making financial decisions."
    )

    story.append(
        Paragraph(
            escape(disclaimer),
            styles["BodyCustom"]
        )
    )

    story.append(Spacer(1, 8))

    # --------------------------------------------------------
    # REPORT BODY - MARKDOWN-LIKE RENDERING
    # --------------------------------------------------------

    for raw in body.splitlines():

        line = raw.strip()

        if not line:
            story.append(Spacer(1, 3))
            continue

        # Headings
        if line.startswith("#"):
            heading = re.sub(r"^#{1,6}\s*", "", line)

            story.append(
                Paragraph(
                    escape(heading),
                    styles["Section"]
                )
            )

        # Bullet points
        elif line.startswith(("- ", "* ", "• ")):
            bullet_text = escape(line[2:])

            story.append(
                Paragraph(
                    "&#8226; " + bullet_text,
                    styles["BulletCustom"]
                )
            )

        # Numbered lists
        elif re.match(r"^\d+[\.\)]\s+", line):

            story.append(
                Paragraph(
                    escape(line),
                    styles["BulletCustom"]
                )
            )

        # Normal paragraphs
        else:

            story.append(
                Paragraph(
                    escape(line),
                    styles["BodyCustom"]
                )
            )

    # --------------------------------------------------------
    # PAGE FOOTER
    # --------------------------------------------------------

    def footer(canvas, document):

        canvas.saveState()

        canvas.setFont(
            "Helvetica",
            7
        )

        canvas.setFillColor(
            colors.HexColor("#627D98")
        )

        canvas.drawString(
            18 * mm,
            10 * mm,
            "AI Financial Research | Educational Research",
        )

        canvas.drawRightString(
            A4[0] - 18 * mm,
            10 * mm,
            f"Page {document.page}",
        )

        canvas.restoreState()

    doc.build(
        story,
        onFirstPage=footer,
        onLaterPages=footer,
    )

    return buffer.getvalue()


# ============================================================
# 5. HEALTH CHECK ENDPOINT
# ============================================================

@app.get("/health")
def health():

    return {
        "status": "ok",
        "service": "ai-financial-research-api",
        "version": "1.0.0",
        "ai_provider": "Groq",
        "model": os.getenv(
            "GROQ_MODEL",
            "openai/gpt-oss-20b"
        ),
        "ai_configured": bool(
            os.getenv("GROQ_API_KEY")
        ),
    }


# ============================================================
# 6. RESEARCH AND PDF DOWNLOAD ENDPOINT
# ============================================================

@app.post("/api/v1/research")
def create_research(req: ResearchRequest):

    # Generate research
    title, report_text = generate_research(req)

    # Generate PDF
    pdf_bytes = build_pdf(
        title,
        report_text,
        req
    )

    # Safe PDF filename
    safe_name = re.sub(
        r"[^a-zA-Z0-9]+",
        "-",
        req.symbol_or_name.lower()
    ).strip("-") or "research"

    filename = f"{safe_name}-research.pdf"

    # Return downloadable PDF
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{filename}"'
            ),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )

# ============================================================
# 7. AI SCREENER REQUEST MODELS AND REPORT ENGINE
# ============================================================

class StockScreenerRequest(BaseModel):
    exchange: str = Field(default="Both NSE and BSE", max_length=40)
    market_caps: list[str] = Field(min_length=1, max_length=4)
    sectors: list[str] = Field(default_factory=list, max_length=30)
    investment_style: str = Field(default="Quality + Growth", max_length=80)
    risk_appetite: Literal["Low", "Moderate", "High"] = "Moderate"
    investment_horizon: str = Field(default="3–5 years", max_length=40)
    result_limit: int = Field(default=5, ge=1, le=5)
    additional_notes: Optional[str] = Field(default=None, max_length=1500)
    scoring_weights: dict[str, int] = Field(default_factory=dict)


class SectorScreenerRequest(BaseModel):
    sectors: list[str] = Field(default_factory=list, max_length=30)
    industries: list[str] = Field(default_factory=list, max_length=30)
    market_caps: list[str] = Field(default_factory=lambda: ["Large Cap", "Mid Cap"], max_length=4)
    exchange: str = Field(default="Both NSE and BSE", max_length=40)
    investment_style: str = Field(default="Quality + Growth", max_length=80)
    risk_appetite: Literal["Low", "Moderate", "High"] = "Moderate"
    result_limit: int = Field(default=5, ge=1, le=5)
    additional_notes: Optional[str] = Field(default=None, max_length=1500)
    scoring_weights: dict[str, int] = Field(default_factory=dict)

    @model_validator(mode="after")
    def require_sector_or_industry(self):
        if not self.sectors and not self.industries:
            raise ValueError("Select at least one sector or industry.")
        return self


class MutualFundScreenerRequest(BaseModel):
    categories: list[str] = Field(min_length=1, max_length=30)
    plan_comparison: str = Field(
        default="Separate Direct and Regular comparisons",
        max_length=80
    )
    option_type: Literal["Growth", "IDCW"] = "Growth"
    risk_appetite: Literal["Low", "Moderate", "High"] = "Moderate"
    result_limit_per_category: int = Field(default=3, ge=1, le=3)
    additional_notes: Optional[str] = Field(default=None, max_length=1500)
    scoring_weights: dict[str, int] = Field(default_factory=dict)


def generate_screener_report(
    screener_type: str,
    request_data: dict,
    research_type: Literal["stock", "sector", "mutual_fund"],
) -> tuple[str, str]:
    """
    Creates a research shortlist using Groq browser search.
    This is not a licensed exchange/AMFI data feed and cannot guarantee
    exhaustive universe coverage or independently audited calculations.
    The prompt requires the model to disclose missing/unverified fields.
    """
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="AI research is not configured. Add GROQ_API_KEY in Render environment variables."
        )

    model = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

    try:
        from openai import OpenAI

        client = OpenAI(
            api_key=api_key,
            base_url="https://api.groq.com/openai/v1",
            timeout=240.0,
            max_retries=1,
        )

        title = f"AI {screener_type} — Indian Market Research Screener"
        request_text = "\n".join(
            f"- {key.replace('_', ' ').title()}: {value}"
            for key, value in request_data.items()
        )

        prompt = f"""
You are a cautious institutional-style Indian equity and mutual-fund research analyst.

TASK
Prepare a detailed, evidence-led {screener_type} research screener report.
The user configuration is below. Follow it closely.

USER CONFIGURATION
{request_text}

MANDATORY RESEARCH AND DATA RULES
1. Use browser search to research current and relevant Indian market information.
2. Prefer primary and authoritative sources:
   NSE India, BSE India, SEBI, AMFI, RBI, company investor-relations websites,
   official AMC/fund factsheets, scheme information documents and official filings.
3. State the research date and the date of each material data point where available.
4. Cite source names and direct URLs in the report. Do not fabricate URLs or citations.
5. Never invent or estimate share prices, NAVs, returns, EPS, revenue, ROE, ROCE,
   debt, cash flow, FII/DII ownership, promoter holding, expense ratios, AUM,
   drawdowns, risk statistics, valuation multiples or fund-manager tenure.
6. If a field cannot be verified, write "Not verified / data unavailable".
   Do not replace missing data with an AI estimate.
7. Do not claim to have screened every NSE/BSE security or every Indian mutual fund.
   Browser search is not a complete licensed market-data database. Describe the
   shortlist as a research shortlist based on discoverable sources, not an exhaustive ranking.
8. Do not create false precision. Provide a numeric score only when the evidence
   supports it; otherwise mark the score "Not scored — insufficient verified data".
9. Do not rank a company or scheme solely because it appeared in a search result.
10. Do not provide guaranteed returns, personalized advice, or actionable buy/sell
    instructions. Explain key risks and verification steps.

REPORT STRUCTURE
A. Research scope, as-of date, source coverage and limitations.
B. Executive summary.
C. Screening methodology and the exact user-selected weights.
D. Ranked shortlist:
   - For stock screener: no more than {request_data.get("result_limit", 5)} companies.
   - For sector/industry screener: compare selected sectors/industries and identify
     no more than {request_data.get("result_limit", 5)} leading companies where evidence permits.
   - For mutual funds: no more than {request_data.get("result_limit_per_category", 3)} schemes
     in each selected category.
E. For every shortlisted company/scheme:
   - Name, symbol or scheme identifier where verified.
   - Category/sector and brief business/mandate description.
   - Verified metrics with units and dates.
   - Scoring breakdown, or explicit reason why it cannot be scored.
   - Strengths, concerns, material risks and data gaps.
   - Source names and URLs.
F. Comparative summary and key factors to monitor.
G. Data limitations and independent verification checklist.
H. Research-use disclaimer.

ADDITIONAL REQUIREMENTS
- Stock factors may include growth, ROE/ROCE, cash flow, leverage, governance,
  promoter ownership, FII/DII trend, valuation and industry outlook, but only when verified.
- Mutual fund factors may include rolling returns, benchmark-relative performance,
  volatility, Sharpe/Sortino, drawdown, portfolio composition, expense ratio,
  AUM and manager tenure, but only when verified and measured over comparable periods.
- Compare Direct and Regular plans separately if requested. Do not mix plan returns.
- Compare like-for-like categories and use appropriate benchmarks.
- Use INR (₹) and Indian number formatting where possible.
- Clearly distinguish sourced facts from analytical interpretation.
- Do not state that browser search data is live exchange data.
"""

        response = client.responses.create(
            model=model,
            input=prompt,
            tool_choice="required",
            tools=[{"type": "browser_search"}],
        )

        report_text = (response.output_text or "").strip()
        if not report_text:
            raise RuntimeError("The AI returned an empty screener report.")

        return title, report_text

    except HTTPException:
        raise
    except Exception as exc:
        print(
            "Groq screener error:",
            type(exc).__name__,
            str(exc)[:500]
        )
        raise HTTPException(
            status_code=502,
            detail=(
                "The AI screener could not be completed. Check Groq API configuration, "
                "model availability and API usage limits."
            )
        ) from exc


def screener_pdf_response(title: str, report_text: str, filename: str):
    # Reuse the existing professional PDF engine and its data-limitations notice.
    pdf_request = ResearchRequest(
        research_type="stock",
        mode="AI Screener",
        symbol_or_name=title[:120],
        exchange="NSE",
        risk_appetite="moderate",
        investment_horizon="Research screening",
    )
    pdf_bytes = build_pdf(title, report_text, pdf_request)

    safe_filename = re.sub(
        r"[^a-zA-Z0-9._-]+",
        "-",
        filename
    ).strip("-") or "ai-screener-report.pdf"

    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_filename}"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


# ============================================================
# 8. SCREENER API ENDPOINTS
# ============================================================

@app.post("/api/v1/screener/stocks")
def screen_stocks(req: StockScreenerRequest):
    title, report = generate_screener_report(
        "Stock Screener",
        req.model_dump(),
        "stock",
    )
    return screener_pdf_response(
        title,
        report,
        "ai-stock-screener-report.pdf",
    )


@app.post("/api/v1/screener/sectors")
def screen_sectors(req: SectorScreenerRequest):
    title, report = generate_screener_report(
        "Sector and Industry Screener",
        req.model_dump(),
        "sector",
    )
    return screener_pdf_response(
        title,
        report,
        "ai-sector-industry-screener-report.pdf",
    )


@app.post("/api/v1/screener/mutual-funds")
def screen_mutual_funds(req: MutualFundScreenerRequest):
    title, report = generate_screener_report(
        "Mutual Fund Screener",
        req.model_dump(),
        "mutual_fund",
    )
    return screener_pdf_response(
        title,
        report,
        "ai-mutual-fund-screener-report.pdf",
    )
