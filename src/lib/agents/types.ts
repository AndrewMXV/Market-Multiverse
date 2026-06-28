// ── Core domain types for Market Multiverse ─────────────────────────────────
// A living ecosystem of multimodal "AI Worlds" that collaborate, challenge each
// other and produce an explainable market-intelligence report.

export type AgentId =
  | "news"
  | "social"
  | "vision"
  | "video"
  | "filings"
  | "macro"
  | "marketdata"
  | "crypto"
  | "risk"
  | "devil"
  | "cio";

export type AgentStatus =
  | "idle"
  | "waiting"
  | "reading"
  | "thinking"
  | "analyzing"
  | "communicating"
  | "questioning"
  | "done"
  | "error";

export type AssetClass = "equities" | "crypto" | "forex" | "commodities" | "bonds";
export type Direction = "up" | "down" | "flat";

export interface MarketImpact {
  asset: string;
  assetClass: AssetClass;
  direction: Direction;
  magnitude: number; // -100..100
  confidence: number; // 0..1
  volatility: number; // 0..100
  reasoning: string;
}

export interface AgentMessage {
  from: AgentId;
  to: AgentId;
  content: string;
  /** "question" renders as a challenge/clarification, "note" as a hand-off */
  kind?: "question" | "note";
}

/** One piece of explainability evidence attributed to a world. */
export interface Evidence {
  agent: AgentId;
  text: string;
}

/** Structured result every analyst world returns. */
export interface AgentResult {
  agent: AgentId;
  summary: string;
  reasoning: string;
  confidence: number; // 0..1
  keyPoints: string[];
  marketImpacts: MarketImpact[];
  messages: AgentMessage[];
  /** evidence this world contributes to the shared reasoning */
  evidenceFor: string[];
  evidenceAgainst: string[];
  /** headline scalar metrics shown on the node, e.g. { "Sentiment": "+0.6" } */
  metrics?: Record<string, string | number>;
}

export type ScenarioKind = "optimistic" | "base" | "worst";

export interface Scenario {
  kind: ScenarioKind;
  title: string;
  probability: number; // 0..100
  narrative: string;
  marketImpact: string;
  sectorImpact: string;
  cryptoImpact: string;
  riskScore: number; // 0..100
}

export type Recommendation =
  | "STRONG BUY"
  | "BUY"
  | "ACCUMULATE"
  | "HOLD"
  | "REDUCE"
  | "SELL"
  | "AVOID"
  | "WATCH";

export interface FinalReport {
  subject: string; // what was analyzed
  headline: string;
  recommendation: Recommendation;
  conviction: number; // 0..1
  executiveSummary: string;
  riskScore: number; // 0..100
  confidence: number; // 0..1
  blackSwanProbability: number; // 0..100
  affectedSectors: string[];
  actionableInsights: string[];
  evidenceFor: Evidence[];
  evidenceAgainst: Evidence[];
  scenarios: Scenario[];
  conflicts: string[];
  marketImpacts: MarketImpact[];
}

// ── Streaming protocol (server → client over SSE) ────────────────────────────

export type SimEvent =
  | { type: "run_start"; runId: string; mode: "live" | "simulation"; model: string; query: string }
  | { type: "agent_status"; agent: AgentId; status: AgentStatus }
  | { type: "agent_token"; agent: AgentId; token: string }
  | { type: "agent_message"; message: AgentMessage }
  | { type: "agent_result"; result: AgentResult }
  | { type: "market"; impact: MarketImpact }
  | { type: "scenario"; scenario: Scenario }
  | { type: "log"; level: "info" | "warn" | "error"; agent?: AgentId; text: string }
  | { type: "final"; report: FinalReport }
  | { type: "run_end"; runId: string; ms: number }
  | { type: "error"; text: string };

export interface AnalysisRequest {
  /** ticker, asset, macro/geopolitical event, or free-form question */
  query: string;
  /** base64 data URLs of uploaded charts / slides / screenshots */
  images?: string[];
  /** extracted text from PDFs / filings / reports */
  documents?: { name: string; text: string }[];
}
