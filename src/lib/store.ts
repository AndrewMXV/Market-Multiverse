"use client";

import { create } from "zustand";
import type {
  AgentId,
  AgentResult,
  AgentStatus,
  AgentMessage,
  FinalReport,
  MarketImpact,
  Scenario,
  SimEvent,
} from "./agents/types";
import { AGENT_ORDER } from "./agents/registry";

export interface AgentRuntime {
  status: AgentStatus;
  reasoning: string;
  result?: AgentResult;
}

export interface LogEntry {
  id: number;
  level: "info" | "warn" | "error";
  agent?: AgentId;
  text: string;
  ts: number;
}

export interface SavedRun {
  id: string;
  query: string;
  ts: number;
  mode: string;
  recommendation?: string;
  riskScore?: number;
  report?: FinalReport;
}

type RunStatus = "idle" | "running" | "done" | "error";

function emptyAgents(): Record<AgentId, AgentRuntime> {
  const o = {} as Record<AgentId, AgentRuntime>;
  for (const id of AGENT_ORDER) o[id] = { status: "idle", reasoning: "" };
  return o;
}

const HISTORY_KEY = "mm.history.v1";

interface Store {
  status: RunStatus;
  mode: "live" | "simulation" | null;
  model: string;
  runId: string | null;
  query: string;
  startedAt: number | null;
  elapsedMs: number;

  agents: Record<AgentId, AgentRuntime>;
  activeEdges: Record<string, number>;
  messages: AgentMessage[];
  scenarios: Scenario[];
  logs: LogEntry[];
  market: Record<string, MarketImpact>;
  report: FinalReport | null;

  selectedAgent: AgentId | null;
  history: SavedRun[];

  setSelectedAgent: (a: AgentId | null) => void;
  reset: (query: string) => void;
  apply: (e: SimEvent) => void;
  finish: () => void;
  loadHistory: () => void;
  deleteHistory: (id: string) => void;
}

let logSeq = 0;

export const useSim = create<Store>((set, get) => ({
  status: "idle",
  mode: null,
  model: "",
  runId: null,
  query: "",
  startedAt: null,
  elapsedMs: 0,

  agents: emptyAgents(),
  activeEdges: {},
  messages: [],
  scenarios: [],
  logs: [],
  market: {},
  report: null,

  selectedAgent: null,
  history: [],

  setSelectedAgent: (a) => set({ selectedAgent: a }),

  reset: (query) =>
    set({
      status: "running",
      query,
      runId: null,
      mode: null,
      startedAt: Date.now(),
      elapsedMs: 0,
      agents: emptyAgents(),
      activeEdges: {},
      messages: [],
      scenarios: [],
      logs: [],
      market: {},
      report: null,
      selectedAgent: null,
    }),

  apply: (e) => {
    const s = get();
    switch (e.type) {
      case "run_start":
        set({ runId: e.runId, mode: e.mode, model: e.model });
        break;

      case "agent_status": {
        const cur = s.agents[e.agent];
        set({ agents: { ...s.agents, [e.agent]: { ...cur, status: e.status } } });
        break;
      }

      case "agent_token": {
        const cur = s.agents[e.agent];
        set({ agents: { ...s.agents, [e.agent]: { ...cur, reasoning: cur.reasoning + e.token } } });
        break;
      }

      case "agent_message": {
        const key = `${e.message.from}->${e.message.to}`;
        set({
          messages: [...s.messages, e.message].slice(-60),
          activeEdges: { ...s.activeEdges, [key]: Date.now() + 1600 },
        });
        setTimeout(() => {
          const st = get();
          if (st.activeEdges[key] && st.activeEdges[key] <= Date.now()) {
            const { [key]: _, ...rest } = st.activeEdges;
            set({ activeEdges: rest });
          }
        }, 1700);
        break;
      }

      case "agent_result": {
        const cur = s.agents[e.result.agent];
        set({
          agents: {
            ...s.agents,
            [e.result.agent]: { ...cur, result: e.result, reasoning: e.result.reasoning || cur.reasoning },
          },
        });
        break;
      }

      case "market":
        set({ market: { ...s.market, [e.impact.asset]: e.impact } });
        break;

      case "scenario":
        set({ scenarios: [...s.scenarios.filter((x) => x.kind !== e.scenario.kind), e.scenario] });
        break;

      case "log":
        set({
          logs: [...s.logs, { id: ++logSeq, level: e.level, agent: e.agent, text: e.text, ts: Date.now() }].slice(-200),
        });
        break;

      case "final":
        set({ report: e.report, scenarios: e.report.scenarios });
        break;

      case "run_end":
        set({ status: "done", elapsedMs: e.ms });
        break;

      case "error":
        set({
          status: "error",
          logs: [...s.logs, { id: ++logSeq, level: "error", text: e.text, ts: Date.now() }],
        });
        break;
    }
  },

  finish: () => {
    const s = get();
    if (s.status === "running") set({ status: "done" });
    if (s.query && s.report) {
      const entry: SavedRun = {
        id: s.runId ?? Math.random().toString(36).slice(2),
        query: s.query,
        ts: Date.now(),
        mode: s.mode ?? "simulation",
        recommendation: s.report.recommendation,
        riskScore: s.report.riskScore,
        report: s.report,
      };
      const next = [entry, ...s.history.filter((h) => h.query !== s.query)].slice(0, 25);
      set({ history: next });
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore quota */
      }
    }
  },

  loadHistory: () => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) set({ history: JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  },

  deleteHistory: (id) => {
    const next = get().history.filter((h) => h.id !== id);
    set({ history: next });
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  },
}));
