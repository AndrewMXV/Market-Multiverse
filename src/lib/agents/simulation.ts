import type {
  AgentId,
  AgentResult,
  Evidence,
  FinalReport,
  MarketImpact,
  Recommendation,
  Scenario,
  AssetClass,
} from "./types";

// ── Deterministic, query-aware simulation engine ─────────────────────────────
// Produces believable, internally-consistent world outputs (and a full report
// with a recommendation + three scenarios) with zero network calls, so the
// entire cinematic demo runs offline. Seeded by the exact query so each run is
// reproducible yet distinct.

interface Profile {
  archetype: string;
  subject: string; // display name of what's analyzed
  asset: string; // primary asset label
  cls: AssetClass;
  isCompany: boolean;
  bull: number; // -100..100 directional bias
  risk: number; // 0..100
  fear: number; // 0..100 (low = fear)
  usd: number;
  gold: number;
  oil: number;
}

interface Ticker {
  name: string;
  asset: string;
  cls: AssetClass;
  lean: number; // baseline directional lean
}

const TICKERS: Record<string, Ticker> = {
  nvidia: { name: "NVIDIA", asset: "NVDA", cls: "equities", lean: 34 },
  nvda: { name: "NVIDIA", asset: "NVDA", cls: "equities", lean: 34 },
  tesla: { name: "Tesla", asset: "TSLA", cls: "equities", lean: 6 },
  tsla: { name: "Tesla", asset: "TSLA", cls: "equities", lean: 6 },
  apple: { name: "Apple", asset: "AAPL", cls: "equities", lean: 18 },
  aapl: { name: "Apple", asset: "AAPL", cls: "equities", lean: 18 },
  microsoft: { name: "Microsoft", asset: "MSFT", cls: "equities", lean: 24 },
  msft: { name: "Microsoft", asset: "MSFT", cls: "equities", lean: 24 },
  amazon: { name: "Amazon", asset: "AMZN", cls: "equities", lean: 20 },
  amzn: { name: "Amazon", asset: "AMZN", cls: "equities", lean: 20 },
  google: { name: "Alphabet", asset: "GOOGL", cls: "equities", lean: 16 },
  alphabet: { name: "Alphabet", asset: "GOOGL", cls: "equities", lean: 16 },
  meta: { name: "Meta", asset: "META", cls: "equities", lean: 14 },
  amd: { name: "AMD", asset: "AMD", cls: "equities", lean: 22 },
  bitcoin: { name: "Bitcoin", asset: "BTC", cls: "crypto", lean: 20 },
  btc: { name: "Bitcoin", asset: "BTC", cls: "crypto", lean: 20 },
  ethereum: { name: "Ethereum", asset: "ETH", cls: "crypto", lean: 12 },
  eth: { name: "Ethereum", asset: "ETH", cls: "crypto", lean: 12 },
  solana: { name: "Solana", asset: "SOL", cls: "crypto", lean: 8 },
  sol: { name: "Solana", asset: "SOL", cls: "crypto", lean: 8 },
};

function detect(query: string): Profile {
  const q = query.toLowerCase();

  // company / ticker?
  let ticker: Ticker | null = null;
  for (const key of Object.keys(TICKERS)) {
    if (new RegExp(`\\b${key}\\b`).test(q)) {
      ticker = TICKERS[key];
      break;
    }
  }

  let archetype = "generic";
  let bull = -12;
  let risk = 48;
  let fear = 40;
  let usd = 8;
  let gold = 8;
  let oil = 4;

  if (ticker) {
    archetype = ticker.cls === "crypto" ? "crypto-asset" : "company";
    bull = ticker.lean;
    risk = 42;
    fear = 50;
  }

  // event overrides / nudges
  if (/(rate cut|cut rates|cuts rates|dovish|ease|easing|qe)/.test(q)) {
    archetype = "ratecut";
    bull += 30;
    risk = 40;
    fear = 58;
    usd = -22;
    gold = 18;
  }
  if (/(rate hike|raises rates|raise rates|hike|tighten|hawkish)/.test(q)) {
    archetype = "ratehike";
    bull -= 34;
    risk = 62;
    fear = 28;
    usd = 34;
    gold = -10;
  }
  if (/(war|invade|invasion|taiwan|conflict|geopolit|attack|sanction|military)/.test(q)) {
    archetype = "geopolitical";
    bull -= 46;
    risk = 84;
    fear = 14;
    usd = 30;
    gold = 50;
    oil = 56;
  }
  if (/(oil|opec|crude|\$1\d0|hormuz|barrel|energy crisis)/.test(q)) {
    archetype = "oilshock";
    bull -= 22;
    risk = Math.max(risk, 66);
    oil = 62;
    gold = 28;
  }
  if (/(ban|revoke|hack|exploit|collapse|fraud|delist)/.test(q)) {
    bull -= 30;
    risk += 12;
    fear -= 12;
  }
  if (/(miss|misses|cuts guidance|downgrade|recall|lawsuit|probe)/.test(q)) {
    bull -= 26;
    risk += 8;
  }
  if (/(beat|beats|record|surge|approval|breakthrough|upgrade|raises guidance)/.test(q)) {
    bull += 24;
    fear += 8;
  }
  if (/(ai|artificial intelligence|datacenter|chips|semiconductor)/.test(q) && bull < 60) bull += 10;

  bull = Math.max(-100, Math.min(100, bull));
  risk = Math.max(0, Math.min(100, risk));
  fear = Math.max(1, Math.min(99, fear));

  const subject = ticker
    ? ticker.name
    : /fed|rate/.test(q)
    ? "Fed policy shift"
    : /oil/.test(q)
    ? "an oil supply shock"
    : /taiwan|war|conflict/.test(q)
    ? "a geopolitical conflict"
    : query.replace(/[?.]+$/, "").slice(0, 48);

  return {
    archetype,
    subject,
    asset: ticker?.asset ?? (archetype === "crypto-asset" ? "BTC" : "S&P 500"),
    cls: ticker?.cls ?? "equities",
    isCompany: !!ticker,
    bull,
    risk,
    fear,
    usd,
    gold,
    oil,
  };
}

const round = (n: number) => Math.round(n);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function seeded(str: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mk(
  asset: string,
  cls: AssetClass,
  magnitude: number,
  rng: () => number,
  reasoning: string
): MarketImpact {
  const m = clamp(magnitude, -100, 100);
  return {
    asset,
    assetClass: cls,
    direction: m > 6 ? "up" : m < -6 ? "down" : "flat",
    magnitude: round(m),
    confidence: clamp(0.55 + rng() * 0.4, 0, 1),
    volatility: clamp(round(35 + Math.abs(m) * 0.5 + rng() * 20), 0, 100),
    reasoning,
  };
}

export function buildSimResult(agent: AgentId, query: string, hasImages: boolean): AgentResult {
  const p = detect(query);
  const rng = seeded(query + "::" + agent);
  const j = (n: number) => n + (rng() - 0.5) * 12;
  const bullish = p.bull > 5;

  const r: AgentResult = {
    agent,
    summary: "",
    reasoning: "",
    confidence: clamp(0.62 + rng() * 0.32, 0, 1),
    keyPoints: [],
    marketImpacts: [],
    messages: [],
    evidenceFor: [],
    evidenceAgainst: [],
    metrics: {},
  };

  switch (agent) {
    case "news":
      r.summary = `News flow on ${p.subject} skews ${bullish ? "constructive" : "cautious"}; headline volume elevated.`;
      r.reasoning = `Scanning the wires on ${p.subject}, the dominant narrative is ${
        bullish ? "constructive — momentum, catalysts and upgrades lead the flow" : "defensive, with risk and downgrade headlines setting the tone"
      }. Headline volume is elevated, which tends to amplify short-term moves. I'm flagging the most affected names to Risk and the CIO.`;
      r.keyPoints = [`${bullish ? "Constructive" : "Cautious"} narrative dominant`, "Headline volume elevated", "Catalyst risk into events"];
      r.metrics = { Importance: round(clamp(55 + p.risk * 0.3 + rng() * 10, 0, 100)), Tone: bullish ? "positive" : "negative" };
      r.evidenceFor = bullish ? ["Upgrade/positive-catalyst headlines dominate"] : [];
      r.evidenceAgainst = bullish ? [] : ["Risk-off headlines and downgrades cluster"];
      r.messages = [{ from: "news", to: "risk", content: "Headline intensity is high — weight event risk.", kind: "note" }];
      break;

    case "social":
      r.summary = `Social sentiment ${bullish ? "leans bullish" : "turns bearish"}; ${p.fear < 30 ? "retail capitulating" : "crowd engaged"}.`;
      r.reasoning = `Across X, Reddit and the forums the crowd is ${
        bullish ? "leaning bullish, with trending threads chasing the move" : "souring, and the tone is risk-off"
      }. ${p.fear < 25 ? "I see capitulation language, which is often a contrarian tell" : "Positioning chatter looks one-sided"}. Social confidence is moderate — sentiment is a fast but noisy signal, so I'm passing it to Risk and the Devil's Advocate to pressure-test.`;
      r.keyPoints = [`Crowd ${bullish ? "bullish" : "bearish"}`, `Fear/Greed ${round(p.fear)}`, "Sentiment one-sided"];
      r.metrics = { Sentiment: `${p.bull > 0 ? "+" : ""}${(p.bull / 100).toFixed(2)}`, "Fear/Greed": round(p.fear) };
      r.evidenceFor = bullish ? ["Retail engagement and bullish trend chasing"] : [];
      r.evidenceAgainst = bullish ? ["Crowded bullish positioning risks a squeeze"] : ["Negative social momentum feeds selling"];
      break;

    case "vision":
      r.summary = hasImages
        ? `Charts/slides analyzed: ${bullish ? "constructive structure, levels holding" : "breakdown below support"}.`
        : "No media attached — proceeding on the text request alone.";
      r.reasoning = hasImages
        ? `I parsed the uploaded charts and slides directly. Price action shows ${
            bullish ? "a constructive structure — higher lows and momentum building into resistance" : "a breakdown below a key support shelf on rising volume"
          }. The infographic/slide numbers corroborate the read. Sharing detected levels with Market Data and the Devil's Advocate.`
        : "No images were provided this run, so there's nothing to analyze visually. Downstream worlds should rely on the textual request. I'll stay neutral on market impacts.";
      r.keyPoints = hasImages
        ? [bullish ? "Constructive chart structure" : "Support breakdown on volume", "Key levels flagged", "Slide numbers corroborate"]
        : ["No visual media supplied", "Text-only analysis"];
      r.metrics = { Sources: hasImages ? "charts + slides" : "none", Signal: hasImages ? (bullish ? "bullish" : "bearish") : "n/a" };
      if (hasImages) {
        r.evidenceFor = bullish ? ["Chart structure constructive (higher lows)"] : [];
        r.evidenceAgainst = bullish ? [] : ["Chart broke key support on volume"];
        r.messages = [{ from: "vision", to: "marketdata", content: "Confirm the level I flagged on volume.", kind: "question" }];
      }
      break;

    case "video":
      r.summary = `Management tone reads ${bullish ? "confident" : "defensive"} on recent calls/interviews.`;
      r.reasoning = `Reasoning over the likely earnings-call and interview messaging around ${p.subject}, management tone comes across ${
        bullish ? "confident and forward-leaning, emphasizing demand and execution" : "defensive, hedging guidance and leaning on cost discipline"
      }. ${p.isCompany ? "Body language and emphasis matter as much as the words here. " : ""}I'd weight this as a soft signal and pass the tone read to the CIO.`;
      r.keyPoints = [`Tone: ${bullish ? "confident" : "defensive"}`, "Emphasis on " + (bullish ? "demand/execution" : "cost/risk"), "Soft but corroborating signal"];
      r.metrics = { Tone: bullish ? "confident" : "defensive", "Conf.": `${round(clamp(50 + p.bull * 0.3, 5, 95))}%` };
      r.evidenceFor = bullish ? ["Confident management tone on calls"] : [];
      r.evidenceAgainst = bullish ? [] : ["Defensive, hedged management messaging"];
      break;

    case "filings":
      r.summary = p.isCompany
        ? `Filings: ${bullish ? "improving fundamentals" : "rising risk disclosures"}, watch the risk factors.`
        : "Filings context limited for a macro event; focusing on exposed issuers.";
      r.reasoning = p.isCompany
        ? `Reading the 10-K/10-Q risk factors and the latest 8-Ks for ${p.subject}, the financial highlights are ${
            bullish ? "improving — margins and guidance trending the right way" : "mixed, with growth decelerating"
          }. The notable change vs prior filings is ${bullish ? "an upgraded outlook and lighter risk language" : "expanded risk-factor language and softer forward commentary"}. Sharing the key risks with Risk World.`
        : `For a macro event like ${p.subject} there's no single filing, so I'm scanning the most exposed issuers' disclosures for concentration and covenant risk. Passing exposure notes to Risk.`;
      r.keyPoints = p.isCompany
        ? [bullish ? "Margins/guidance improving" : "Growth decelerating", bullish ? "Lighter risk language" : "Expanded risk factors", "Balance-sheet watch"]
        : ["Issuer exposure mapped", "Covenant/concentration risk", "No single filing"];
      r.metrics = { "10-K risk": bullish ? "lower" : "elevated", Change: bullish ? "improving" : "deteriorating" };
      r.evidenceFor = bullish ? ["Improving margins & upgraded outlook in filings"] : [];
      r.evidenceAgainst = bullish ? [] : ["Expanded risk-factor language vs prior filings"];
      r.messages = [{ from: "filings", to: "risk", content: "Logging the key disclosed risks for your model.", kind: "note" }];
      break;

    case "macro":
      r.summary =
        p.archetype === "ratecut"
          ? "Dovish pivot — easier financial conditions support risk assets."
          : p.archetype === "ratehike"
          ? "Hawkish path — tighter conditions pressure valuations."
          : `Macro backdrop ${bullish ? "supportive" : "a headwind"} for ${p.subject}.`;
      r.reasoning = `My macro read is ${
        p.archetype === "ratecut"
          ? "a dovish pivot: easier policy, falling real rates and looser financial conditions, which is a tailwind for duration and risk assets"
          : p.archetype === "ratehike"
          ? "a hawkish, higher-for-longer path that lifts real rates and compresses valuations"
          : p.archetype === "geopolitical"
          ? "a stagflationary impulse — supply-side inflation colliding with a growth scare"
          : bullish
          ? "a soft-landing backdrop that supports risk-taking"
          : "a late-cycle backdrop where growth risk is rising"
      }. I'm feeding the rate path to Market Data and the growth read to Risk.`;
      r.keyPoints = [
        p.archetype === "ratecut" ? "Financial conditions easing" : p.archetype === "ratehike" ? "Real rates higher" : bullish ? "Soft-landing odds rising" : "Growth risk rising",
        "Credit spreads " + (p.risk > 60 ? "widening" : "contained"),
        "Rate path is the swing factor",
      ];
      r.metrics = { "Rate path": p.archetype === "ratecut" ? "↓ cuts" : p.archetype === "ratehike" ? "↑ higher-for-longer" : "data-dependent", "10Y": `${p.usd > 0 ? "+" : ""}${round(p.usd * 0.6)}bp` };
      r.marketImpacts = [
        mk("US 10Y Treasury", "bonds", -p.usd * 0.6 + j(0), rng, "Rate-path repricing"),
        mk("EUR/USD", "forex", -p.usd * 0.5 + j(0), rng, p.usd > 0 ? "Dollar strength" : "Dollar softness"),
      ];
      r.evidenceFor = p.archetype === "ratecut" || bullish ? ["Macro backdrop supports risk appetite"] : [];
      r.evidenceAgainst = p.archetype === "ratehike" || !bullish ? ["Tighter/late-cycle macro is a valuation headwind"] : [];
      r.messages = [{ from: "macro", to: "marketdata", content: `Rate path ${p.usd > 0 ? "higher" : "lower"} — factor into structure.`, kind: "note" }];
      break;

    case "marketdata":
      r.summary = `${p.asset} structure ${bullish ? "constructive" : "fragile"}; momentum ${bullish ? "positive" : "negative"}, breadth ${p.risk > 60 ? "weak" : "ok"}.`;
      r.reasoning = `Taking Macro's ${p.usd > 0 ? "higher-rate" : "easier"} read into the tape, the market structure for ${p.asset} looks ${
        bullish ? "constructive — price above key moving averages, momentum positive and rotation favorable" : "fragile, with momentum rolling over and breadth deteriorating"
      }. Volatility is ${p.risk > 60 ? "rising" : "contained"}. I'm flagging the key technical levels to Crypto and Risk.`;
      r.keyPoints = [`Trend ${bullish ? "up" : "down"}`, `Momentum ${bullish ? "+" : "−"}`, `Breadth ${p.risk > 60 ? "weak" : "neutral"}`];
      r.metrics = { Trend: bullish ? "↑" : "↓", RSI: round(clamp(50 + p.bull * 0.3, 10, 90)), Vol: p.risk > 60 ? "rising" : "calm" };
      r.marketImpacts = [
        mk(p.cls === "equities" ? "S&P 500" : "Nasdaq 100", "equities", p.bull * 0.7 + j(0), rng, "Broad market structure"),
        mk(p.isCompany && p.cls === "equities" ? p.asset : "Semiconductors", "equities", p.bull * (p.isCompany ? 1.1 : 1.2) + j(0), rng, "Primary subject / sector"),
      ];
      r.evidenceFor = bullish ? ["Price above key MAs, momentum positive"] : [];
      r.evidenceAgainst = bullish ? [] : ["Momentum rolling over, breadth weak"];
      r.messages = [{ from: "marketdata", to: "crypto", content: `Risk appetite reads ${bullish ? "firm" : "fragile"}.`, kind: "note" }];
      break;

    case "crypto":
      r.summary = `Crypto ${p.bull > 0 ? "risk-on" : "risk-off"}; ${p.bull < -20 ? "leverage flushing" : "flows steady"}, ETH ${p.bull > 0 ? "leads" : "lags"}.`;
      r.reasoning = `Reading Market Data's ${bullish ? "firm" : "fragile"} risk-appetite signal, crypto trades as the high-beta expression. On-chain and exchange flows ${
        p.bull > 0 ? "show accumulation and stablecoin dry-powder rotating in" : "show distribution, with leverage at risk of a flush"
      }. ${p.archetype === "crypto-asset" ? "This is a crypto-native subject, so the move is reflexive. " : "BTC tracks the Nasdaq leverage proxy here. "}Whale activity is ${p.bull > 0 ? "accumulating" : "de-risking"}.`;
      r.keyPoints = ["BTC = high-beta proxy", `Flows ${p.bull > 0 ? "accumulating" : "distributing"}`, `ETH ${p.bull > 0 ? "leads" : "lags"} BTC`];
      r.metrics = { BTC: `${round(p.bull * 0.7 + j(0))}%`, Funding: p.bull > 0 ? "positive" : "negative" };
      r.marketImpacts = [
        mk("Bitcoin", "crypto", (p.archetype === "crypto-asset" ? p.bull : p.bull * 0.8) + j(0), rng, "High-beta risk proxy"),
        mk("Ethereum", "crypto", p.bull * (p.bull > 0 ? 1.15 : 1.2) + j(0), rng, p.bull > 0 ? "Outperforms in risk-on" : "Underperforms in risk-off"),
      ];
      r.evidenceFor = p.bull > 0 ? ["On-chain accumulation, positive funding"] : [];
      r.evidenceAgainst = p.bull > 0 ? [] : ["Leverage flush risk, distribution on-chain"];
      break;

    case "risk":
      r.summary = `Risk ${p.risk > 65 ? "elevated" : "moderate"} (${round(p.risk)}/100); watch correlations & funding.`;
      r.reasoning = `Aggregating News, Social, Filings, Macro, Market Data and Crypto, the cross-asset picture is ${
        p.risk > 65 ? "coherent but fragile — correlations are converging, which defeats diversification" : "balanced, with idiosyncratic rather than systemic risk dominating"
      }. The main tail is ${
        p.archetype === "geopolitical" ? "escalation and an energy super-spike" : p.archetype === "ratehike" ? "a policy-error recession" : bullish ? "a momentum reversal from crowded positioning" : "a liquidity spiral as positioning unwinds"
      }. I put systemic risk near ${round(p.risk)} and ask the Devil's Advocate to stress my assumptions.`;
      r.keyPoints = [`Risk ${round(p.risk)}/100`, p.risk > 65 ? "Correlations → 1" : "Idiosyncratic risk dominates", "Funding is the tell"];
      r.metrics = { "Risk Score": round(clamp(p.risk + (rng() - 0.5) * 8, 0, 100)), "Black Swan %": round(clamp(p.risk * 0.18 + rng() * 5, 1, 35)), VIX: `~${round(16 + p.risk * 0.35)}` };
      r.marketImpacts = [mk("VIX", "equities", round(p.risk * 0.6), rng, "Volatility repricing")];
      r.evidenceAgainst = [p.risk > 65 ? "Systemic risk elevated; diversification failing" : "Tail risk underpriced by the consensus"];
      r.messages = [{ from: "risk", to: "devil", content: "Stress-test my correlation assumptions — am I too sanguine?", kind: "question" }];
      break;

    case "devil":
      r.summary = `Counter-case: the ${bullish ? "bullish" : "bearish"} consensus is crowded and likely overconfident.`;
      r.reasoning = `Everyone is lining up on the ${bullish ? "bullish" : "bearish"} side, which is exactly when I get suspicious. The consensus assumes ${
        bullish ? "the good news continues and positioning has room — but crowded longs are the pain trade when momentum cracks" : "no policy backstop and continued deterioration, yet most shocks are faded faster than bears expect"
      }. I'd also challenge Risk: ${p.risk > 65 ? "if everyone sees the risk, is it really the surprise?" : "complacency here is itself the risk"}. The missing assumption is ${bullish ? "valuation/expectations being priced for perfection" : "liquidity and policy arriving to cushion the move"}.`;
      r.keyPoints = [`${bullish ? "Bullish" : "Bearish"} consensus is crowded`, "Pain trade = sharp reversal", "Expectations mispriced"];
      r.metrics = { "Consensus risk": "high", Stance: bullish ? "fade strength" : "fade panic" };
      r.evidenceAgainst = [
        `The ${bullish ? "bullish" : "bearish"} thesis is crowded and reflexive`,
        bullish ? "Priced for perfection — little margin of safety" : "Backstops/liquidity underpriced",
      ];
      r.messages = [{ from: "devil", to: "cio", content: "Flag crowded-positioning reversal risk in the report.", kind: "note" }];
      break;
  }

  r.messages.forEach((m) => (m.from = agent));
  r.marketImpacts.forEach((mi) => (mi.direction = mi.magnitude > 6 ? "up" : mi.magnitude < -6 ? "down" : "flat"));
  return r;
}

function recFromBull(bull: number): Recommendation {
  if (bull >= 45) return "STRONG BUY";
  if (bull >= 22) return "BUY";
  if (bull >= 8) return "ACCUMULATE";
  if (bull > -8) return "HOLD";
  if (bull > -22) return "REDUCE";
  if (bull > -45) return "SELL";
  return "AVOID";
}

export function buildSimScenarios(query: string): Scenario[] {
  const p = detect(query);
  const rng = seeded(query + "::scenarios");
  const base = round(clamp(48 + rng() * 10, 35, 62));
  const rest = 100 - base;
  const optShare = clamp(0.5 + p.bull / 360, 0.2, 0.78);
  const opt = round(rest * optShare);
  const worst = 100 - base - opt;

  return [
    {
      kind: "optimistic",
      title: p.isCompany ? `${p.subject} re-rates higher` : "Goldilocks resolution",
      probability: opt,
      narrative: p.isCompany
        ? `${p.subject} beats expectations; the bull case compounds as catalysts land and multiples expand.`
        : `The shock proves benign — ${p.subject} resolves favorably and risk appetite recovers quickly.`,
      marketImpact: `Equities +${round(6 + Math.abs(p.bull) * 0.12)}%, risk assets lead`,
      sectorImpact: p.archetype === "oilshock" ? "Energy + cyclicals lead" : "Growth & semis lead",
      cryptoImpact: `BTC +${round(8 + Math.max(0, p.bull) * 0.2)}%`,
      riskScore: round(clamp(p.risk - 22, 5, 95)),
    },
    {
      kind: "base",
      title: "Base case",
      probability: base,
      narrative: p.isCompany
        ? `${p.subject} performs roughly in line; the stock tracks fundamentals with the consensus path intact.`
        : `${p.subject} plays out near consensus — a measured move and gradual normalization.`,
      marketImpact: `Equities ${p.bull >= 0 ? "+" : ""}${round(p.bull * 0.25)}%, range-bound`,
      sectorImpact: "Rotation, no broad regime change",
      cryptoImpact: `BTC ${p.bull >= 0 ? "+" : ""}${round(p.bull * 0.3)}%`,
      riskScore: round(clamp(p.risk, 5, 95)),
    },
    {
      kind: "worst",
      title: p.isCompany ? `${p.subject} de-rates` : "Tail risk materializes",
      probability: worst,
      narrative: p.isCompany
        ? `${p.subject} disappoints; crowded longs unwind and the multiple compresses sharply.`
        : `The tail materializes — ${p.subject} escalates, correlations spike and a flight to safety ensues.`,
      marketImpact: `Equities −${round(8 + p.risk * 0.18)}%, flight to safety`,
      sectorImpact: p.archetype === "geopolitical" ? "Defense/energy up, EM down" : "Defensives up, high-beta down",
      cryptoImpact: `BTC −${round(12 + p.risk * 0.2)}%, leverage flush`,
      riskScore: round(clamp(p.risk + 24, 5, 98)),
    },
  ];
}

export function buildSimReport(query: string, results: Record<string, AgentResult>): FinalReport {
  const p = detect(query);
  const rng = seeded(query + "::cio");

  const all: MarketImpact[] = Object.values(results).flatMap((r) => r.marketImpacts || []);
  const top = all.sort((a, c) => Math.abs(c.magnitude) - Math.abs(a.magnitude)).slice(0, 8);

  const confidences = Object.values(results).map((r) => r.confidence || 0.65);
  const avgConf = confidences.reduce((a, c) => a + c, 0) / Math.max(1, confidences.length);

  // aggregate explainability evidence from the worlds
  const evidenceFor: Evidence[] = [];
  const evidenceAgainst: Evidence[] = [];
  for (const r of Object.values(results)) {
    for (const t of (r.evidenceFor || []).slice(0, 1)) evidenceFor.push({ agent: r.agent, text: t });
    for (const t of (r.evidenceAgainst || []).slice(0, 1)) evidenceAgainst.push({ agent: r.agent, text: t });
  }

  const rec = recFromBull(p.bull);
  const bullish = p.bull > 5;

  return {
    subject: p.subject,
    headline: p.isCompany
      ? `${p.subject}: worlds converge on a ${rec} with ${bullish ? "constructive" : "cautious"} conviction`
      : `${p.subject}: multimodal worlds map the impact and the three futures`,
    recommendation: rec,
    conviction: clamp(0.45 + Math.abs(p.bull) / 200 + rng() * 0.1, 0, 1),
    executiveSummary: `Ten collaborating worlds analyzed ${p.subject} across news, social, vision, video, filings, macro, market-data, crypto and risk. The weight of evidence is ${
      bullish ? "constructive" : p.bull < -5 ? "cautious" : "balanced"
    }, yielding a ${rec} stance. The Devil's Advocate flags that the ${bullish ? "bullish" : "bearish"} view is crowded, so conviction is tempered and the base case carries the most weight.`,
    riskScore: round(clamp(p.risk + (rng() - 0.5) * 6, 0, 100)),
    confidence: clamp(avgConf, 0, 1),
    blackSwanProbability: round(clamp(p.risk * 0.18 + rng() * 5, 1, 35)),
    affectedSectors:
      p.archetype === "oilshock"
        ? ["Energy (winner)", "Airlines", "Industrials", "Consumer discretionary"]
        : p.isCompany && p.cls === "equities"
        ? ["Semiconductors", "Megacap tech", "Suppliers", "Hyperscalers"]
        : ["Megacap tech", "Semiconductors", "Banks", "Emerging markets", "Crypto"],
    actionableInsights: [
      `${rec} ${p.asset} — size to ${Math.abs(p.bull) > 35 ? "a full" : "a partial"} position given conviction`,
      bullish ? "Add on pullbacks to the flagged technical level" : "Use rallies to reduce / hedge exposure",
      "Own optionality around the next catalyst (vol is mispriced)",
      p.archetype === "geopolitical" || p.archetype === "oilshock" ? "Carry an energy/gold hedge against escalation" : "Keep dry powder for the worst-case scenario",
    ],
    evidenceFor: evidenceFor.slice(0, 6),
    evidenceAgainst: evidenceAgainst.slice(0, 5),
    scenarios: buildSimScenarios(query),
    conflicts: [
      "Risk World (cautious, correlations rising) vs Devil's Advocate (crowded, contrarian)",
      bullish ? "Social World (bullish crowd) vs Devil's Advocate (crowded longs)" : "News World (negative flow) vs Devil's Advocate (fade the panic)",
    ],
    marketImpacts: top,
  };
}
