"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, Task } from "@/lib/api";

const STATUS_CONFIG: Record<
  string,
  { label: string; badge: string; dot: string }
> = {
  PENDING: {
    label: "Pending",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badge: "bg-blue-50 text-blue-700 border-blue-200/80",
    dot: "bg-blue-500 animate-pulse",
  },
  WAITING_FOR_APPROVAL: {
    label: "Waiting Approval",
    badge: "bg-amber-50 text-amber-800 border-amber-200/80",
    dot: "bg-amber-500",
  },
  COMPLETED: {
    label: "Completed",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  FAILED: {
    label: "Failed",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
  },
  CANCELLED: {
    label: "Cancelled",
    badge: "bg-slate-100 text-slate-500 border-slate-200",
    dot: "bg-slate-300",
  },
};

export default function TasksPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!companyId) {
        if (mounted) {
          setTasks([]);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await api.getTasks(companyId);
        if (!mounted) return;
        setTasks(Array.isArray(res?.tasks) ? res.tasks : []);
      } catch (err: any) {
        if (!mounted) return;
        setTasks([]);
        setError(err?.message || "Unable to load tasks.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [companyId]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        !search ||
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        (t.description &&
          t.description.toLowerCase().includes(search.toLowerCase())) ||
        (t.assignedEmployee?.name &&
          t.assignedEmployee.name.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;
      if (filter === "ALL") return true;
      if (filter === "IN_PROGRESS") return t.status === "IN_PROGRESS";
      if (filter === "WAITING_FOR_APPROVAL")
        return t.status === "WAITING_FOR_APPROVAL";
      if (filter === "COMPLETED") return t.status === "COMPLETED";
      return t.status === filter;
    });
  }, [tasks, filter, search]);

  const counts = useMemo(() => {
    return {
      total: tasks.length,
      inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
      waiting: tasks.filter((t) => t.status === "WAITING_FOR_APPROVAL").length,
      completed: tasks.filter((t) => t.status === "COMPLETED").length,
    };
  }, [tasks]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1500px] mx-auto space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Tasks
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {tasks.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time directive execution log across your workforce.
          </p>
        </div>

        <Link
          href="/tasks/new"
          id="create-task-btn"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer shadow-2xs self-start sm:self-auto"
        >
          <span>+ Dispatch Task</span>
        </Link>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Total Tasks
          </div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {counts.total}
          </div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            In Flight
          </div>
          <div className="text-xl font-semibold text-blue-600 mt-1">
            {counts.inProgress}
          </div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Awaiting Approval
          </div>
          <div className="text-xl font-semibold text-amber-600 mt-1">
            {counts.waiting}
          </div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Completed
          </div>
          <div className="text-xl font-semibold text-emerald-600 mt-1">
            {counts.completed}
          </div>
        </div>
      </div>

      {/* Toolbar: Filters and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-lg border border-slate-200/60 overflow-x-auto w-full sm:w-fit">
          {[
            { id: "ALL", label: "All Tasks" },
            { id: "IN_PROGRESS", label: "In Progress" },
            { id: "WAITING_FOR_APPROVAL", label: "Awaiting Approval" },
            { id: "COMPLETED", label: "Completed" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? "bg-white text-slate-900 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8.5 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none transition-colors shadow-2xs"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200/80 rounded-xl text-rose-900 text-xs flex items-center justify-between">
          <span>{error}</span>
        </div>
      )}

      {/* Tasks Table / List */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs font-mono text-slate-400">
            Loading tasks...
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mx-auto text-sm font-semibold">
              ✓
            </div>
            <div className="text-sm font-semibold text-slate-800">
              No tasks found
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              There are no tasks matching this filter. Dispatch a new directive to trigger autonomous execution.
            </p>
            <Link
              href="/tasks/new"
              className="inline-block px-3.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium"
            >
              + Dispatch Task
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTasks.map((task) => {
              const st = STATUS_CONFIG[task.status] || STATUS_CONFIG.PENDING;
              return (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 hover:bg-slate-50/70 transition-colors gap-3 group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 mt-0.5 ${st.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </span>

                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-900 truncate group-hover:text-blue-600 transition-colors">
                        {task.title}
                      </div>
                      {task.description && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono text-slate-500 shrink-0 self-start sm:self-auto pl-7 sm:pl-0">
                    {task.assignedEmployee && (
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 text-[10px] flex items-center justify-center font-bold">
                          {task.assignedEmployee.name[0]}
                        </span>
                        <span className="text-[11px] font-sans">
                          {task.assignedEmployee.name}
                        </span>
                      </div>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {task.createdAt
                        ? new Date(task.createdAt).toLocaleDateString()
                        : "Today"}
                    </span>
                    <span className="text-slate-400 group-hover:text-slate-800 transition-colors">
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
