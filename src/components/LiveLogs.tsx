"use client";

import { useEffect, useRef } from "react";
import { Terminal } from "lucide-react";
import { useSim } from "@/lib/store";
import { AGENTS } from "@/lib/agents/registry";
import { cn } from "@/lib/utils";

export function LiveLogs() {
  const logs = useSim((s) => s.logs);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [logs.length]);

  return (
    <div className="glass rounded-2xl flex flex-col h-full">
      <div className="flex items-center gap-2 px-3.5 py-2 border-b border-line">
        <Terminal size={13} className="text-glow-green" />
        <span className="panel-title">Live Intelligence Log</span>
        <span className="ml-auto text-[10px] text-slate-600 tabular">{logs.length} events</span>
      </div>
      <div ref={ref} className="flex-1 overflow-y-auto px-3.5 py-2 font-mono text-[10.5px] leading-relaxed">
        {logs.length === 0 && (
          <div className="text-slate-600">$ awaiting simulation…</div>
        )}
        {logs.map((l) => {
          const color = l.agent ? AGENTS[l.agent]?.color : undefined;
          return (
            <div key={l.id} className="flex gap-2 animate-fade-up">
              <span className="text-slate-600 shrink-0">
                {new Date(l.ts).toLocaleTimeString([], { hour12: false })}
              </span>
              {l.agent && (
                <span className="shrink-0 font-semibold" style={{ color }}>
                  {AGENTS[l.agent]?.name.split(" ")[0]}
                </span>
              )}
              <span
                className={cn(
                  "min-w-0",
                  l.level === "error" ? "text-glow-red" : l.level === "warn" ? "text-glow-amber" : "text-slate-400"
                )}
              >
                {l.text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
