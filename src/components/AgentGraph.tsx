"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  BackgroundVariant,
  type Edge,
  type Node,
  type NodeTypes,
} from "reactflow";
import "reactflow/dist/style.css";
import { AGENTS, AGENT_ORDER, GRAPH_EDGES } from "@/lib/agents/registry";
import { useSim } from "@/lib/store";
import { AgentNodeView } from "./AgentNode";
import { Activity } from "lucide-react";

const nodeTypes: NodeTypes = { agent: AgentNodeView };

const W = 1320;
const H = 860;

export function AgentGraph() {
  const activeEdges = useSim((s) => s.activeEdges);
  const agents = useSim((s) => s.agents);

  const nodes: Node[] = useMemo(
    () =>
      AGENT_ORDER.map((id) => {
        const m = AGENTS[id];
        return {
          id,
          type: "agent",
          position: { x: m.pos.x * W, y: m.pos.y * H },
          data: {},
          draggable: true,
          selectable: false,
        };
      }),
    []
  );

  const edges: Edge[] = useMemo(() => {
    return GRAPH_EDGES.map(({ source, target }) => {
      const key = `${source}->${target}`;
      const isActive = !!activeEdges[key];
      const sourceDone = agents[source]?.status === "done";
      const color = AGENTS[source].color;
      return {
        id: key,
        source,
        target,
        type: "smoothstep",
        animated: isActive,
        style: {
          stroke: isActive ? color : sourceDone ? `${color}88` : "#1f2940",
          strokeWidth: isActive ? 2.4 : 1.4,
          opacity: isActive ? 1 : sourceDone ? 0.8 : 0.5,
          transition: "stroke 0.3s, opacity 0.3s",
        },
      } as Edge;
    });
  }, [activeEdges, agents]);

  return (
    <div className="relative h-full w-full">
      <div className="absolute left-3 top-3 z-10 flex items-center gap-2 pointer-events-none">
        <Activity size={13} className="text-glow-cyan" />
        <span className="panel-title">Live Intelligence Graph · AI Worlds</span>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.12 }}
        minZoom={0.4}
        maxZoom={1.4}
        proOptions={{ hideAttribution: true }}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnScroll
        zoomOnDoubleClick={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={26} size={1} color="#1a2336" />
      </ReactFlow>
    </div>
  );
}
