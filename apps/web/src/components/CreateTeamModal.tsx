"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, AIEmployee } from "@/lib/api";

interface CreateTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function CreateTeamModal({ isOpen, onClose, onCreated }: CreateTeamModalProps) {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [leadEmployeeId, setLeadEmployeeId] = useState<string>("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [availableEmployees, setAvailableEmployees] = useState<AIEmployee[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadEmployees() {
      if (!companyId || !isOpen) return;
      try {
        const res = await api.getEmployees(companyId);
        setAvailableEmployees(res.employees || []);
        if (res.employees && res.employees.length > 0 && !leadEmployeeId) {
          setLeadEmployeeId(res.employees[0].id);
        }
      } catch (err) {
        console.warn("Failed to load employees for team creation:", err);
      }
    }
    loadEmployees();
  }, [companyId, isOpen, leadEmployeeId]);

  if (!isOpen) return null;

  const toggleMember = (empId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Team name is required");
      return;
    }
    if (!companyId) {
      setError("No active workspace selected");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await api.createTeam(companyId, {
        name: name.trim(),
        description: description.trim(),
        instructions: instructions.trim(),
        leadEmployeeId: leadEmployeeId || undefined,
        memberIds: selectedMemberIds,
      });
      setName("");
      setDescription("");
      setInstructions("");
      setLeadEmployeeId("");
      setSelectedMemberIds([]);
      onClose();
      if (onCreated) onCreated();
    } catch (err: any) {
      setError(err?.message || "Failed to create team");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={onClose} />

      {/* Modal Content */}
      <div className="relative w-full max-w-lg bg-white border border-slate-200/90 shadow-2xl rounded-2xl p-6 font-sans max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 tracking-tight">Create Functional Team</h2>
              <p className="text-xs text-slate-500 mt-0.5">Group specialized AI employees into task units</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-lg flex items-center gap-2">
            <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Team Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Infrastructure & Platform, Inbound Sales SDRs"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3.5 bg-white border border-slate-300 text-slate-900 text-sm rounded-lg focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Designated Team Lead
            </label>
            <select
              value={leadEmployeeId}
              onChange={(e) => setLeadEmployeeId(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-slate-300 text-slate-900 text-xs rounded-lg focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all font-mono"
            >
              {availableEmployees.length === 0 ? (
                <option value="">No AI employees created yet</option>
              ) : (
                availableEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.role}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Assign Teammates
            </label>
            {availableEmployees.length === 0 ? (
              <div className="p-3 bg-slate-50 border border-slate-200 text-xs text-slate-400 rounded-lg">
                No employees available. Hire AI employees first to assign them.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
                {availableEmployees.map((emp) => {
                  const checked = selectedMemberIds.includes(emp.id);
                  return (
                    <label
                      key={emp.id}
                      className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMember(emp.id)}
                          className="w-4 h-4 text-slate-900 rounded cursor-pointer"
                        />
                        <span className="text-xs font-semibold text-slate-900">{emp.name}</span>
                        <span className="text-[11px] text-slate-500 font-mono">({emp.role})</span>
                      </div>
                      {leadEmployeeId === emp.id && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-800 border border-slate-200 rounded-full">
                          LEAD
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Description & Scope
            </label>
            <textarea
              rows={2}
              placeholder="Primary responsibilities and operational mandate for this unit."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 bg-white border border-slate-300 text-slate-900 text-xs rounded-lg focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400 leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Operating Directives & SLA Guidelines
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Enforce strict code review on pull requests. Respond to customer support tickets within 15 minutes."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full p-3 bg-white border border-slate-300 text-slate-900 text-xs rounded-lg focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400 leading-relaxed"
            />
          </div>

          {/* Action Footer */}
          <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Creating Team..." : "Create Team"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
