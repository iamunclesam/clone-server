"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

const MEMORY_ENTRIES = [
  {
    id: "mem-1",
    employee: "Alex Vance (AI CTO)",
    key: "codebase.architecture.auth_pattern",
    value: "All public API routes must use Bearer JWT authentication via middleware/auth.ts. Prisma models use standard cuid() identifiers.",
    type: "CODE_POLICY",
    updated: "2 hours ago",
    confidence: "99%",
  },
  {
    id: "mem-2",
    employee: "Maya Lin (AI CMO)",
    key: "company.brand.tone_guidelines",
    value: "Brand voice is confident, technical yet accessible, direct, and zero fluff. Highlight safety, SOC-2 compliance, and autonomy.",
    type: "BRAND_POLICY",
    updated: "1 day ago",
    confidence: "95%",
  },
  {
    id: "mem-3",
    employee: "Jordan Reed (AI SDR)",
    key: "sales.icp.target_criteria",
    value: "Target companies with 10-250 employees in Software, SaaS, FinTech. Key buyer personas: Founder, CTO, VP Engineering.",
    type: "ICP_PREFERENCE",
    updated: "3 days ago",
    confidence: "92%",
  },
  {
    id: "mem-4",
    employee: "Alex Vance (AI CTO)",
    key: "devops.database.mongodb_config",
    value: "MongoDB connection string uses TLS with replica set. Mongoose models are compiled in @clone/database package.",
    type: "INFRASTRUCTURE",
    updated: "4 hours ago",
    confidence: "98%",
  },
];

export default function MemoryPage() {
  const { activeCompany } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("ALL");
  const [liveFacts, setLiveFacts] = useState<Array<{
    id: string;
    employee: string;
    key: string;
    value: string;
    type: string;
    updated: string;
    confidence: string;
  }>>([]);

  useEffect(() => {
    if (!activeCompany?.id) return;
    api
      .getDiscoveryStatus(activeCompany.id)
      .then((res) => {
        if (Array.isArray(res.facts) && res.facts.length > 0) {
          setLiveFacts(
            res.facts.map((f: any) => ({
              id: f.id || f.key,
              employee: `Nora Knowledge (${f.knowledgeDomain || "general"})`,
              key: f.key,
              value: f.content,
              type: f.kind || "VERIFIED",
              updated: f.lastVerifiedAt ? new Date(f.lastVerifiedAt).toLocaleString() : "recently",
              confidence: `${Math.round((f.confidence ?? 0.9) * 100)}%`,
            }))
          );
        }
      })
      .catch(() => null);
  }, [activeCompany?.id]);

  const combinedEntries = liveFacts.length > 0 ? liveFacts : MEMORY_ENTRIES;

  const filtered = combinedEntries.filter((mem) => {
    const matchesSearch =
      mem.key.toLowerCase().includes(search.toLowerCase()) ||
      mem.value.toLowerCase().includes(search.toLowerCase()) ||
      mem.employee.toLowerCase().includes(search.toLowerCase());
    const matchesType = selectedType === "ALL" || mem.type === selectedType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Long-Term Shared Memory Inspector</h1>
          <p className="text-xs font-mono text-slate-500 mt-1">
            Retained knowledge vectors across AI Employees in {activeCompany?.name || "Your Workspace"}
          </p>
        </div>

        <button
          onClick={() => alert("Injecting custom memory vector...")}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-xs"
        >
          + Inject Memory Vector
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <input
          type="text"
          placeholder="Search memory key, value, or employee..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-80 bg-white border border-slate-200/90 rounded-lg px-3.5 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400 shadow-xs"
        />

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {["ALL", "CODE_POLICY", "BRAND_POLICY", "ICP_PREFERENCE", "INFRASTRUCTURE"].map((t) => (
            <button
              key={t}
              onClick={() => setSelectedType(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer border shadow-xs ${
                selectedType === t
                  ? "bg-slate-900 text-white border-slate-900 font-semibold"
                  : "bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Memory Cards */}
      <div className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-100 overflow-hidden shadow-xs">
        {filtered.map((mem) => (
          <div key={mem.id} className="p-5 space-y-2.5 hover:bg-slate-50/50 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="font-mono text-xs font-bold text-blue-600 flex items-center gap-2">
                <svg className="w-3.5 h-3.5 text-blue-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <ellipse cx="12" cy="5" rx="9" ry="3" />
                  <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                  <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                </svg>
                <span>{mem.key}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 border bg-purple-50 text-purple-700 border-purple-200 text-[10px] font-mono font-bold rounded-md">
                  {mem.type}
                </span>
                <span className="text-[10px] font-mono text-slate-400">Confidence: {mem.confidence}</span>
              </div>
            </div>

            <p className="text-xs font-mono text-slate-800 bg-slate-50 p-3.5 rounded-lg border border-slate-200/80 leading-relaxed">
              "{mem.value}"
            </p>

            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-1">
              <span>Employee: <strong className="text-slate-800">{mem.employee}</strong></span>
              <span>Updated {mem.updated}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
