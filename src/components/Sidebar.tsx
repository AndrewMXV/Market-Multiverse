"use client";

import { useEffect } from "react";
import { Activity, History, Globe, Trash2, Layers } from "lucide-react";
import { useSim } from "@/lib/store";
import { useRunAnalysis } from "@/lib/useRunSimulation";
import { PRESETS } from "@/lib/scenarios";

const REC_COLOR: Record<string, string> = {
  "STRONG BUY": "#34d399",
  BUY: "#34d399",
  ACCUMULATE: "#22d3ee",
  HOLD: "#eab308",
  WATCH: "#eab308",
  REDUCE: "#fb923c",
  SELL: "#f43f5e",
  AVOID: "#f43f5e",
};

export function Sidebar() {
  const history = useSim((s) => s.history);
  const loadHistory = useSim((s) => s.loadHistory);
  const deleteHistory = useSim((s) => s.deleteHistory);
  const status = useSim((s) => s.status);
  const { run } = useRunAnalysis();

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const running = status === "running";

  return (
    <aside className="w-[244px] shrink-0 h-full flex flex-col glass rounded-2xl p-3.5">
      {/* brand */}
      <div className="flex items-center gap-2.5 px-1 pb-3 mb-2 border-b border-line">
        <div
          className="grid place-items-center h-9 w-9 rounded-xl"
          style={{ background: "linear-gradient(135deg,#22d3ee33,#8b5cf633)", boxShadow: "0 0 20px -6px #8b5cf6" }}
        >
          <Globe size={18} className="text-glow-cyan" />
        </div>
        <div>
          <div className="text-[13px] font-bold text-white leading-tight">Market Multiverse</div>
          <div className="text-[9.5px] text-slate-500 tracking-wide">AI FINANCIAL INTELLIGENCE</div>
        </div>
      </div>

      {/* presets */}
      <div className="flex items-center gap-2 px-1 mb-2">
        <Layers size={12} className="text-glow-violet" />
        <span className="panel-title">Quick analyses</span>
      </div>
      <div className="space-y-1">
        {PRESETS.map((s) => (
          <button
            key={s.id}
            disabled={running}
            onClick={() => run({ query: s.query })}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-white/5 transition-colors disabled:opacity-40 group"
          >
            <span className="text-[15px]">{s.emoji}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-slate-200 truncate group-hover:text-white">{s.label}</div>
              <div className="text-[9px] text-slate-600 uppercase tracking-wide">{s.tag}</div>
            </div>
          </button>
        ))}
      </div>

      {/* history */}
      <div className="flex items-center gap-2 px-1 mt-4 mb-2">
        <History size={12} className="text-glow-cyan" />
        <span className="panel-title">History</span>
        <span className="ml-auto text-[10px] text-slate-600 tabular">{history.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
        {history.length === 0 && <div className="text-[10.5px] text-slate-600 px-1 py-2">Saved analyses appear here.</div>}
        {history.map((h) => (
          <div key={h.id} className="group flex items-start gap-1.5 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-colors">
            <button disabled={running} onClick={() => run({ query: h.query })} className="min-w-0 flex-1 text-left disabled:opacity-40">
              <div className="text-[11px] text-slate-300 truncate group-hover:text-white">{h.query}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[9px] text-slate-600">
                  {new Date(h.ts).toLocaleDateString([], { month: "short", day: "numeric" })}
                </span>
                {h.recommendation && (
                  <span className="text-[9px] font-bold tracking-wide" style={{ color: REC_COLOR[h.recommendation] ?? "#94a3b8" }}>
                    {h.recommendation}
                  </span>
                )}
              </div>
            </button>
            <button onClick={() => deleteHistory(h.id)} className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-glow-red transition-opacity mt-0.5">
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-2 pt-2 border-t border-line flex items-center gap-2 px-1">
        <Activity size={12} className={running ? "text-glow-green live-dot" : "text-slate-600"} />
        <span className="text-[10px] text-slate-500">
          {running ? "Worlds analyzing…" : status === "done" ? "Analysis complete" : "Idle"}
        </span>
      </div>
    </aside>
  );
}
