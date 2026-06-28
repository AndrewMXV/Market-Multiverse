"use client";

import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { AnalysisInput } from "@/components/AnalysisInput";
import { AgentGraph } from "@/components/AgentGraph";
import { ScenarioEngine } from "@/components/ScenarioEngine";
import { LiveLogs } from "@/components/LiveLogs";
import { MarketDashboard } from "@/components/MarketDashboard";
import { ReportPanel } from "@/components/ReportPanel";

export default function Page() {
  return (
    <div className="h-screen w-screen p-3 flex flex-col gap-3 overflow-hidden">
      <TopBar />

      <div className="flex-1 min-h-0 flex gap-3">
        {/* Left sidebar */}
        <Sidebar />

        {/* Center column */}
        <main className="flex-1 min-w-0 flex flex-col gap-3">
          <AnalysisInput />

          {/* intelligence graph + scenario engine */}
          <div className="flex-1 min-h-0 flex gap-3">
            <div className="flex-1 min-w-0 glass rounded-2xl overflow-hidden">
              <AgentGraph />
            </div>
            <div className="w-[238px] shrink-0">
              <ScenarioEngine />
            </div>
          </div>

          {/* market dashboard + logs */}
          <div className="h-[240px] shrink-0 flex gap-3">
            <div className="flex-1 min-w-0">
              <MarketDashboard />
            </div>
            <div className="w-[360px] shrink-0">
              <LiveLogs />
            </div>
          </div>
        </main>

        {/* Right panel */}
        <div className="w-[340px] shrink-0">
          <ReportPanel />
        </div>
      </div>
    </div>
  );
}
