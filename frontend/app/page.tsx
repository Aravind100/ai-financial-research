"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Activity, ArrowRight, BarChart3, BriefcaseBusiness, Building2, ChartCandlestick, CheckCircle2, Download, FileText, Landmark, Loader2, Search, ShieldCheck, TrendingUp, Wallet } from "lucide-react";

type ResearchType = "stock" | "mutual_fund" | "sector" | "ipo" | "index";
const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:8000" : "")
).replace(/\\/+$/, "");

const modes = [
  { id: "intraday", title: "Intraday", desc: "Same-day market research", icon: Activity },
  { id: "swing", title: "Swing trading", desc: "Short-term trend research", icon: ChartCandlestick },
  { id: "long_term", title: "Long-term", desc: "Business and valuation research", icon: TrendingUp },
  { id: "fundamental", title: "Fundamental", desc: "Financial health and valuation", icon: Building2 },
  { id: "technical", title: "Technical", desc: "Price, volume and indicators", icon: BarChart3 },
];

export default function HomePage() {
  const [section, setSection] = useState<ResearchType>("stock");
  const [mode, setMode] = useState("swing");
  const [subject, setSubject] = useState("");
  const [exchange, setExchange] = useState("NSE");
  const [capital, setCapital] = useState("100000");
  const [risk, setRisk] = useState("moderate");
  const [horizon, setHorizon] = useState("3-6 months");
  const [mfCategory, setMfCategory] = useState("Small Cap");
  const [mfStyle, setMfStyle] = useState("Compare funds in this category");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const sectionTitle = useMemo(() => ({ stock: "Stock research", mutual_fund: "Mutual fund research", sector: "Sector research", ipo: "IPO research", index: "Index research" }[section]), [section]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setSuccess("");
    if (!API_BASE) {
      setError("Research API URL is not configured. Add NEXT_PUBLIC_API_BASE_URL in Vercel Environment Variables and redeploy.");
      return;
    }
    setBusy(true);
    const payload = {
      research_type: section,
      mode: section === "mutual_fund" ? mfCategory : mode,
      symbol_or_name: subject.trim() || (section === "mutual_fund" ? mfCategory : ""),
      exchange: section === "stock" ? exchange : null,
      capital_inr: capital ? Number(capital) : null,
      risk_appetite: risk,
      investment_horizon: horizon,
      additional_notes: section === "mutual_fund" ? `${mfStyle}. ${notes}` : notes,
    };
    try {
      const response = await fetch(`${API_BASE}/api/v1/research`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!response.ok) {
        let message = `Request failed (${response.status})`;
        try { const data = await response.json(); message = data.detail || message; } catch { /* response may not be JSON */ }
        throw new Error(message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `${(subject.trim() || mfCategory).replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-research.pdf`;
      document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setSuccess("Your PDF report has been generated and downloaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <a href="#top" className="flex items-center gap-3 no-underline">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-white"><TrendingUp size={22}/></span>
            <span><strong className="block text-base tracking-tight text-ink">AI Financial Research</strong><span className="text-xs text-slate-500">Research with clarity</span></span>
          </a>
          <div className="hidden items-center gap-5 text-sm text-slate-600 md:flex"><a href="#research" className="hover:text-emerald-700">Research</a><a href="#how" className="hover:text-emerald-700">How it works</a><span className="rounded-full bg-emerald-50 px-3 py-1.5 font-medium text-emerald-700">PDF reports</span></div>
        </div>
      </header>

      <section id="top" className="relative overflow-hidden bg-ink text-white">
        <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-[1.15fr_.85fr] md:items-center md:py-20">
          <div><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-emerald-200"><ShieldCheck size={14}/> AI-assisted financial research</div>
            <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight md:text-5xl">Better research starts with the right questions.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">Explore stocks, trading styles, mutual funds and market sectors. Submit your research request and receive a structured PDF report.</p>
            <a href="#research" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-white shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-400">Start your research <ArrowRight size={17}/></a>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur">
            <div className="mb-5 flex items-center justify-between"><span className="text-sm font-semibold">Research desk</span><span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs text-emerald-200">Available 24/7</span></div>
            <div className="grid grid-cols-2 gap-3">
              {[{icon:Activity,title:"Intraday",sub:"Market setup"},{icon:ChartCandlestick,title:"Swing",sub:"Trend analysis"},{icon:TrendingUp,title:"Long-term",sub:"Fundamentals"},{icon:Wallet,title:"Mutual funds",sub:"Fund comparison"}].map((item) => <div key={item.title} className="rounded-xl border border-white/10 bg-slate-900/30 p-4"><item.icon className="mb-4 text-emerald-300" size={22}/><div className="font-semibold">{item.title}</div><div className="mt-1 text-xs text-slate-400">{item.sub}</div></div>)}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-white/5 p-3 text-xs text-slate-300"><FileText size={16} className="text-emerald-300"/> Structured research delivered as a PDF</div>
          </div>
        </div>
      </section>

      <section id="research" className="mx-auto max-w-7xl px-5 py-14">
        <div className="mb-8 max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">Research request</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">What would you like to research?</h2><p className="mt-3 text-sm leading-6 text-slate-600">Choose a research category, provide the details and generate your report.</p></div>
        <div className="grid gap-7 lg:grid-cols-[.72fr_1.28fr]">
          <aside className="space-y-2">
            {[{id:"stock" as const,title:"Stock market",desc:"Individual listed companies",icon:TrendingUp},{id:"mutual_fund" as const,title:"Mutual funds",desc:"Category and scheme research",icon:Wallet},{id:"sector" as const,title:"Sector research",desc:"Industry and sector outlook",icon:Building2},{id:"ipo" as const,title:"IPO research",desc:"New public issues",icon:BriefcaseBusiness},{id:"index" as const,title:"Index research",desc:"NIFTY, BANKNIFTY and more",icon:Landmark}].map((item) => <button type="button" key={item.id} onClick={() => {setSection(item.id); setError(""); setSuccess("");}} className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition ${section===item.id?"border-emerald-500 bg-emerald-50 shadow-sm":"border-slate-200 bg-white hover:border-slate-300"}`}><span className={`flex h-10 w-10 items-center justify-center rounded-lg ${section===item.id?"bg-emerald-600 text-white":"bg-slate-100 text-slate-600"}`}><item.icon size={19}/></span><span className="min-w-0 flex-1"><strong className="block text-sm text-ink">{item.title}</strong><span className="mt-1 block text-xs text-slate-500">{item.desc}</span></span>{section===item.id&&<CheckCircle2 size={18} className="text-emerald-600"/>}</button>)}
          </aside>

          <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-xl font-bold text-ink">{sectionTitle}</h3><p className="mt-1 text-xs text-slate-500">Complete the form to request a PDF report.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">No login required</span></div>
            {section === "stock" && <>
              <label className="mb-2 block text-sm font-semibold text-slate-700">Select research style</label>
              <div className="mb-6 grid gap-2 sm:grid-cols-2">{modes.map((m) => <button type="button" key={m.id} onClick={() => setMode(m.id)} className={`flex items-center gap-3 rounded-xl border p-3 text-left ${mode===m.id?"border-emerald-500 bg-emerald-50":"border-slate-200 hover:bg-slate-50"}`}><m.icon size={19} className={mode===m.id?"text-emerald-700":"text-slate-500"}/><span><strong className="block text-xs text-ink">{m.title}</strong><span className="text-[11px] text-slate-500">{m.desc}</span></span></button>)}</div>
            </>}
            {section === "mutual_fund" && <div className="mb-5 grid gap-4 sm:grid-cols-2"><div><label className="mb-2 block text-sm font-semibold">Fund category</label><select value={mfCategory} onChange={e=>setMfCategory(e.target.value)} className="field"><option>Large Cap</option><option>Mid Cap</option><option>Small Cap</option><option>Flexi Cap</option><option>Multi Cap</option><option>Large & Mid Cap</option><option>ELSS</option><option>Index Funds</option><option>Sectoral / Thematic</option><option>Debt Funds</option><option>Hybrid Funds</option><option>Other</option></select></div><div><label className="mb-2 block text-sm font-semibold">Research preference</label><select value={mfStyle} onChange={e=>setMfStyle(e.target.value)} className="field"><option>Compare funds in this category</option><option>Analyze a specific mutual fund</option><option>Find leading funds by performance and quality</option></select></div></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="mb-2 block text-sm font-semibold text-slate-700">{section==="stock"?"Stock name or symbol":section==="mutual_fund"?"Mutual fund scheme (or leave category-wide)":section==="sector"?"Sector or industry":section==="ipo"?"IPO name":"Index name"}</label><div className="relative">
                  {!subject.trim() && (
                    <Search
                      size={17}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  )}
                  <input
                    required={section !== "mutual_fund" || mfStyle === "Analyze a specific mutual fund"}
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder={section === "stock" ? "e.g. RELIANCE, TCS, HDFCBANK" : "Enter name or research subject"}
                    className={`field ${subject.trim() ? "pl-3" : "pl-10"}`}
                  />
                </div></div>
              {section === "stock" && <div><label className="mb-2 block text-sm font-semibold">Exchange</label><select value={exchange} onChange={e=>setExchange(e.target.value)} className="field"><option>NSE</option><option>BSE</option></select></div>}
              <div><label className="mb-2 block text-sm font-semibold">Capital / investment amount (₹)</label><input type="number" min="0" value={capital} onChange={e=>setCapital(e.target.value)} className="field" placeholder="100000"/></div>
              <div><label className="mb-2 block text-sm font-semibold">Risk appetite</label><select value={risk} onChange={e=>setRisk(e.target.value)} className="field"><option value="low">Low</option><option value="moderate">Moderate</option><option value="high">High</option></select></div>
              <div><label className="mb-2 block text-sm font-semibold">Research horizon</label><select value={horizon} onChange={e=>setHorizon(e.target.value)} className="field"><option>Intraday</option><option>2-8 weeks</option><option>3-6 months</option><option>1-3 years</option><option>3-5 years</option><option>5+ years</option></select></div>
              <div className="sm:col-span-2"><label className="mb-2 block text-sm font-semibold">Additional research instructions (optional)</label><textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3} maxLength={1500} className="field resize-y" placeholder="Any specific factors, comparisons or questions you want included?"/></div>
            </div>
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>Research data notice:</strong> Live NSE/BSE prices, fund NAVs and verified financial data are not connected in this starter version. Reports must not be used as live trading instructions.</div>
            {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            {success && <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}
            <button disabled={busy || (section!=="mutual_fund"&&subject.trim().length<2) || (section==="mutual_fund"&&mfStyle==="Analyze a specific mutual fund"&&subject.trim().length<2)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">{busy?<><Loader2 size={17} className="animate-spin"/> Researching and creating PDF...</>:<>Generate research PDF <Download size={17}/></>}</button>
            <p className="mt-3 text-center text-[11px] text-slate-500">Your report downloads directly. No account required.</p>
          </form>
        </div>
      </section>

      <section id="how" className="border-y border-slate-200 bg-white"><div className="mx-auto max-w-7xl px-5 py-12"><h2 className="text-2xl font-bold text-ink">How it works</h2><div className="mt-7 grid gap-5 md:grid-cols-4">{[{n:"01",t:"Choose",d:"Select stock, mutual fund or another research category."},{n:"02",t:"Submit",d:"Enter your requirements and research preferences."},{n:"03",t:"Analyze",d:"Backend prepares a structured AI-assisted research report."},{n:"04",t:"Download",d:"Receive the completed report as a PDF file."}].map(x=><div key={x.n} className="rounded-xl bg-slate-50 p-5"><span className="text-sm font-bold text-emerald-700">{x.n}</span><h3 className="mt-3 font-bold text-ink">{x.t}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{x.d}</p></div>)}</div></div></section>
      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-xs text-slate-500 md:flex-row md:items-center md:justify-between"><span>© {new Date().getFullYear()} AI Financial Research</span><span>For research and educational purposes. Not a substitute for regulated investment advice.</span></footer>
      <style jsx global>{`.field{width:100%;border:1px solid #cbd5e1;border-radius:10px;background:#fff;padding:11px 12px;font-size:14px;color:#102a43;outline:none}.field:focus{border-color:#059669;box-shadow:0 0 0 3px rgba(16,185,129,.12)}.field::placeholder{color:#94a3b8}`}</style>
    </main>
  );
}
