"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  FileBarChart,
  Gauge,
  ListChecks,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Swords,
} from "lucide-react";
import { useSim } from "@/lib/store";
import { AGENTS } from "@/lib/agents/registry";
import { AgentIcon } from "./Icon";
import type { FinalReport, Recommendation } from "@/lib/agents/types";

function riskColor(v: number) {
  if (v >= 75) return "#f43f5e";
  if (v >= 50) return "#f59e0b";
  if (v >= 30) return "#eab308";
  return "#34d399";
}

const REC_COLOR: Record<Recommendation, string> = {
  "STRONG BUY": "#22c55e",
  BUY: "#34d399",
  ACCUMULATE: "#22d3ee",
  HOLD: "#eab308",
  WATCH: "#eab308",
  REDUCE: "#fb923c",
  SELL: "#f43f5e",
  AVOID: "#e11d48",
};

function Gauge180({ value, label, color }: { value: number; label: string; color: string }) {
  const r = 52;
  const circ = Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  return (
    <div className="relative grid place-items-center">
      <svg width="140" height="82" viewBox="0 0 140 82">
        <path d={`M 12 76 A ${r} ${r} 0 0 1 128 76`} fill="none" stroke="#1b2336" strokeWidth="11" strokeLinecap="round" />
        <motion.path
          d={`M 12 76 A ${r} ${r} 0 0 1 128 76`}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ * (1 - pct) }}
          transition={{ duration: 1, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 6px ${color}aa)` }}
        />
      </svg>
      <div className="absolute top-7 flex flex-col items-center">
        <span className="text-2xl font-bold tabular" style={{ color }}>
          {Math.round(value)}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-slate-500">{label}</span>
      </div>
    </div>
  );
}

function EvidenceList({ items, side }: { items: { agent: string; text: string }[]; side: "for" | "against" }) {
  if (!items?.length) return null;
  const color = side === "for" ? "#34d399" : "#f43f5e";
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1.5">
        {side === "for" ? <ThumbsUp size={13} style={{ color }} /> : <ThumbsDown size={13} style={{ color }} />}
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Evidence {side === "for" ? "for" : "against"}
        </span>
      </div>
      <div className="space-y-1.5">
        {items.map((e, i) => {
          const meta = AGENTS[e.agent as keyof typeof AGENTS];
          return (
            <div key={i} className="flex gap-2 text-[11px] text-slate-300 leading-snug">
              <span
                className="shrink-0 mt-px text-[8.5px] px-1 py-0.5 rounded font-semibold uppercase tracking-wide"
                style={{ background: `${meta?.color ?? color}1f`, color: meta?.color ?? color }}
                title={meta?.name}
              >
                {meta?.name.split(" ")[0] ?? "CIO"}
              </span>
              <span>{e.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Section({ icon, title, items, color }: { icon: React.ReactNode; title: string; items: string[]; color: string }) {
  if (!items?.length) return null;
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1.5">
        <span style={{ color }}>{icon}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{title}</span>
      </div>
      <ul className="space-y-1">
        {items.map((t, i) => (
          <li key={i} className="text-[11.5px] text-slate-300 leading-snug flex gap-1.5">
            <span style={{ color }} className="mt-[5px] h-1 w-1 rounded-full shrink-0 inline-block" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AgentDetail() {
  const id = useSim((s) => s.selectedAgent)!;
  const rt = useSim((s) => s.agents[id]);
  const setSel = useSim((s) => s.setSelectedAgent);
  const meta = AGENTS[id];
  const r = rt.result;

  return (
    <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => setSel(null)} className="text-slate-400 hover:text-white">
          <ArrowLeft size={16} />
        </button>
        <div className="grid place-items-center h-8 w-8 rounded-lg" style={{ background: `${meta.color}1f`, color: meta.color }}>
          <AgentIcon name={meta.icon} size={16} />
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-100">{meta.name}</div>
          <div className="text-[10px] text-slate-500">{meta.role}</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 space-y-3">
        {r?.summary && (
          <div className="glass-soft rounded-xl p-3 text-[12px] text-slate-100 leading-snug" style={{ borderColor: `${meta.color}33` }}>
            {r.summary}
          </div>
        )}

        {Object.keys(r?.metrics ?? {}).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(r!.metrics!).map(([k, v]) => (
              <div key={k} className="glass-soft rounded-lg px-2 py-1">
                <div className="text-[9px] text-slate-500 uppercase tracking-wide">{k}</div>
                <div className="text-[12px] font-semibold tabular" style={{ color: meta.color }}>
                  {String(v)}
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <div className="panel-title mb-1">Reasoning</div>
          <p className="text-[11.5px] text-slate-400 leading-relaxed whitespace-pre-wrap font-mono">
            {rt.reasoning || "…"}
            {["reading", "thinking", "analyzing"].includes(rt.status) && <span className="caret" />}
          </p>
        </div>

        {r && r.keyPoints.length > 0 && <Section icon={<CheckCircle2 size={13} />} title="Key points" items={r.keyPoints} color={meta.color} />}
        {r && r.evidenceFor.length > 0 && <Section icon={<ThumbsUp size={13} />} title="Evidence for" items={r.evidenceFor} color="#34d399" />}
        {r && r.evidenceAgainst.length > 0 && <Section icon={<ThumbsDown size={13} />} title="Evidence against" items={r.evidenceAgainst} color="#f43f5e" />}

        {r && r.messages.length > 0 && (
          <div>
            <div className="panel-title mb-1">Messages sent</div>
            <div className="space-y-1.5">
              {r.messages.map((m, i) => (
                <div key={i} className="text-[10.5px] text-slate-400 flex gap-1.5">
                  <span className="font-semibold shrink-0" style={{ color: AGENTS[m.to]?.color }}>
                    {m.kind === "question" ? "?" : "→"}
                    {AGENTS[m.to]?.name.split(" ")[0]}
                  </span>
                  <span>{m.content}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ReportView({ report }: { report: FinalReport }) {
  const rc = riskColor(report.riskScore);
  const recColor = REC_COLOR[report.recommendation] ?? "#94a3b8";

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-3">
        <FileBarChart size={15} className="text-glow-amber" />
        <span className="panel-title">CIO Intelligence Report</span>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 space-y-4">
        {/* recommendation banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-xl p-3"
          style={{ background: `${recColor}14`, border: `1px solid ${recColor}44`, boxShadow: `0 0 28px -10px ${recColor}` }}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase tracking-wider text-slate-500">Recommendation · {report.subject}</div>
              <div className="text-2xl font-extrabold tracking-tight" style={{ color: recColor }}>
                {report.recommendation}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase tracking-wider text-slate-500">Conviction</div>
              <div className="text-xl font-bold tabular" style={{ color: recColor }}>
                {Math.round(report.conviction * 100)}%
              </div>
            </div>
          </div>
        </motion.div>

        <div>
          <h3 className="text-[14px] font-bold text-white leading-tight">{report.headline}</h3>
          <p className="mt-1 text-[11.5px] text-slate-400 leading-relaxed">{report.executiveSummary}</p>
        </div>

        {/* gauges */}
        <div className="grid grid-cols-2 gap-2">
          <div className="glass-soft rounded-xl py-2 grid place-items-center">
            <Gauge180 value={report.riskScore} label="Risk Score" color={rc} />
          </div>
          <div className="glass-soft rounded-xl p-2 flex flex-col justify-center gap-2">
            <Metric label="Confidence" value={`${Math.round(report.confidence * 100)}%`} color="#22d3ee" />
            <Metric label="Black Swan" value={`${report.blackSwanProbability}%`} color="#f43f5e" />
          </div>
        </div>

        <EvidenceList items={report.evidenceFor} side="for" />
        <EvidenceList items={report.evidenceAgainst} side="against" />

        <Section icon={<ListChecks size={13} />} title="Actionable insights" items={report.actionableInsights} color="#34d399" />

        {report.affectedSectors?.length > 0 && (
          <div>
            <div className="panel-title mb-1.5">Affected sectors</div>
            <div className="flex flex-wrap gap-1.5">
              {report.affectedSectors.map((s, i) => (
                <span key={i} className="text-[10.5px] px-2 py-0.5 rounded-md glass-soft text-slate-300">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        <Section icon={<Swords size={13} />} title="Conflicts resolved" items={report.conflicts} color="#fb923c" />
      </div>
    </div>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] uppercase tracking-wider text-slate-500">{label}</span>
      <span className="text-lg font-bold tabular" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

export function ReportPanel() {
  const selected = useSim((s) => s.selectedAgent);
  const report = useSim((s) => s.report);
  const status = useSim((s) => s.status);

  return (
    <div className="glass rounded-2xl p-3.5 h-full">
      {selected ? (
        <AgentDetail />
      ) : report ? (
        <ReportView report={report} />
      ) : (
        <div className="h-full flex flex-col items-center justify-center text-center gap-3 px-4">
          <div className="grid place-items-center h-12 w-12 rounded-2xl glass-soft">
            <Gauge size={22} className="text-slate-600" />
          </div>
          <div className="text-[12px] text-slate-500 max-w-[220px] leading-snug">
            {status === "running"
              ? "Worlds are collaborating… the Chief Investment Officer will publish the recommendation here."
              : "Ask the Multiverse to generate a recommendation, explainable evidence and three scenarios."}
          </div>
          <div className="text-[10px] text-slate-600">Tip: click any world node to inspect its reasoning.</div>
        </div>
      )}
    </div>
  );
}
