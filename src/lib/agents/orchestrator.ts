import { AGENTS, ANALYST_AGENTS } from "./registry";
import { AGENT_PROMPTS, CIO_PROMPT, buildAgentInput } from "./prompts";
import { parseJson, simulationMode, modelName, streamAgent } from "./llm";
import { buildSimReport, buildSimResult, buildSimScenarios } from "./simulation";
import type {
  AgentId,
  AgentResult,
  Evidence,
  FinalReport,
  MarketImpact,
  Recommendation,
  Scenario,
  ScenarioKind,
  SimEvent,
  AnalysisRequest,
} from "./types";

type Emit = (e: SimEvent) => void;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function num(v: any, d = 0): number {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : d;
}
function strArr(v: any): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

function toImpacts(raw: any): MarketImpact[] {
  return Array.isArray(raw)
    ? raw.map((m: any) => ({
        asset: String(m?.asset ?? "Unknown"),
        assetClass: ["equities", "crypto", "forex", "commodities", "bonds"].includes(m?.assetClass) ? m.assetClass : "equities",
        direction: ["up", "down", "flat"].includes(m?.direction) ? m.direction : "flat",
        magnitude: Math.max(-100, Math.min(100, num(m?.magnitude))),
        confidence: Math.max(0, Math.min(1, num(m?.confidence, 0.6))),
        volatility: Math.max(0, Math.min(100, num(m?.volatility, 40))),
        reasoning: String(m?.reasoning ?? ""),
      }))
    : [];
}

/** Coerce arbitrary parsed JSON into a safe AgentResult. */
function toResult(agent: AgentId, data: any, prose: string): AgentResult {
  const messages = Array.isArray(data?.messages)
    ? data.messages
        .filter((m: any) => m && m.to && AGENTS[m.to as AgentId])
        .map((m: any) => ({
          from: agent,
          to: m.to as AgentId,
          content: String(m.content ?? ""),
          kind: m.kind === "question" ? "question" : "note",
        }))
    : [];

  return {
    agent,
    summary: String(data?.summary ?? prose.split("\n")[0] ?? "").slice(0, 240),
    reasoning: prose,
    confidence: Math.max(0, Math.min(1, num(data?.confidence, 0.65))),
    keyPoints: strArr(data?.keyPoints).slice(0, 5),
    marketImpacts: toImpacts(data?.marketImpacts),
    messages,
    evidenceFor: strArr(data?.evidenceFor).slice(0, 4),
    evidenceAgainst: strArr(data?.evidenceAgainst).slice(0, 4),
    metrics: data?.metrics && typeof data.metrics === "object" ? data.metrics : {},
  };
}

async function emitResultEffects(result: AgentResult, emit: Emit, pace = 110) {
  for (const m of result.messages) {
    const status = m.kind === "question" ? "questioning" : "communicating";
    emit({ type: "agent_status", agent: result.agent, status });
    emit({ type: "agent_message", message: m });
    emit({
      type: "log",
      level: "info",
      agent: result.agent,
      text: `${m.kind === "question" ? "?" : "→"} ${AGENTS[m.to]?.name ?? m.to}: ${m.content}`,
    });
    await sleep(pace);
  }
  for (const mi of result.marketImpacts) emit({ type: "market", impact: mi });
  emit({ type: "agent_result", result });
}

function upstreamContext(agent: AgentId, results: Map<AgentId, AgentResult>): string {
  return AGENTS[agent].dependsOn
    .map((dep) => results.get(dep))
    .filter((r): r is AgentResult => !!r && r.agent !== "vision")
    .map((r) => `[${AGENTS[r.agent].name}] ${r.summary} :: ${r.keyPoints.join("; ")}`)
    .join("\n");
}

async function runWorld(
  agent: AgentId,
  req: AnalysisRequest,
  results: Map<AgentId, AgentResult>,
  emit: Emit,
  visionSummary: string
): Promise<void> {
  const collector = AGENTS[agent].collector;
  emit({ type: "agent_status", agent, status: collector ? "reading" : "thinking" });
  emit({ type: "log", level: "info", agent, text: `${AGENTS[agent].name} ${collector ? "collecting & analyzing" : "reasoning"}…` });

  if (simulationMode()) {
    const result = buildSimResult(agent, req.query, (req.images?.length ?? 0) > 0);
    // brief "reading → analyzing" transition for collectors
    if (collector) {
      await sleep(180 + Math.random() * 220);
      emit({ type: "agent_status", agent, status: "analyzing" });
    }
    const words = result.reasoning.split(/(\s+)/);
    for (const w of words) {
      emit({ type: "agent_token", agent, token: w });
      await sleep(8 + Math.random() * 13);
    }
    await sleep(110);
    await emitResultEffects(result, emit);
    results.set(agent, result);
    emit({ type: "agent_status", agent, status: "done" });
    emit({ type: "log", level: "info", agent, text: `${AGENTS[agent].name} done (conf ${(result.confidence * 100) | 0}%).` });
    return;
  }

  try {
    const system = AGENT_PROMPTS[agent as Exclude<AgentId, "cio">];
    const user = buildAgentInput(agent, req.query, upstreamContext(agent, results), visionSummary, req.documents);
    if (collector) emit({ type: "agent_status", agent, status: "analyzing" });
    const { prose, data } = await streamAgent(
      system,
      user,
      (tok) => emit({ type: "agent_token", agent, token: tok }),
      agent === "vision" ? req.images : undefined
    );
    const result = toResult(agent, parseJson(data), prose);
    await emitResultEffects(result, emit);
    results.set(agent, result);
    emit({ type: "agent_status", agent, status: "done" });
    emit({ type: "log", level: "info", agent, text: `${AGENTS[agent].name} done (conf ${(result.confidence * 100) | 0}%).` });
  } catch (err: any) {
    emit({ type: "log", level: "error", agent, text: `${AGENTS[agent].name} error: ${err?.message ?? err}` });
    const result = buildSimResult(agent, req.query, (req.images?.length ?? 0) > 0);
    await emitResultEffects(result, emit);
    results.set(agent, result);
    emit({ type: "agent_status", agent, status: "done" });
  }
}

function toScenarios(raw: any, query: string): Scenario[] {
  if (!Array.isArray(raw) || raw.length === 0) return buildSimScenarios(query);
  const kinds: ScenarioKind[] = ["optimistic", "base", "worst"];
  const out = raw.slice(0, 3).map((s: any, i: number) => ({
    kind: (["optimistic", "base", "worst"].includes(s?.kind) ? s.kind : kinds[i]) as ScenarioKind,
    title: String(s?.title ?? kinds[i]),
    probability: Math.max(0, Math.min(100, num(s?.probability, [25, 50, 25][i]))),
    narrative: String(s?.narrative ?? ""),
    marketImpact: String(s?.marketImpact ?? ""),
    sectorImpact: String(s?.sectorImpact ?? ""),
    cryptoImpact: String(s?.cryptoImpact ?? ""),
    riskScore: Math.max(0, Math.min(100, num(s?.riskScore, 50))),
  }));
  return out.length === 3 ? out : buildSimScenarios(query);
}

function toEvidence(raw: any): Evidence[] {
  return Array.isArray(raw)
    ? raw
        .map((e: any) => ({
          agent: (AGENTS[e?.agent as AgentId] ? e.agent : "cio") as AgentId,
          text: String(typeof e === "string" ? e : e?.text ?? ""),
        }))
        .filter((e) => e.text)
    : [];
}

async function runCIO(req: AnalysisRequest, results: Map<AgentId, AgentResult>, emit: Emit): Promise<FinalReport> {
  emit({ type: "agent_status", agent: "cio", status: "thinking" });
  emit({ type: "log", level: "info", agent: "cio", text: "Chief Investment Officer synthesizing the intelligence report…" });

  const obj: Record<string, AgentResult> = {};
  results.forEach((v, k) => (obj[k] = v));
  const sim = buildSimReport(req.query, obj);

  if (simulationMode()) {
    const narrative = `I've collected every world's read on ${sim.subject}. The weight of evidence supports a ${sim.recommendation} stance, but I'm explicitly weighing the Risk World against the Devil's Advocate, who argues the consensus is crowded. I'll publish the recommendation, the supporting and contradicting evidence, and three scenarios so the reasoning is fully explainable.`;
    for (const w of narrative.split(/(\s+)/)) {
      emit({ type: "agent_token", agent: "cio", token: w });
      await sleep(9 + Math.random() * 12);
    }
    await sleep(140);
    emit({ type: "agent_status", agent: "cio", status: "analyzing" });
    for (const sc of sim.scenarios) emit({ type: "scenario", scenario: sc });
    for (const mi of sim.marketImpacts) emit({ type: "market", impact: mi });
    emit({ type: "agent_status", agent: "cio", status: "done" });
    emit({ type: "final", report: sim });
    return sim;
  }

  try {
    const ctx = ANALYST_AGENTS.map((a) => {
      const r = results.get(a);
      if (!r) return "";
      return `### ${AGENTS[a].name}\nsummary: ${r.summary}\nconfidence: ${r.confidence}\nkeyPoints: ${r.keyPoints.join("; ")}\nfor: ${r.evidenceFor.join("; ")}\nagainst: ${r.evidenceAgainst.join("; ")}`;
    })
      .filter(Boolean)
      .join("\n\n");
    const user = `ANALYSIS REQUEST:\n${req.query}\n\nALL WORLD FINDINGS:\n${ctx}\n\nProduce the explainable intelligence report.`;
    const { prose, data } = await streamAgent(CIO_PROMPT, user, (tok) => emit({ type: "agent_token", agent: "cio", token: tok }), undefined, 2600);
    const parsed = parseJson(data) || {};
    const validRecs: Recommendation[] = ["STRONG BUY", "BUY", "ACCUMULATE", "HOLD", "REDUCE", "SELL", "AVOID", "WATCH"];

    const report: FinalReport = {
      subject: String(parsed.subject ?? sim.subject),
      headline: String(parsed.headline ?? sim.headline),
      recommendation: validRecs.includes(parsed.recommendation) ? parsed.recommendation : sim.recommendation,
      conviction: Math.max(0, Math.min(1, num(parsed.conviction, sim.conviction))),
      executiveSummary: String(parsed.executiveSummary ?? prose ?? sim.executiveSummary),
      riskScore: Math.max(0, Math.min(100, num(parsed.riskScore, sim.riskScore))),
      confidence: Math.max(0, Math.min(1, num(parsed.confidence, sim.confidence))),
      blackSwanProbability: Math.max(0, Math.min(100, num(parsed.blackSwanProbability, sim.blackSwanProbability))),
      affectedSectors: strArr(parsed.affectedSectors).length ? strArr(parsed.affectedSectors) : sim.affectedSectors,
      actionableInsights: strArr(parsed.actionableInsights).length ? strArr(parsed.actionableInsights) : sim.actionableInsights,
      evidenceFor: toEvidence(parsed.evidenceFor).length ? toEvidence(parsed.evidenceFor) : sim.evidenceFor,
      evidenceAgainst: toEvidence(parsed.evidenceAgainst).length ? toEvidence(parsed.evidenceAgainst) : sim.evidenceAgainst,
      scenarios: toScenarios(parsed.scenarios, req.query),
      conflicts: strArr(parsed.conflicts).length ? strArr(parsed.conflicts) : sim.conflicts,
      marketImpacts: toImpacts(parsed.marketImpacts).length ? toImpacts(parsed.marketImpacts) : sim.marketImpacts,
    };
    emit({ type: "agent_status", agent: "cio", status: "analyzing" });
    for (const sc of report.scenarios) emit({ type: "scenario", scenario: sc });
    for (const mi of report.marketImpacts) emit({ type: "market", impact: mi });
    emit({ type: "agent_status", agent: "cio", status: "done" });
    emit({ type: "final", report });
    return report;
  } catch (err: any) {
    emit({ type: "log", level: "error", agent: "cio", text: `CIO error: ${err?.message ?? err}` });
    for (const sc of sim.scenarios) emit({ type: "scenario", scenario: sc });
    emit({ type: "agent_status", agent: "cio", status: "done" });
    emit({ type: "final", report: sim });
    return sim;
  }
}

/**
 * Run the full multi-world analysis. Worlds execute in dependency-ordered waves;
 * every world whose dependencies are satisfied runs in PARALLEL within its wave.
 */
export async function runAnalysis(req: AnalysisRequest, emit: Emit): Promise<void> {
  const start = Date.now();
  const runId = Math.random().toString(36).slice(2, 10);
  const mode = simulationMode() ? "simulation" : "live";
  emit({ type: "run_start", runId, mode, model: simulationMode() ? "simulation-engine" : modelName(), query: req.query });
  emit({ type: "log", level: "info", text: `Run ${runId} started in ${mode.toUpperCase()} mode.` });

  for (const id of AGENT_ORDER_SAFE()) emit({ type: "agent_status", agent: id, status: "waiting" });

  const results = new Map<AgentId, AgentResult>();

  // 1) Vision first (feeds everyone with any uploaded media)
  await runWorld("vision", req, results, emit, "");
  const visionSummary = results.get("vision")?.summary ?? "";

  // 2) Dependency-ordered parallel waves over the remaining worlds
  const remaining = new Set<AgentId>(ANALYST_AGENTS.filter((a) => a !== "vision"));
  const done = new Set<AgentId>(["vision"]);

  while (remaining.size > 0) {
    let ready = [...remaining].filter((a) => AGENTS[a].dependsOn.every((d) => done.has(d) || !ANALYST_AGENTS.includes(d)));
    if (ready.length === 0) ready = [...remaining];
    emit({ type: "log", level: "info", text: `Parallel wave: ${ready.map((a) => AGENTS[a].name).join(", ")}` });
    await Promise.all(ready.map((a) => runWorld(a, req, results, emit, visionSummary)));
    ready.forEach((a) => {
      remaining.delete(a);
      done.add(a);
    });
  }

  // 3) Chief Investment Officer synthesis
  await runCIO(req, results, emit);

  emit({ type: "run_end", runId, ms: Date.now() - start });
  emit({ type: "log", level: "info", text: `Run ${runId} complete in ${Date.now() - start}ms.` });
}

function AGENT_ORDER_SAFE(): AgentId[] {
  return Object.keys(AGENTS) as AgentId[];
}
