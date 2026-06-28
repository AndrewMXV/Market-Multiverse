"use client";

import { Handle, Position, type NodeProps } from "reactflow";
import { motion } from "framer-motion";
import { useSim } from "@/lib/store";
import { AGENTS } from "@/lib/agents/registry";
import type { AgentId } from "@/lib/agents/types";
import { AgentIcon } from "./Icon";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  idle: "idle",
  waiting: "queued",
  reading: "reading",
  thinking: "thinking",
  analyzing: "analyzing",
  communicating: "messaging",
  questioning: "questioning",
  done: "done",
  error: "error",
};

export function AgentNodeView({ id }: NodeProps) {
  const agentId = id as AgentId;
  const meta = AGENTS[agentId];
  const rt = useSim((s) => s.agents[agentId]);
  const setSelected = useSim((s) => s.setSelectedAgent);
  const selected = useSim((s) => s.selectedAgent === agentId);

  const active = ["reading", "thinking", "analyzing", "communicating", "questioning"].includes(rt.status);
  const done = rt.status === "done";
  const color = meta.color;

  const preview = rt.reasoning.slice(-120);
  const conf = rt.result?.confidence;

  return (
    <div className="relative">
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      {active && (
        <span
          className="absolute inset-0 rounded-xl"
          style={{ boxShadow: `0 0 0 1px ${color}55, 0 0 26px -4px ${color}` }}
        />
      )}

      <motion.button
        onClick={() => setSelected(selected ? null : agentId)}
        initial={false}
        animate={{
          scale: active ? 1.02 : 1,
          opacity: rt.status === "idle" || rt.status === "waiting" ? 0.55 : 1,
        }}
        transition={{ duration: 0.25 }}
        className={cn(
          "relative w-[208px] text-left rounded-xl px-3 py-2.5 glass overflow-hidden",
          selected && "ring-1",
          "hover:border-white/20 transition-colors"
        )}
        style={{
          borderColor: active || done ? `${color}66` : undefined,
          // @ts-ignore custom prop for ring color
          "--tw-ring-color": color,
        }}
      >
        {/* shimmer while thinking */}
        {active && (
          <span
            className="pointer-events-none absolute inset-0 -translate-x-full animate-shimmer"
            style={{
              background: `linear-gradient(90deg, transparent, ${color}22, transparent)`,
            }}
          />
        )}

        <div className="flex items-center gap-2">
          <div
            className={cn("grid place-items-center h-7 w-7 rounded-lg shrink-0", active && "live-dot")}
            style={{ background: `${color}1f`, color }}
          >
            <AgentIcon name={meta.icon} size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-slate-100 truncate">{meta.name}</div>
            <div className="flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  background: done ? color : active ? color : "#475569",
                  boxShadow: active ? `0 0 8px ${color}` : undefined,
                }}
              />
              <span className="text-[9.5px] uppercase tracking-wider text-slate-400">
                {STATUS_LABEL[rt.status]}
              </span>
              {conf !== undefined && (
                <span className="ml-auto text-[10px] tabular font-medium" style={{ color }}>
                  {Math.round(conf * 100)}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* live reasoning preview */}
        {active && preview && (
          <div className="mt-2 text-[10px] leading-snug text-slate-400 line-clamp-3 font-mono">
            <span className="caret">{preview}</span>
          </div>
        )}

        {/* metrics when done */}
        {done && rt.result && (
          <div className="mt-2 flex flex-wrap gap-1">
            {Object.entries(rt.result.metrics ?? {})
              .slice(0, 2)
              .map(([k, v]) => (
                <span
                  key={k}
                  className="text-[9px] px-1.5 py-0.5 rounded-md glass-soft text-slate-300"
                >
                  <span className="text-slate-500">{k} </span>
                  <span className="font-semibold tabular">{String(v)}</span>
                </span>
              ))}
          </div>
        )}
      </motion.button>
    </div>
  );
}
