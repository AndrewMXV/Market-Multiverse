"use client";

import { useCallback, useRef } from "react";
import { useSim } from "./store";
import type { SimEvent, AnalysisRequest } from "./agents/types";

/**
 * Drives an analysis: POSTs to /api/simulate and consumes the SSE stream,
 * dispatching every event into the zustand store.
 */
export function useRunAnalysis() {
  const reset = useSim((s) => s.reset);
  const apply = useSim((s) => s.apply);
  const finish = useSim((s) => s.finish);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (req: AnalysisRequest) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      reset(req.query);

      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(req),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          apply({ type: "error", text: `Server error ${res.status}` });
          finish();
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";
          for (const frame of frames) {
            const line = frame.split("\n").find((l) => l.startsWith("data:"));
            if (!line) continue;
            const json = line.slice(5).trim();
            if (!json) continue;
            try {
              apply(JSON.parse(json) as SimEvent);
            } catch {
              /* skip malformed frame */
            }
          }
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") apply({ type: "error", text: err?.message ?? "Stream failed" });
      } finally {
        finish();
      }
    },
    [reset, apply, finish]
  );

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  return { run, cancel };
}
