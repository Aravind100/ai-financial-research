"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, BarChart3, Building2, CheckCircle2, Download, FileText, Filter, Loader2, PieChart, ShieldCheck, TrendingUp, Wallet } from "lucide-react";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || (process.env.NODE_ENV === "development" ? "http://localhost:8000" : "")).replace(/\/+$/, "");
type Tab = "stocks" | "sectors" | "mutual_funds";

const caps = ["Large Cap", "Mid Cap", "Small Cap", "Micro Cap"];
const sectors = ["Banking & Finance","IT & Technology","Pharmaceuticals","Healthcare","Automobile","Capital Goods","Defence","Infrastructure","Power & Energy","FMCG","Chemicals","Real Estate","Telecom","Metals & Mining","Renewable Energy","Oil & Gas","Consumer Durables"];
const industries = ["Private Banks","Public Sector Banks","NBFC","Insurance","Software","IT Services","Pharma","Hospitals","Diagnostics","Auto OEM","Auto Ancillaries","Engineering","Defence Manufacturing","Cement","Power Generation","Transmission","Renewables","Specialty Chemicals","Capital Markets","Other"];
const fundCats = ["Large Cap","Large & Mid Cap","Mid Cap","Small Cap","Flexi Cap","Multi Cap","Focused Fund","Value Fund","Contra Fund","Dividend Yield Fund","ELSS","Sectoral Fund","Thematic Fund","Index Fund","ETF","Aggressive Hybrid","Balanced Advantage","Equity Savings","Short Duration","Corporate Bond","Dynamic Bond","Gilt","Liquid","International Fund","Fund of Funds"];

const stockWeights = [["Revenue and EPS growth",20],["ROE and ROCE",15],["FII and DII holding trend",15],["Business quality and visibility",15],["Debt and cash-flow quality",10],["Valuation attractiveness",10],["Promoter holding and governance",10],["Industry growth outlook",5]] as const;
const fundWeights = [["Rolling-return consistency",20],["Benchmark-relative performance",15],["Risk-adjusted returns",15],["Downside protection",10],["Fund-manager tenure",10],["Portfolio quality",10],["Expense ratio",5],["AUM and liquidity",5],["Portfolio concentration and overlap",5],["Strategy consistency",5]] as const;

function MultiSelect({label, options, value, onChange}: {label:string;options:string[];value:string[];onChange:(v:string[])=>void}) {
  const [open,setOpen] = useState(false);
  const all = value.length === options.length;
  const toggle = (v:string) => onChange(value.includes(v) ? value.filter(x=>x!==v) : [...value,v]);
  return <div className="relative">
    <label className="mb-2 block text-sm font-semibold text-slate-700">{label}</label>
    <button type="button" onClick={()=>setOpen(!open)} className="field flex w-full items-center justify-between gap-2 text-left">
      <span className="truncate">{value.length ? `${value.length} selected: ${value.slice(0,2).join(", ")}${value.length>2?` +${value.length-2}`:""}` : "Select one or more"}</span><Filter size={16}/>
    </button>
    {open && <div className="absolute z-30 mt-2 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
      <div className="mb-2 flex justify-between border-b pb-2"><button type="button" className="text-xs font-semibold text-emerald-700" onClick={()=>onChange(all?[]:[...options])}>{all?"Clear all":"Select all"}</button><button type="button" className="text-xs text-slate-500" onClick={()=>setOpen(false)}>Done</button></div>
      <div className="grid gap-2 sm:grid-cols-2">{options.map(x=><label key={x} className="flex items-center gap-2 rounded p-1.5 text-sm hover:bg-slate-50"><input type="checkbox" checked={value.includes(x)} onChange={()=>toggle(x)} className="accent-emerald-600"/>{x}</label>)}</div>
    </div>}
    {!!value.length && <div className="mt-2 flex flex-wrap gap-1.5">{value.map(x=><button type="button" key={x} onClick={()=>toggle(x)} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800">{x} ×</button>)}</div>}
  </div>;
}

function Weights({title,items}:{title:string;items:readonly (readonly [string,number])[]}) {
  return <details className="rounded-xl border border-slate-200 bg-slate-50 p-4"><summary className="cursor-pointer text-sm font-semibold text-slate-800">{title}</summary><div className="mt-3 grid gap-2 sm:grid-cols-2">{items.map(([n,w])=><div key={n} className="flex justify-between gap-3 text-xs text-slate-600"><span>{n}</span><b>{w}%</b></div>)}</div><p className="mt-3 text-xs text-slate-500">Proposed scoring weights. Missing data must be disclosed, never estimated or invented.</p></details>;
}

export default function AIScreenerPage() {
  const [tab,setTab] = useState<Tab>("stocks");
  const [marketCaps,setMarketCaps] = useState(["Large Cap","Mid Cap"]);
  const [stockSectors,setStockSectors] = useState<string[]>([]);
  const [selectedSectors,setSelectedSectors] = useState<string[]>([]);
  const [selectedIndustries,setSelectedIndustries] = useState<string[]>([]);
  const [categories,setCategories] = useState(["Large Cap","Large & Mid Cap"]);
  const [exchange,setExchange] = useState("Both NSE and BSE");
  const [style,setStyle] = useState("Quality + Growth");
  const [risk,setRisk] = useState("Moderate");
  const [horizon,setHorizon] = useState("3–5 years");
  const [fundPlan,setFundPlan] = useState("Separate Direct and Regular comparisons");
  const [fundOption,setFundOption] = useState("Growth");
  const [notes,setNotes] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");

  const config = {
    stocks:{title:"AI Stock Screener",desc:"Find five quality companies using financial strength, institutional ownership, valuation and business visibility.",url:"/api/v1/screener/stocks"},
    sectors:{title:"Sector & Industry Screener",desc:"Compare selected sectors and industries, then identify leading companies using verified fundamentals.",url:"/api/v1/screener/sectors"},
    mutual_funds:{title:"AI Mutual Fund Screener",desc:"Compare schemes within selected categories using rolling returns, risk, portfolio quality and consistency.",url:"/api/v1/screener/mutual-funds"}
  }[tab];

  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setSuccess("");
    if (!API_BASE) {setError("API URL is not configured. Add NEXT_PUBLIC_API_BASE_URL in Vercel and redeploy.");return;}
    if ((tab==="stocks"||tab==="sectors") && !marketCaps.length) {setError("Select at least one market-cap category.");return;}
    if (tab==="stocks" && !marketCaps.length) return;
    if (tab==="sectors" && !selectedSectors.length && !selectedIndustries.length) {setError("Select at least one sector or industry.");return;}
    if (tab==="mutual_funds" && !categories.length) {setError("Select at least one mutual fund category.");return;}

    const payload = tab==="stocks" ? {
      exchange, market_caps:marketCaps, sectors:stockSectors, investment_style:style,
      risk_appetite:risk, investment_horizon:horizon, result_limit:5, additional_notes:notes,
      scoring_weights:Object.fromEntries(stockWeights)
    } : tab==="sectors" ? {
      sectors:selectedSectors, industries:selectedIndustries, market_caps:marketCaps,
      exchange, investment_style:style, risk_appetite:risk, result_limit:5,
      additional_notes:notes, scoring_weights:Object.fromEntries(stockWeights)
    } : {
      categories, plan_comparison:fundPlan, option_type:fundOption,
      risk_appetite:risk, result_limit_per_category:3, additional_notes:notes,
      scoring_weights:Object.fromEntries(fundWeights)
    };

    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}${config.url}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      if (!res.ok) {let msg=`Request failed (${res.status}).`;try{const d=await res.json();msg=d.detail||msg;}catch{}throw new Error(msg);}
      const blob = await res.blob();
      if (blob.type && !blob.type.includes("pdf")) throw new Error("The screener API did not return a PDF.");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");a.href=url;a.download=`ai-${tab.replace("_","-")}-screener-report.pdf`;
      document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1500);
      setSuccess("Your screener PDF has been generated and downloaded.");
    } catch(err) {setError(err instanceof Error?err.message:"Unable to generate report.");}
    finally {setBusy(false);}
  }

  return <main className="min-h-screen bg-slate-50">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
      <a href="/" className="flex items-center gap-3 no-underline"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#102A43] text-white"><TrendingUp size={22}/></span><span><strong className="block text-base text-[#102A43]">AI Financial Research</strong><span className="text-xs text-slate-500">Research with clarity</span></span></a>
      <a href="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700"><ArrowLeft size={16}/> Back to research</a>
    </div></header>
    <section className="bg-[#102A43] text-white"><div className="mx-auto max-w-7xl px-5 py-12 md:py-16">
      <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-emerald-200"><ShieldCheck size={14}/> AI-assisted quantitative screening</div>
      <h1 className="mt-5 text-3xl font-bold tracking-tight md:text-5xl">AI Investment Screener</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 md:text-base">Screen Indian equities and mutual funds using transparent scoring frameworks. Download detailed PDF research reports without creating an account.</p>
    </div></section>
    <section className="mx-auto max-w-7xl px-5 py-10">
      <div className="mb-7 grid gap-3 md:grid-cols-3">{([
        ["stocks",TrendingUp,"Stock Screener","Top five quality stocks"],
        ["sectors",Building2,"Sector & Industry","Find leading businesses"],
        ["mutual_funds",Wallet,"Mutual Fund Screener","Top three schemes per category"]
      ] as const).map(([id,Icon,title,sub])=><button type="button" key={id} onClick={()=>{setTab(id);setError("");setSuccess("");}} className={`flex items-center gap-3 rounded-2xl border p-4 text-left ${tab===id?"border-emerald-500 bg-emerald-50 shadow-sm":"border-slate-200 bg-white hover:border-slate-300"}`}><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tab===id?"bg-emerald-600 text-white":"bg-slate-100 text-slate-600"}`}><Icon size={21}/></span><span className="min-w-0 flex-1"><b className="block text-sm text-[#102A43]">{title}</b><span className="mt-1 block text-xs text-slate-500">{sub}</span></span>{tab===id&&<CheckCircle2 className="text-emerald-600" size={18}/>}</button>)}</div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-[#102A43]">{config.title}</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{config.desc}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">No login required</span></div>
          {tab==="stocks"&&<div className="grid gap-5">
            <MultiSelect label="Market-cap categories" options={caps} value={marketCaps} onChange={setMarketCaps}/>
            <MultiSelect label="Sectors (optional)" options={sectors} value={stockSectors} onChange={setStockSectors}/>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="mb-2 block text-sm font-semibold">Exchange universe</label><select className="field" value={exchange} onChange={e=>setExchange(e.target.value)}><option>Both NSE and BSE</option><option>NSE only</option><option>BSE only</option></select></div>
              <div><label className="mb-2 block text-sm font-semibold">Investment style</label><select className="field" value={style} onChange={e=>setStyle(e.target.value)}><option>Quality + Growth</option><option>Growth at reasonable price</option><option>Value + Quality</option><option>Momentum + Fundamentals</option><option>Dividend + Quality</option></select></div>
              <div><label className="mb-2 block text-sm font-semibold">Risk appetite</label><select className="field" value={risk} onChange={e=>setRisk(e.target.value)}><option>Low</option><option>Moderate</option><option>High</option></select></div>
              <div><label className="mb-2 block text-sm font-semibold">Investment horizon</label><select className="field" value={horizon} onChange={e=>setHorizon(e.target.value)}><option>1–3 years</option><option>3–5 years</option><option>5+ years</option></select></div>
            </div><Weights title="Stock scoring methodology (100%)" items={stockWeights}/>
          </div>}
          {tab==="sectors"&&<div className="grid gap-5">
            <MultiSelect label="Select sectors" options={sectors} value={selectedSectors} onChange={setSelectedSectors}/>
            <MultiSelect label="Select industries" options={industries} value={selectedIndustries} onChange={setSelectedIndustries}/>
            <MultiSelect label="Market-cap categories" options={caps} value={marketCaps} onChange={setMarketCaps}/>
            <div className="grid gap-4 sm:grid-cols-2"><div><label className="mb-2 block text-sm font-semibold">Exchange universe</label><select className="field" value={exchange} onChange={e=>setExchange(e.target.value)}><option>Both NSE and BSE</option><option>NSE only</option><option>BSE only</option></select></div><div><label className="mb-2 block text-sm font-semibold">Research style</label><select className="field" value={style} onChange={e=>setStyle(e.target.value)}><option>Quality + Growth</option><option>Growth at reasonable price</option><option>Value + Quality</option><option>Momentum + Fundamentals</option></select></div></div>
            <Weights title="Company scoring methodology (100%)" items={stockWeights}/>
          </div>}
          {tab==="mutual_funds"&&<div className="grid gap-5">
            <MultiSelect label="Mutual fund categories" options={fundCats} value={categories} onChange={setCategories}/>
            <div className="grid gap-4 sm:grid-cols-2"><div><label className="mb-2 block text-sm font-semibold">Plan comparison</label><select className="field" value={fundPlan} onChange={e=>setFundPlan(e.target.value)}><option>Separate Direct and Regular comparisons</option><option>Direct plans only</option><option>Regular plans only</option></select></div><div><label className="mb-2 block text-sm font-semibold">Option</label><select className="field" value={fundOption} onChange={e=>setFundOption(e.target.value)}><option>Growth</option><option>IDCW</option></select></div></div>
            <Weights title="Mutual fund scoring methodology (100%)" items={fundWeights}/>
          </div>}
          <div className="mt-5"><label className="mb-2 block text-sm font-semibold">Additional research instructions (optional)</label><textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3} maxLength={1500} className="field resize-y" placeholder="Any exclusions, comparisons or research requirements?"/></div>
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><b>Data integrity notice:</b> Rankings must use verified, dated financial and market data. EPS, ROE, ROCE, FII/DII holdings, NAVs, returns and valuation figures must never be invented. Missing data must be disclosed in the PDF.</div>
          {error&&<div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {success&&<div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}
          <button disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy?<><Loader2 size={17} className="animate-spin"/> Screening and preparing PDF...</>:<>Generate screener PDF <Download size={17}/></>}</button>
          <p className="mt-3 text-center text-[11px] text-slate-500">Your report downloads directly. No account required.</p>
        </form>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2 text-sm font-bold text-[#102A43]"><BarChart3 size={18} className="text-emerald-600"/> Analysis parameters</div><ul className="mt-4 space-y-3 text-sm text-slate-600">{(tab==="mutual_funds"?["Rolling returns and benchmark performance","Sharpe, Sortino and volatility","Maximum drawdown and downside risk","Portfolio quality and concentration","Expense ratio and fund-manager tenure"]:["Revenue, profit and EPS growth","ROE, ROCE and cash-flow quality","FII/DII ownership trends","Promoter holding and governance","Valuation and business visibility"]).map(x=><li key={x} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600"/>{x}</li>)}</ul></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2 text-sm font-bold text-[#102A43]"><FileText size={18} className="text-emerald-600"/> PDF report includes</div><ul className="mt-4 space-y-2 text-sm text-slate-600"><li>• Ranked shortlist and scoring breakdown</li><li>• Business/fund quality analysis</li><li>• Strengths and risk factors</li><li>• Data dates and source references</li><li>• Methodology and limitations</li></ul></div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5"><div className="flex items-center gap-2 text-sm font-bold text-emerald-900"><PieChart size={18}/> Ranking policy</div><p className="mt-2 text-xs leading-5 text-emerald-900">High institutional ownership alone does not qualify a stock. Past mutual fund performance does not guarantee future returns. Only sufficiently verified data should be ranked.</p></div>
        </aside>
      </div>
    </section>
    <footer className="mx-auto max-w-7xl px-5 py-8 text-xs leading-5 text-slate-500">AI Financial Research · Informational research, not personalized investment advice. Verify current data and applicable regulatory disclosures before relying on any report.</footer>
    <style jsx global>{`.field{width:100%;border:1px solid #cbd5e1;border-radius:10px;background:#fff;padding:11px 12px;font-size:14px;color:#102a43;outline:none}.field:focus{border-color:#059669;box-shadow:0 0 0 3px rgba(16,185,129,.12)}.field::placeholder{color:#94a3b8}`}</style>
  </main>;
}
