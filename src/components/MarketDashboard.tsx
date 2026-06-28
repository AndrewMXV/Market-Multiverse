"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Minus, LayoutGrid } from "lucide-react";
import { useSim } from "@/lib/store";
import type { AssetClass, MarketImpact } from "@/lib/agents/types";
import { cn } from "@/lib/utils";

const CLASS_META: Record<AssetClass, { label: string; color: string }> = {
  equities: { label: "Stocks", color: "#34d399" },
  crypto: { label: "Crypto", color: "#fb923c" },
  forex: { label: "Forex", color: "#a78bfa" },
  commodities: { label: "Commodities", color: "#f59e0b" },
  bonds: { label: "Bonds", color: "#22d3ee" },
};

const TABS: (AssetClass | "all")[] = ["all", "equities", "crypto", "forex", "commodities", "bonds"];

function DirIcon({ dir }: { dir: MarketImpact["direction"] }) {
  if (dir === "up") return <ArrowUpRight size={14} className="text-glow-green" />;
  if (dir === "down") return <ArrowDownRight size={14} className="text-glow-red" />;
  return <Minus size={14} className="text-slate-500" />;
}

function Card({ m }: { m: MarketImpact }) {
  const up = m.direction === "up";
  const down = m.direction === "down";
  const c = up ? "#34d399" : down ? "#f43f5e" : "#64748b";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-xl p-3 group hover:border-white/15 transition-colors"
      style={{ borderColor: `${c}33` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-slate-100 truncate">{m.asset}</div>
          <div className="text-[9px] uppercase tracking-wider text-slate-500">
            {CLASS_META[m.assetClass]?.label}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <DirIcon dir={m.direction} />
          <span className="text-[13px] font-bold tabular" style={{ color: c }}>
            {m.magnitude > 0 ? "+" : ""}
            {m.magnitude}
          </span>
        </div>
      </div>

      {/* magnitude bar */}
      <div className="mt-2 h-1.5 rounded-full bg-bg-soft overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, Math.abs(m.magnitude))}%` }}
          transition={{ duration: 0.6 }}
          className="h-full rounded-full"
          style={{ background: c }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-[9.5px] text-slate-500">
        <span>
          conf <span className="text-slate-300 font-semibold tabular">{Math.round(m.confidence * 100)}%</span>
        </span>
        <span>
          vol <span className="text-slate-300 font-semibold tabular">{m.volatility}</span>
        </span>
      </div>

      <div className="mt-1.5 text-[10px] text-slate-500 leading-snug line-clamp-2 group-hover:line-clamp-none">
        {m.reasoning}
      </div>
    </motion.div>
  );
}

export function MarketDashboard() {
  const market = useSim((s) => s.market);
  const [tab, setTab] = useState<AssetClass | "all">("all");

  const items = useMemo(() => {
    const arr = Object.values(market);
    const filtered = tab === "all" ? arr : arr.filter((m) => m.assetClass === tab);
    return filtered.sort((a, b) => Math.abs(b.magnitude) - Math.abs(a.magnitude));
  }, [market, tab]);

  return (
    <div className="glass rounded-2xl p-3.5 flex flex-col h-full">
      <div className="flex items-center gap-2 mb-2.5">
        <LayoutGrid size={13} className="text-glow-cyan" />
        <span className="panel-title">Market Dashboard</span>
        <div className="ml-auto flex gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "text-[10px] px-2 py-0.5 rounded-md capitalize transition-colors",
                tab === t ? "bg-white/10 text-white" : "text-slate-500 hover:text-slate-300"
              )}
            >
              {t === "all" ? "All" : CLASS_META[t].label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 grid place-items-center text-[11px] text-slate-600">
          Asset impacts stream in as agents report…
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
            <AnimatePresence>
              {items.map((m) => (
                <Card key={m.asset} m={m} />
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
