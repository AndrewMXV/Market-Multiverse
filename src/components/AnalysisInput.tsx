"use client";

import { useCallback, useRef, useState } from "react";
import { Search, Square, ImagePlus, X, FileText, Sparkles } from "lucide-react";
import { useSim } from "@/lib/store";
import { useRunAnalysis } from "@/lib/useRunSimulation";
import { PRESETS } from "@/lib/scenarios";
import type { AnalysisRequest } from "@/lib/agents/types";

interface Attachment {
  kind: "image" | "doc";
  name: string;
  dataUrl?: string;
  text?: string;
}

export function AnalysisInput() {
  const status = useSim((s) => s.status);
  const query = useSim((s) => s.query);
  const { run, cancel } = useRunAnalysis();
  const [text, setText] = useState("");
  const [atts, setAtts] = useState<Attachment[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const running = status === "running";

  const onFiles = useCallback(async (files: FileList | null) => {
    if (!files) return;
    const next: Attachment[] = [];
    for (const f of Array.from(files).slice(0, 6)) {
      if (f.type.startsWith("image/")) {
        const dataUrl = await new Promise<string>((res) => {
          const r = new FileReader();
          r.onload = () => res(r.result as string);
          r.readAsDataURL(f);
        });
        next.push({ kind: "image", name: f.name, dataUrl });
      } else if (f.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(f.name)) {
        const t = await f.text();
        next.push({ kind: "doc", name: f.name, text: t.slice(0, 6000) });
      } else {
        next.push({ kind: "doc", name: f.name, text: `(Attached filing/report: ${f.name})` });
      }
    }
    setAtts((a) => [...a, ...next].slice(0, 8));
  }, []);

  const submit = useCallback(() => {
    const q = (text || query).trim();
    if (!q || running) return;
    const req: AnalysisRequest = {
      query: q,
      images: atts.filter((a) => a.kind === "image" && a.dataUrl).map((a) => a.dataUrl!),
      documents: atts.filter((a) => a.kind === "doc").map((a) => ({ name: a.name, text: a.text ?? "" })),
    };
    run(req);
  }, [text, query, atts, running, run]);

  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-glow-violet" />
          <span className="panel-title">Ask the Multiverse</span>
        </div>
        <span className="text-[10px] text-slate-500">11 worlds · multimodal · streaming</span>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFiles(e.dataTransfer.files);
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
          }}
          placeholder="Enter a ticker, asset, or question…  e.g. 'Should I buy NVIDIA?' · 'What happens if the Fed cuts rates?' — or drop charts, slides & filings here."
          rows={3}
          className="w-full resize-none bg-bg-soft/60 border border-line rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-glow-violet/50 transition-colors"
        />
      </div>

      {atts.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {atts.map((a, i) => (
            <div key={i} className="group relative flex items-center gap-1.5 rounded-lg glass-soft pl-1.5 pr-2 py-1">
              {a.kind === "image" && a.dataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.dataUrl} alt={a.name} className="h-6 w-6 rounded object-cover" />
              ) : (
                <FileText size={14} className="text-glow-cyan" />
              )}
              <span className="text-[10px] text-slate-300 max-w-[120px] truncate">{a.name}</span>
              <button onClick={() => setAtts((arr) => arr.filter((_, j) => j !== i))} className="text-slate-500 hover:text-glow-red">
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((s) => (
          <button
            key={s.id}
            onClick={() => setText(s.query)}
            disabled={running}
            className="text-[11px] px-2 py-1 rounded-lg glass-soft text-slate-300 hover:border-glow-cyan/40 hover:text-white transition-colors disabled:opacity-40"
          >
            <span className="mr-1">{s.emoji}</span>
            {s.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,.txt,.md,.csv,.pdf"
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={running}
          className="flex items-center gap-1.5 text-[12px] px-2.5 py-2 rounded-xl glass-soft text-slate-300 hover:text-white transition-colors disabled:opacity-40"
          title="Attach charts, slides, screenshots, filings"
        >
          <ImagePlus size={15} />
          Media
        </button>

        {running ? (
          <button
            onClick={cancel}
            className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl bg-glow-red/15 text-glow-red border border-glow-red/30 hover:bg-glow-red/25 transition-colors"
          >
            <Square size={15} /> Stop analysis
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={!(text || query).trim()}
            className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl text-bg disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            style={{ background: "linear-gradient(90deg,#22d3ee,#8b5cf6)", boxShadow: "0 0 24px -6px rgba(139,92,246,0.6)" }}
          >
            <Search size={15} />
            Analyze
          </button>
        )}
      </div>
      <div className="mt-1.5 text-[10px] text-slate-600">⌘/Ctrl+Enter to analyze · 10 worlds collaborate, the CIO decides</div>
    </div>
  );
}
