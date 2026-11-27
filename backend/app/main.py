import io
import os
from datetime import datetime, timezone
from typing import Literal, Optional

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
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether

load_dotenv()

app = FastAPI(title="AI Financial Research API", version="0.1.0")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if x.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

ResearchType = Literal["stock", "mutual_fund", "sector", "ipo", "index"]

class ResearchRequest(BaseModel):
    research_type: ResearchType
    mode: str = Field(default="swing", max_length=40)
    symbol_or_name: str = Field(min_length=1, max_length=120)
    exchange: Optional[Literal["NSE", "BSE"]] = "NSE"
    capital_inr: Optional[float] = Field(default=None, ge=0, le=100000000000)
    risk_appetite: Optional[Literal["low", "moderate", "high"]] = "moderate"
    investment_horizon: Optional[str] = Field(default=None, max_length=80)
    additional_notes: Optional[str] = Field(default=None, max_length=1500)

    @model_validator(mode="after")
    def check_type(self):
        if self.research_type == "mutual_fund" and not self.symbol_or_name.strip():
            self.symbol_or_name = "Category-wide mutual fund research"
        if self.research_type != "mutual_fund" and len(self.symbol_or_name.strip()) < 2:
            raise ValueError("Please enter a research subject")
        if self.research_type == "stock" and not self.exchange:
            raise ValueError("Exchange is required for stock research")
        return self


def generate_research(req: ResearchRequest) -> tuple[str, str]:
    """Return report title and content. No market-data provider is wired in this MVP."""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="AI research is not configured. Add OPENAI_API_KEY to backend/.env.")

    try:
        from openai import OpenAI
        client = OpenAI(api_key=api_key)
        model = os.getenv("OPENAI_MODEL", "gpt-5.5")
        title = f"{req.symbol_or_name.upper()} — {req.research_type.replace('_', ' ').title()} Research"
        prompt = f"""Prepare a cautious, professional Indian financial research report.

Request details:
- Research type: {req.research_type}
- Mode/category: {req.mode}
- Instrument/fund/subject: {req.symbol_or_name}
- Exchange: {req.exchange or 'Not applicable'}
- Capital (INR): {req.capital_inr if req.capital_inr is not None else 'Not provided'}
- Risk appetite: {req.risk_appetite or 'Not provided'}
- Horizon: {req.investment_horizon or 'Not provided'}
- Additional notes: {req.additional_notes or 'None'}

Strict requirements:
1. No live market-data, price, NAV, return, volume, valuation or financial-statement data has been supplied by a verified provider. Do not invent any such figures, dates, targets, entry prices, stop losses or performance statistics.
2. Clearly distinguish verified facts (only if genuinely known) from general analytical considerations and items requiring data verification.
3. Explain what data is missing and what provider/source should be connected to verify it.
4. Do not give personalized buy/sell/hold instructions or guaranteed returns. Use educational scenario analysis and risk factors, not trade calls.
5. Include sections: Executive Summary; Business/Fund/Instrument Overview; Relevant Research Framework; Key Factors to Monitor; Risks; Data Gaps and Verification Checklist; Sources and Methodology.
6. For intraday mode, prominently state that no live feed is connected and the report is not actionable for live trading.
7. Keep the report structured, specific to the user's requested subject, and suitable for a PDF.
"""
        response = client.responses.create(
            model=model,
            input=prompt,
            tools=[{"type": "web_search"}],
            include=["web_search_call.action.sources"],
        )
        text = response.output_text.strip()
        if not text:
            raise RuntimeError("The AI returned an empty report")
        return title, text
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI research failed: {str(exc)[:300]}") from exc


def build_pdf(title: str, body: str, req: ResearchRequest) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=18*mm, leftMargin=18*mm,
        topMargin=18*mm, bottomMargin=18*mm, title=title, author="AI Financial Research"
    )
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Brand", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=9, textColor=colors.HexColor("#167D58"), alignment=TA_CENTER, spaceAfter=8))
    styles.add(ParagraphStyle(name="ReportTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=20, leading=25, textColor=colors.HexColor("#102A43"), alignment=TA_CENTER, spaceAfter=10))
    styles.add(ParagraphStyle(name="Section", parent=styles["Heading2"], fontSize=12, leading=16, textColor=colors.HexColor("#167D58"), spaceBefore=10, spaceAfter=5))
    styles.add(ParagraphStyle(name="BodyCustom", parent=styles["BodyText"], fontSize=9, leading=14, spaceAfter=6))
    story = [Paragraph("AI FINANCIAL RESEARCH", styles["Brand"]), Paragraph(title, styles["ReportTitle"])]
    meta = [
        ["Research type", req.research_type.replace("_", " ").title(), "Mode", req.mode.title()],
        ["Instrument", req.symbol_or_name, "Exchange", req.exchange or "N/A"],
        ["Generated (UTC)", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"), "Data status", "No live feed connected"],
    ]
    table = Table(meta, colWidths=[27*mm, 53*mm, 24*mm, 48*mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,-1), colors.HexColor("#F1F5F9")),
        ("TEXTCOLOR", (0,0), (0,-1), colors.HexColor("#486581")),
        ("TEXTCOLOR", (2,0), (2,-1), colors.HexColor("#486581")),
        ("FONTNAME", (0,0), (-1,-1), "Helvetica"), ("FONTSIZE", (0,0), (-1,-1), 7.5),
        ("GRID", (0,0), (-1,-1), 0.35, colors.HexColor("#D9E2EC")),
        ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
        ("LEFTPADDING", (0,0), (-1,-1), 6), ("RIGHTPADDING", (0,0), (-1,-1), 6),
        ("TOPPADDING", (0,0), (-1,-1), 6), ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ]))
    story += [table, Spacer(1, 10), Paragraph("IMPORTANT DATA LIMITATION", styles["Section"]), Paragraph("This prototype does not yet connect to a licensed live NSE/BSE market-data or mutual-fund data provider. No current price, NAV, return, volume, target or trading level should be inferred from this report. Verify all time-sensitive information independently before making financial decisions.", styles["BodyCustom"]), Spacer(1, 4)]

    # Simple Markdown-like rendering: headings and paragraphs, with HTML escaping.
    from xml.sax.saxutils import escape
    for raw in body.splitlines():
        line = raw.strip()
        if not line:
            story.append(Spacer(1, 3))
        elif line.startswith("### ") or line.startswith("## ") or line.startswith("# "):
            story.append(Paragraph(escape(line.lstrip("# ")), styles["Section"]))
        elif line.startswith("- ") or line.startswith("* "):
            story.append(Paragraph("&#8226; " + escape(line[2:]), styles["BodyCustom"]))
        else:
            story.append(Paragraph(escape(line), styles["BodyCustom"]))

    def footer(canvas, document):
        canvas.saveState()
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(colors.HexColor("#627D98"))
        canvas.drawString(18*mm, 10*mm, "AI Financial Research | Educational research prototype")
        canvas.drawRightString(A4[0]-18*mm, 10*mm, f"Page {document.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()

@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-financial-research-api", "version": "0.1.0"}

@app.post("/api/v1/research")
def create_research(req: ResearchRequest):
    title, report_text = generate_research(req)
    pdf_bytes = build_pdf(title, report_text, req)
    safe_name = "".join(c.lower() if c.isalnum() else "-" for c in req.symbol_or_name).strip("-") or "research"
    filename = f"{safe_name}-research.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes), media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"}
    )
