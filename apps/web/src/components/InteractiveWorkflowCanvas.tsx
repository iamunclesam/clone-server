"use client";

import { useState, useCallback, useMemo } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  Node,
  Edge,
  BackgroundVariant,
  Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

// ─── CUSTOM REACT FLOW NODES ───────────────────────────────────────────────

function TriggerNode({ data, selected }: { data: any; selected?: boolean }) {
  return (
    <div
      className={`bg-white border rounded-xl text-left p-3.5 shadow-xs min-w-[190px] font-sans transition-all ${
        selected ? "border-blue-600 ring-2 ring-blue-100" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-blue-50 border-blue-200/80 text-blue-700">
          TRIGGER
        </span>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border bg-emerald-50 border-emerald-200/80 text-emerald-700 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          READY
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 leading-tight truncate">{data.label || "GitHub Webhook"}</div>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">{data.subtitle || "pull_request.opened"}</div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2.5 !h-2.5 !bg-blue-600 !border-2 !border-white" />
    </div>
  );
}

function AgentNode({ data, selected }: { data: any; selected?: boolean }) {
  return (
    <div
      className={`bg-white border rounded-xl text-left p-3.5 shadow-xs min-w-[190px] font-sans transition-all ${
        selected ? "border-indigo-600 ring-2 ring-indigo-100" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2.5 !h-2.5 !bg-indigo-600 !border-2 !border-white" />
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-indigo-50 border-indigo-200/80 text-indigo-700">
          AI AGENT
        </span>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border bg-blue-50 border-blue-200/80 text-blue-700 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          ACTIVE
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-[11px] font-mono font-bold shrink-0">
          {data.avatar || "AV"}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 leading-tight truncate">{data.label || "Sarah Chen"}</div>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">{data.subtitle || "CTO"}</div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2.5 !h-2.5 !bg-indigo-600 !border-2 !border-white" />
    </div>
  );
}

function MicroVMNode({ data, selected }: { data: any; selected?: boolean }) {
  return (
    <div
      className={`bg-white border rounded-xl text-left p-3.5 shadow-xs min-w-[190px] font-sans transition-all ${
        selected ? "border-emerald-600 ring-2 ring-emerald-100" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2.5 !h-2.5 !bg-emerald-600 !border-2 !border-white" />
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-emerald-50 border-emerald-200/80 text-emerald-700">
          MICROVM
        </span>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border bg-emerald-50 border-emerald-200/80 text-emerald-700 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          RUNNING
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 leading-tight truncate">{data.label || "E2B Sandbox"}</div>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">{data.subtitle || "npm test"}</div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2.5 !h-2.5 !bg-emerald-600 !border-2 !border-white" />
    </div>
  );
}

function ApprovalNode({ data, selected }: { data: any; selected?: boolean }) {
  return (
    <div
      className={`bg-white border rounded-xl text-left p-3.5 shadow-xs min-w-[190px] font-sans transition-all ${
        selected ? "border-amber-500 ring-2 ring-amber-100" : "border-amber-300/80 hover:border-amber-400"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2.5 !h-2.5 !bg-amber-500 !border-2 !border-white" />
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-amber-50 border-amber-200/80 text-amber-800">
          GOVERNANCE
        </span>
        <span className="text-[10px] font-mono font-bold text-amber-700 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          WAITING
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-amber-700 text-white flex items-center justify-center shrink-0">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 leading-tight truncate">{data.label || "Founder Gate"}</div>
          <div className="text-[10px] text-amber-700 font-mono mt-0.5 truncate">{data.subtitle || "github.create_pr"}</div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2.5 !h-2.5 !bg-amber-500 !border-2 !border-white" />
    </div>
  );
}

function ActionNode({ data, selected }: { data: any; selected?: boolean }) {
  return (
    <div
      className={`bg-white border rounded-xl text-left p-3.5 shadow-xs min-w-[190px] font-sans transition-all ${
        selected ? "border-blue-600 ring-2 ring-blue-100" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2.5 !h-2.5 !bg-blue-600 !border-2 !border-white" />
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-blue-50 border-blue-200/80 text-blue-700">
          DISPATCH
        </span>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border bg-slate-100 border-slate-200 text-slate-600">
          QUEUED
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 leading-tight truncate">{data.label || "Slack Dispatch"}</div>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">{data.subtitle || "#engineering"}</div>
        </div>
      </div>
    </div>
  );
}

// ─── INITIAL REACT FLOW DATA ───────────────────────────────────────────────

const INITIAL_NODES: Node[] = [
  {
    id: "trigger-1",
    type: "trigger",
    position: { x: 50, y: 140 },
    data: { label: "GitHub Webhook", subtitle: "pull_request.opened" },
  },
  {
    id: "agent-1",
    type: "agent",
    position: { x: 280, y: 140 },
    data: { label: "Sarah Chen", subtitle: "Chief Technology Officer", avatar: "SC" },
  },
  {
    id: "microvm-1",
    type: "microvm",
    position: { x: 530, y: 50 },
    data: { label: "E2B Sandbox", subtitle: "AST vulnerability scan" },
  },
  {
    id: "agent-2",
    type: "agent",
    position: { x: 530, y: 230 },
    data: { label: "Maya Patel", subtitle: "Chief Marketing Officer", avatar: "MP" },
  },
  {
    id: "gate-1",
    type: "approval",
    position: { x: 780, y: 50 },
    data: { label: "Founder Gate", subtitle: "github.create_pull_request" },
  },
  {
    id: "action-1",
    type: "action",
    position: { x: 780, y: 230 },
    data: { label: "Slack Notification", subtitle: "#engineering-alerts" },
  },
];

const INITIAL_EDGES: Edge[] = [
  { id: "e1-2", source: "trigger-1", target: "agent-1", animated: true, style: { stroke: "#2563eb", strokeWidth: 2 } },
  { id: "e2-3", source: "agent-1", target: "microvm-1", animated: true, style: { stroke: "#4f46e5", strokeWidth: 2 } },
  { id: "e2-4", source: "agent-1", target: "agent-2", animated: true, style: { stroke: "#4f46e5", strokeWidth: 2 } },
  { id: "e3-5", source: "microvm-1", target: "gate-1", animated: true, style: { stroke: "#059669", strokeWidth: 2 } },
  { id: "e4-6", source: "agent-2", target: "action-1", animated: true, style: { stroke: "#059669", strokeWidth: 2 } },
];

export default function InteractiveWorkflowCanvas() {
  const nodeTypes = useMemo(
    () => ({
      trigger: TriggerNode,
      agent: AgentNode,
      microvm: MicroVMNode,
      approval: ApprovalNode,
      action: ActionNode,
    }),
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);
  const [selectedNode, setSelectedNode] = useState<Node | null>(INITIAL_NODES[1]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: "#2563eb", strokeWidth: 2 } }, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((_: any, node: Node) => {
    setSelectedNode(node);
  }, []);

  const addCustomNode = (type: "agent" | "microvm" | "approval" | "action") => {
    const id = `${type}-${Date.now()}`;
    const newNode: Node = {
      id,
      type,
      position: { x: Math.random() * 400 + 200, y: Math.random() * 200 + 50 },
      data: {
        label: type === "agent" ? "New AI Teammate" : type === "microvm" ? "New MicroVM Sandbox" : type === "approval" ? "Governance Gate" : "Tool Action",
        subtitle: type === "agent" ? "Operational Role" : "Execution Unit",
        avatar: "AI",
      },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  return (
    <div className="space-y-4 font-sans text-slate-900">
      {/* React Flow Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-white border border-slate-200/90 rounded-xl shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Interactive Workflow Engine
            </span>
          </div>
          <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
            {nodes.length} Nodes • {edges.length} Connectors
          </span>
        </div>

        {/* Node Spawners */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Add:</span>
          <button
            onClick={() => addCustomNode("agent")}
            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium rounded-lg cursor-pointer transition-all shadow-xs"
          >
            + Teammate
          </button>
          <button
            onClick={() => addCustomNode("microvm")}
            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium rounded-lg cursor-pointer transition-all shadow-xs"
          >
            + Sandbox
          </button>
          <button
            onClick={() => addCustomNode("approval")}
            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium rounded-lg cursor-pointer transition-all shadow-xs"
          >
            + Gate
          </button>
          <button
            onClick={() => addCustomNode("action")}
            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium rounded-lg cursor-pointer transition-all shadow-xs"
          >
            + Action
          </button>
        </div>
      </div>

      {/* Main Flow Canvas Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* React Flow Container */}
        <div className="lg:col-span-3 bg-white border border-slate-200/90 rounded-xl shadow-xs h-[500px] relative overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            fitView
            fitViewOptions={{ padding: 0.2 }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#cbd5e1" />
            <Controls className="!bg-white !border !border-slate-200 !shadow-xs !rounded-lg" />
          </ReactFlow>
        </div>

        {/* Selected Node Inspector */}
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 flex flex-col justify-between font-sans space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-900">Node Properties</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold">{selectedNode?.type?.toUpperCase()}</span>
            </div>

            {selectedNode ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Node Title</label>
                  <input
                    type="text"
                    value={(selectedNode.data as any).label || ""}
                    onChange={(e) => {
                      const newLabel = e.target.value;
                      setNodes((nds) =>
                        nds.map((n) => (n.id === selectedNode.id ? { ...n, data: { ...n.data, label: newLabel } } : n))
                      );
                      setSelectedNode({ ...selectedNode, data: { ...selectedNode.data, label: newLabel } });
                    }}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 text-xs text-slate-900 rounded-lg focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Subtitle / Event</label>
                  <input
                    type="text"
                    value={(selectedNode.data as any).subtitle || ""}
                    onChange={(e) => {
                      const newSub = e.target.value;
                      setNodes((nds) =>
                        nds.map((n) => (n.id === selectedNode.id ? { ...n, data: { ...n.data, subtitle: newSub } } : n))
                      );
                      setSelectedNode({ ...selectedNode, data: { ...selectedNode.data, subtitle: newSub } });
                    }}
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 text-xs text-slate-900 rounded-lg focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all"
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Node ID:</span>
                    <span className="text-slate-800 font-bold">{selectedNode.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Position X:</span>
                    <span className="text-slate-800">{Math.round(selectedNode.position.x)}px</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Position Y:</span>
                    <span className="text-slate-800">{Math.round(selectedNode.position.y)}px</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 text-center py-6">
                Click any node in the canvas to inspect properties.
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Connect nodes by dragging handles. Reposition by dragging nodes.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
