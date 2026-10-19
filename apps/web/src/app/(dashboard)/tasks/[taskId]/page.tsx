"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, AIEmployee, Task } from "@/lib/api";

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-slate-100 text-slate-700 border-slate-200",
  IN_PROGRESS: "bg-blue-50 text-blue-700 border-blue-200",
  WAITING_FOR_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  CANCELLED: "bg-slate-100 text-slate-400 border-slate-200",
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  WAITING_FOR_APPROVAL: "Waiting Approval",
  COMPLETED: "Completed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

const STEP_DOT: Record<string, string> = {
  RECEIVED: "bg-slate-400",
  PLANNING: "bg-indigo-500",
  WAITING_FOR_TOOL: "bg-sky-500",
  EXECUTING: "bg-blue-600",
  VERIFYING: "bg-violet-500",
  WAITING_FOR_APPROVAL: "bg-amber-500",
  COMPLETED: "bg-emerald-500",
  FAILED: "bg-rose-500",
};

function fmt(date?: string) {
  if (!date) return "—";
  try {
    return new Date(date).toLocaleString();
  } catch {
    return "—";
  }
}

export default function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [task, setTask] = useState<Task | null>(null);
  const [employees, setEmployees] = useState<AIEmployee[]>([]);
  const [selectedClone, setSelectedClone] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!companyId || !taskId) return;
    try {
      const res = await api.getTask(companyId, taskId);
      setTask(res.task);
      setSelectedClone((prev) => prev || res.task.assignedEmployee?.id || "");
    } catch (err: any) {
      setError(err?.message || "Unable to load task.");
    } finally {
      setLoading(false);
    }
  }, [companyId, taskId]);

  useEffect(() => {
    load();
    if (companyId) {
      api.getEmployees(companyId).then((r) => setEmployees(r.employees || [])).catch(() => {});
    }
  }, [load, companyId]);

  // Poll while the Clone is working
  useEffect(() => {
    if (task?.status !== "IN_PROGRESS") return;
    const id = setInterval(load, 2500);
    return () => clearInterval(id);
  }, [task?.status, load]);

  async function handleExecute() {
    if (!companyId || !taskId) return;
    setRunning(true);
    setError("");
    setTask((t) => (t ? { ...t, status: "IN_PROGRESS" } : t));
    try {
      const reassign = selectedClone && selectedClone !== task?.assignedEmployee?.id ? selectedClone : undefined;
      const res = await api.executeTask(companyId, taskId, reassign);
      setTask(res.task);
    } catch (err: any) {
      setError(err?.message || "Execution failed.");
      await load();
    } finally {
      setRunning(false);
    }
  }

  async function handleCancel() {
    if (!companyId || !taskId) return;
    try {
      await api.cancelTask(companyId, taskId);
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to cancel task.");
    }
  }

  if (loading) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-4">
        <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <Link href="/tasks" className="text-xs font-mono text-blue-600 hover:underline">← Back to Task Queue</Link>
        <div className="mt-4 bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm text-rose-700">{error || "Task not found."}</div>
      </div>
    );
  }

  const isRunning = running || task.status === "IN_PROGRESS";
  const canExecute = !isRunning && !!selectedClone;
  const hasRun = (task.runCount || 0) > 0 || (task.executionLog?.length || 0) > 0;
  const executeLabel = isRunning
    ? "Executing…"
    : task.status === "COMPLETED" || task.status === "FAILED" || task.status === "CANCELLED" || hasRun
    ? "Re-run Task"
    : "Execute Task";

  return (
    <div className="min-h-screen bg-slate-50 sm:bg-transparent">
      <div className="px-2 py-2 sm:p-6 max-w-5xl mx-auto space-y-4 font-sans">
        <Link href="/tasks" id="back-to-tasks" className="inline-flex items-center gap-1 text-xs font-mono text-slate-500 hover:text-slate-900">
          ← Task Queue
        </Link>

        {/* Header */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded-md font-bold text-[10px] font-mono ${STATUS_STYLES[task.status] || ""}`}>
                  <span className={isRunning ? "animate-pulse" : ""}>●</span>
                  {STATUS_LABELS[task.status] || task.status}
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-500 border border-slate-200 rounded-md px-2 py-0.5">{task.priority}</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 mt-2">{task.title}</h1>
              <p className="text-[11px] font-mono text-slate-400 mt-1">
                Created {fmt(task.createdAt)} · Runs: {task.runCount || 0}
                {task.tokenUsage ? ` · ${task.tokenUsage} tokens` : ""}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2 sm:min-w-[260px]">
              <select
                id="task-clone-select"
                value={selectedClone}
                disabled={isRunning}
                onChange={(e) => setSelectedClone(e.target.value)}
                className="h-9 w-full px-3 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                <option value="">Select a Clone…</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id} disabled={e.status === "PAUSED"}>
                    {e.name} — {e.role}{e.status === "PAUSED" ? " (paused)" : ""}
                  </option>
                ))}
              </select>
              <div className="flex gap-2 w-full">
                <button
                  id="execute-task-btn"
                  onClick={handleExecute}
                  disabled={!canExecute}
                  className="flex-1 inline-flex items-center justify-center gap-2 h-9 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  {isRunning ? (
                    <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <span>▶</span>
                  )}
                  {executeLabel}
                </button>
                {task.status !== "CANCELLED" && task.status !== "COMPLETED" && (
                  <button
                    id="cancel-task-btn"
                    onClick={handleCancel}
                    disabled={isRunning}
                    className="h-9 px-3 border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-[12px] text-rose-700">{error}</div>
        )}

        {task.status === "WAITING_FOR_APPROVAL" && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-[12px] text-amber-800">
              The Clone paused on a sensitive action and needs your sign-off.
            </p>
            <Link href="/approvals" className="text-[11px] font-semibold text-amber-800 underline whitespace-nowrap">Review approvals →</Link>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Brief */}
          <section className="lg:col-span-1 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Assigned Clone</h2>
              <p className="text-sm font-semibold text-slate-900 mt-1">
                {task.assignedEmployee?.name ? `${task.assignedEmployee.name}` : <span className="text-slate-400">Unassigned</span>}
              </p>
              {task.assignedEmployee?.role && <p className="text-[11px] text-slate-500">{task.assignedEmployee.role}</p>}
            </div>
            <div>
              <h2 className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Description</h2>
              <p className="text-[13px] text-slate-700 mt-1 whitespace-pre-wrap leading-relaxed">{task.description}</p>
            </div>
            {task.naturalPrompt && (
              <div>
                <h2 className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Instructions</h2>
                <p className="text-[12px] font-mono text-slate-600 mt-1 whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-lg p-3">{task.naturalPrompt}</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
              <div>
                <div className="text-slate-400">Started</div>
                <div className="text-slate-700">{fmt(task.startedAt)}</div>
              </div>
              <div>
                <div className="text-slate-400">Completed</div>
                <div className="text-slate-700">{fmt(task.completedAt)}</div>
              </div>
            </div>
          </section>

          {/* Execution */}
          <section className="lg:col-span-2 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
            <h2 className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Execution Log</h2>

            {task.result && (
              <div className="mt-3 bg-emerald-50/60 border border-emerald-200 rounded-lg p-3">
                <div className="text-[10px] uppercase tracking-wide font-bold text-emerald-700">Result</div>
                <p className="text-[13px] text-emerald-900 mt-1">{task.result}</p>
              </div>
            )}
            {task.error && (
              <div className="mt-3 bg-rose-50 border border-rose-200 rounded-lg p-3 text-[12px] text-rose-700">{task.error}</div>
            )}

            {isRunning && !(task.executionLog?.length) && (
              <div className="mt-6 flex items-center gap-3 text-[12px] text-blue-700">
                <span className="w-4 h-4 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                {task.assignedEmployee?.name || "The Clone"} is working on this task…
              </div>
            )}

            {!isRunning && !(task.executionLog?.length) && (
              <div className="mt-6 text-center py-10 border border-dashed border-slate-200 rounded-lg">
                <p className="text-[13px] font-semibold text-slate-700">Not executed yet</p>
                <p className="text-[11px] text-slate-400 mt-1">Pick a Clone and hit “Execute Task” to start.</p>
              </div>
            )}

            {!!task.executionLog?.length && (
              <ol className="mt-4 relative border-l border-slate-200 ml-2 space-y-4">
                {task.executionLog.map((s, i) => (
                  <li key={`${s.stepIndex}-${i}`} className="ml-4">
                    <span className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${STEP_DOT[s.state] || "bg-slate-400"}`} />
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-slate-500">{s.state}</span>
                      <span className="text-[10px] font-mono text-slate-300">{fmt(s.timestamp)}</span>
                    </div>
                    <p className="text-[12px] text-slate-700 mt-0.5">{s.details}</p>
                    {s.toolCall?.toolName && (
                      <details className="mt-1.5 group">
                        <summary className="text-[11px] font-mono text-blue-600 cursor-pointer select-none">{s.toolCall.toolName}</summary>
                        <pre className="mt-1 text-[10px] bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto">
                          {JSON.stringify({ args: s.toolCall.args, result: s.toolCall.result }, null, 2)}
                        </pre>
                      </details>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
