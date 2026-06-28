"use client";

import { AnimatePresence, motion } from "framer-motion";
import { GitBranch, TrendingUp, Minus, TrendingDown } from "lucide-react";
import { useSim } from "@/lib/store";
import type { Scenario, ScenarioKind } from "@/lib/agents/types";

const META: Record<ScenarioKind, { label: string; color: string; icon: React.ReactNode }> = {
  optimistic: { label: "Optimistic", color: "#34d399", icon: <TrendingUp size={13} /> },
  base: { label: "Base Case", color: "#22d3ee", icon: <Minus size={13} /> },
  worst: { label: "Worst Case", color: "#f43f5e", icon: <TrendingDown size={13} /> },
};

const ORDER: ScenarioKind[] = ["optimistic", "base", "worst"];

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex gap-1.5 text-[10px]">
      <span className="text-slate-600 shrink-0 w-12">{label}</span>
      <span className="text-slate-400">{value}</span>
    </div>
  );
}

function Card({ s }: { s: Scenario }) {
  const m = META[s.kind];
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-soft rounded-xl p-2.5"
      style={{ borderColor: `${m.color}33` }}
    >
      <div className="flex items-center gap-1.5 mb-1.5">
        <span style={{ color: m.color }}>{m.icon}</span>
        <span className="text-[11px] font-semibold text-slate-100">{m.label}</span>
        <span className="ml-auto text-[12px] font-bold tabular" style={{ color: m.color }}>
          {Math.round(s.probability)}%
        </span>
      </div>
      <div className="h-1 rounded-full bg-bg overflow-hidden mb-2">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${s.probability}%` }}
          transition={{ duration: 0.6 }}
          className="h-full rounded-full"
          style={{ background: m.color }}
        />
      </div>
      <div className="text-[10.5px] text-slate-300 leading-snug mb-1.5">{s.narrative}</div>
      <div className="space-y-0.5">
        <Row label="Market" value={s.marketImpact} />
        <Row label="Sectors" value={s.sectorImpact} />
        <Row label="Crypto" value={s.cryptoImpact} />
        <Row label="Risk" value={`${Math.round(s.riskScore)}/100`} />
      </div>
    </motion.div>
  );
}

export function ScenarioEngine() {
  const scenarios = useSim((s) => s.scenarios);
  const sorted = ORDER.map((k) => scenarios.find((s) => s.kind === k)).filter(Boolean) as Scenario[];

  return (
    <div className="glass rounded-2xl p-3.5 h-full flex flex-col">
      <div className="flex items-center gap-2 mb-2">
        <GitBranch size={13} className="text-glow-amber" />
        <span className="panel-title">Scenario Engine · 3 Futures</span>
      </div>

      {sorted.length === 0 ? (
        <div className="flex-1 grid place-items-center text-[11px] text-slate-600 text-center px-2">
          The CIO will project three futures — optimistic, base &amp; worst case.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-1 space-y-2">
          <AnimatePresence>
            {sorted.map((s) => (
              <Card key={s.kind} s={s} />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
