import type { AgentId } from "./types";

export interface AgentMeta {
  id: AgentId;
  name: string;
  role: string;
  /** hex accent used across UI + graph */
  color: string;
  /** lucide-react icon name */
  icon: string;
  /** modality collectors gather independently before the shared reasoning */
  collector: boolean;
  /** ids this world depends on (its inputs). Empty = can start immediately. */
  dependsOn: AgentId[];
  /** graph layout position (normalized 0..1 grid) */
  pos: { x: number; y: number };
}

// ── The Live Intelligence Graph ──────────────────────────────────────────────
// Modality "worlds" collect & analyze independently, then feed the shared
// reasoning process. Worlds run in dependency-ordered PARALLEL waves and
// reference each other's findings; the Chief Investment Officer synthesizes.
//
//   News ─┐
//   Social ┤
//   Vision ┤                         ┌─▶ Risk ─▶ Devil's Advocate ─┐
//   Video  ┼─▶ (independent intake) ─┤                              ├─▶ CIO
//   Filings┤                         └─▶ Market Data ─▶ Crypto ─────┘
//   Macro ─┘

export const AGENTS: Record<AgentId, AgentMeta> = {
  news: {
    id: "news",
    name: "News World",
    role: "Financial news, breaking headlines, press releases & earnings flow.",
    color: "#f472b6",
    icon: "Newspaper",
    collector: true,
    dependsOn: [],
    pos: { x: 0.02, y: 0.03 },
  },
  social: {
    id: "social",
    name: "Social World",
    role: "X, Reddit, forums & community sentiment — bullish vs bearish.",
    color: "#38bdf8",
    icon: "MessagesSquare",
    collector: true,
    dependsOn: [],
    pos: { x: 0.02, y: 0.26 },
  },
  vision: {
    id: "vision",
    name: "Vision World",
    role: "Charts, candlestick screenshots, slides & infographics analyzed directly.",
    color: "#22d3ee",
    icon: "Eye",
    collector: true,
    dependsOn: [],
    pos: { x: 0.02, y: 0.49 },
  },
  video: {
    id: "video",
    name: "Video World",
    role: "Earnings calls, CEO interviews & broadcasts — speech, tone & key statements.",
    color: "#fb7185",
    icon: "Video",
    collector: true,
    dependsOn: [],
    pos: { x: 0.02, y: 0.72 },
  },
  filings: {
    id: "filings",
    name: "Filings World",
    role: "10-K, 10-Q, 8-K & investor decks — risks, highlights & changes.",
    color: "#a3e635",
    icon: "FileText",
    collector: true,
    dependsOn: [],
    pos: { x: 0.02, y: 0.95 },
  },
  macro: {
    id: "macro",
    name: "Macro World",
    role: "Inflation, rates, GDP, Fed & ECB — the macroeconomic outlook.",
    color: "#818cf8",
    icon: "Landmark",
    collector: true,
    dependsOn: [],
    pos: { x: 0.24, y: 0.16 },
  },
  marketdata: {
    id: "marketdata",
    name: "Market Data World",
    role: "Price, volume, volatility, breadth, momentum & market structure.",
    color: "#34d399",
    icon: "CandlestickChart",
    collector: true,
    dependsOn: ["macro"],
    pos: { x: 0.42, y: 0.4 },
  },
  crypto: {
    id: "crypto",
    name: "Crypto World",
    role: "BTC, ETH, stablecoins, DeFi, on-chain & exchange/whale flows.",
    color: "#fb923c",
    icon: "Bitcoin",
    collector: true,
    dependsOn: ["macro", "marketdata"],
    pos: { x: 0.42, y: 0.72 },
  },
  risk: {
    id: "risk",
    name: "Risk World",
    role: "Portfolio risk, tail risks, correlations, stress & black-swan odds.",
    color: "#f43f5e",
    icon: "ShieldAlert",
    collector: false,
    dependsOn: ["news", "social", "filings", "macro", "marketdata", "crypto"],
    pos: { x: 0.64, y: 0.42 },
  },
  devil: {
    id: "devil",
    name: "Devil's Advocate",
    role: "Disagrees on purpose — missing assumptions, biases & counter-evidence.",
    color: "#e11d48",
    icon: "Flame",
    collector: false,
    dependsOn: ["risk", "news", "social", "vision"],
    pos: { x: 0.64, y: 0.86 },
  },
  cio: {
    id: "cio",
    name: "Chief Investment Officer",
    role: "Synthesizes every world into a recommendation, scenarios & the report.",
    color: "#eab308",
    icon: "Crown",
    collector: false,
    dependsOn: ["news", "social", "vision", "video", "filings", "macro", "marketdata", "crypto", "risk", "devil"],
    pos: { x: 0.92, y: 0.5 },
  },
};

export const AGENT_ORDER: AgentId[] = [
  "news",
  "social",
  "vision",
  "video",
  "filings",
  "macro",
  "marketdata",
  "crypto",
  "risk",
  "devil",
  "cio",
];

/** Worlds that produce structured analysis (everything except the CIO). */
export const ANALYST_AGENTS: AgentId[] = AGENT_ORDER.filter((a) => a !== "cio");

/** Directed edges of the interaction graph (dependency → dependent). */
export const GRAPH_EDGES: { source: AgentId; target: AgentId }[] = AGENT_ORDER.flatMap(
  (id) => AGENTS[id].dependsOn.map((dep) => ({ source: dep, target: id }))
);
