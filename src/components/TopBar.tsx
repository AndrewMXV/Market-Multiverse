"use client";

import { useEffect, useState } from "react";
import { Cpu, Radio, Timer, Globe } from "lucide-react";
import { useSim } from "@/lib/store";
import { AGENT_ORDER } from "@/lib/agents/registry";
import { fmtTime } from "@/lib/utils";

export function TopBar() {
  const status = useSim((s) => s.status);
  const mode = useSim((s) => s.mode);
  const model = useSim((s) => s.model);
  const startedAt = useSim((s) => s.startedAt);
  const elapsedMs = useSim((s) => s.elapsedMs);
  const agents = useSim((s) => s.agents);

  const [now, setNow] = useState(0);
  useEffect(() => {
    if (status !== "running" || !startedAt) return;
    const i = setInterval(() => setNow(Date.now() - startedAt), 100);
    return () => clearInterval(i);
  }, [status, startedAt]);

  const doneCount = AGENT_ORDER.filter((a) => agents[a].status === "done").length;
  const elapsed = status === "running" ? now : elapsedMs;

  return (
    <div className="glass rounded-2xl px-4 py-2.5 flex items-center gap-4">
      <div className="flex items-center gap-2">
        <Globe size={16} className="text-glow-cyan" />
        <span className="text-[15px] font-bold text-white">Market Multiverse</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded-md glass-soft text-glow-cyan tracking-wide">v1.0</span>
      </div>

      <div className="h-5 w-px bg-line" />

      <Stat icon={<Radio size={13} />} label="Status">
        <span
          className={
            status === "running"
              ? "text-glow-green"
              : status === "done"
              ? "text-glow-cyan"
              : status === "error"
              ? "text-glow-red"
              : "text-slate-400"
          }
        >
          {status === "running" ? "● LIVE" : status === "done" ? "COMPLETE" : status === "error" ? "ERROR" : "READY"}
        </span>
      </Stat>

      <Stat icon={<Cpu size={13} />} label="Engine">
        <span className="text-slate-200">{mode ? (mode === "live" ? model : "Simulation") : "—"}</span>
        {mode && (
          <span
            className="ml-1.5 text-[9px] px-1 py-0.5 rounded"
            style={{
              background: mode === "live" ? "#34d39922" : "#f59e0b22",
              color: mode === "live" ? "#34d399" : "#f59e0b",
            }}
          >
            {mode === "live" ? "Cerebras" : "Offline"}
          </span>
        )}
      </Stat>

      <Stat icon={<Globe size={13} />} label="Worlds">
        <span className="text-slate-200 tabular">
          {doneCount}/{AGENT_ORDER.length}
        </span>
      </Stat>

      <Stat icon={<Timer size={13} />} label="Elapsed">
        <span className="text-slate-200 tabular">{elapsed ? fmtTime(elapsed) : "—"}</span>
      </Stat>

      <div className="ml-auto text-[10px] text-slate-600">Multimodal · multi-agent · ultra-fast inference</div>
    </div>
  );
}

function Stat({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-slate-600">{icon}</span>
      <span className="text-[10px] uppercase tracking-wider text-slate-600">{label}</span>
      <span className="text-[12px] font-semibold">{children}</span>
    </div>
  );
}
