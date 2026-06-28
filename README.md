# 🌐 Market Multiverse

An **AI-native financial-intelligence platform** where a living ecosystem of
specialized, multimodal **AI Worlds** collaborate in real time — they collect
information across modalities, message and challenge each other, and a **Chief
Investment Officer** synthesizes everything into an **explainable** recommendation.

> This is **not** another chatbot. Ask _"Should I buy NVIDIA?"_ or _"What happens
> if the Fed cuts rates?"_ and watch ten worlds reason in parallel, light up the
> intelligence graph, and produce a BUY/HOLD/SELL call with the evidence for **and**
> against it, three scenarios, and a full reasoning trail.

---

## ✨ What it does

- **10 specialist worlds + a Chief Investment Officer**: News, Social, Vision, Video,
  Filings, Macro, Market Data, Crypto, Risk, Devil's Advocate → CIO.
- **Real collaboration** — worlds run in dependency-ordered **parallel waves** and
  reference / challenge each other's findings through the orchestrator (not sequential
  prompt chaining). The Devil's Advocate exists only to disagree.
- **Live Intelligence Graph** — every world is a node animating through
  `reading → analyzing → messaging → questioning → done`; edges light up when
  information (or a challenge) flows between worlds.
- **Multimodal** — drop charts, candlestick screenshots, slides, infographics or
  filings; each modality is analyzed independently before entering the shared reasoning.
- **Streaming everything** — reasoning tokens, inter-world messages, the market
  dashboard, the scenario engine and confidence all update live over **SSE**.
- **Scenario Engine** — every analysis projects **three futures** (Optimistic / Base /
  Worst) with probability, market / sector / crypto impact and a risk score.
- **Explainability** — the report answers _why_, _which world proposed it_, _what
  supports it_, _what contradicts it_ and _how confident_ — evidence is attributed to
  the world that produced it.
- **Recommendation** — a clear STRONG BUY → AVOID call with a conviction score,
  executive summary, actionable insights, risk score and black-swan probability.

## 🧱 Stack

| Layer    | Tech |
|----------|------|
| Frontend | Next.js 14 (App Router), TypeScript, TailwindCSS, React Flow, Framer Motion, Zustand |
| Backend  | Next.js Route Handler with **Server-Sent Events** streaming + a parallel-wave orchestrator |
| LLM      | **Cerebras Cloud** (`gemma-4-31b`, ultra-fast inference) with a deterministic **offline simulation** fallback |

## 🚀 Run it

```bash
npm install
npm run dev
# open http://localhost:3000
```

With **no API key** the app runs in **Simulation mode** — fully offline, fully
cinematic, zero cost — ideal for a live demo.

### Use real AI (Cerebras)

```bash
cp .env.example .env
# then set:
CEREBRAS_API_KEY=csk-...      # from https://cloud.cerebras.ai
CEREBRAS_MODEL=gemma-4-31b    # verified working on Cerebras
```

The top bar shows whether each run used **Cerebras** (live) or the **Simulation**
engine. Set `FORCE_SIMULATION=1` to force offline mode even with a key.

## 🗺️ Architecture

```
src/
  app/
    page.tsx                 # command-center terminal layout
    api/simulate/route.ts    # SSE streaming endpoint
  lib/
    agents/
      types.ts               # domain + streaming-protocol types
      registry.ts            # the 10 worlds + CIO and the interaction graph (DAG)
      prompts.ts             # per-world role prompts + output contract
      llm.ts                 # Cerebras (OpenAI-compatible) streaming client
      simulation.ts          # deterministic offline engine (recommendation + scenarios)
      orchestrator.ts        # runs the DAG in parallel waves, emits the stream
    store.ts                 # zustand store + live event reducer
    useRunSimulation.ts      # fetch + SSE consumer (useRunAnalysis)
  components/                # graph, scenario engine, dashboard, logs, report, sidebar …
```

### How the multi-world flow works

1. **Vision World** runs first (analyzes any uploaded media for everyone).
2. The orchestrator computes which worlds have their dependencies satisfied and runs
   each such **wave in parallel** (`Promise.all`): collectors (News, Social, Filings,
   Macro…) first, then Market Data → Crypto, then Risk, then the Devil's Advocate.
3. Each world streams a reasoning narrative, then structured JSON (market impacts,
   evidence for/against, and notes/questions to other worlds).
4. The **Chief Investment Officer** resolves conflicts (Risk vs Devil's Advocate),
   then publishes the recommendation, attributed evidence and three scenarios.

## 🎬 Demo flow

Type **"Analyze NVIDIA."** → every world activates → reasoning streams in → edges light
up as worlds message and question each other → the market dashboard and scenario engine
fill in → the CIO publishes a **BUY/HOLD/SELL** recommendation with the evidence for and
against it. Click any node to inspect that world's full reasoning.
