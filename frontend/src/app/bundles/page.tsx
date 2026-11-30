"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getCandidateBundles,
  checkTasksCompatibility,
  getTasks,
  getSections,
  PairwiseCompatibilityResponse,
} from "@/lib/api-client";
import { PageHeader } from "@/components/PageHeader";
import { CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";

export default function BundlesPage() {
  const [crossDeptOnly, setCrossDeptOnly] = useState(true);
  const [allowAdjacent, setAllowAdjacent] = useState(false);
  const [selectedSection, setSelectedSection] = useState("");

  const [taskAId, setTaskAId] = useState("");
  const [taskBId, setTaskBId] = useState("");
  const [pairResult, setPairResult] = useState<PairwiseCompatibilityResponse | null>(null);
  const [isCheckingPair, setIsCheckingPair] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);

  const { data: bundlesData, isLoading } = useQuery({
    queryKey: ["bundles", crossDeptOnly, allowAdjacent, selectedSection],
    queryFn: () =>
      getCandidateBundles({
        crossDepartmentOnly: crossDeptOnly,
        allowAdjacentSections: allowAdjacent,
        sectionId: selectedSection || undefined,
      }),
  });

  const { data: tasks } = useQuery({
    queryKey: ["all-tasks"],
    queryFn: () => getTasks(),
  });

  const { data: sections } = useQuery({
    queryKey: ["sections"],
    queryFn: () => getSections(),
  });

  const handleCheckPairwise = async () => {
    if (!taskAId || !taskBId) {
      setPairError("Please select both Task A and Task B");
      return;
    }
    if (taskAId === taskBId) {
      setPairError("Task A and Task B must be different tasks");
      return;
    }
    setIsCheckingPair(true);
    setPairError(null);
    try {
      const res = await checkTasksCompatibility({
        taskAId,
        taskBId,
        allowAdjacentSections: allowAdjacent,
      });
      setPairResult(res);
    } catch (err: unknown) {
      setPairError((err as Error).message);
    } finally {
      setIsCheckingPair(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <PageHeader
        title="Cross-Departmental Task Bundling"
        badge="Section 3"
        description="Synchronize Engineering line blocks, TRD power cutoffs, and S&T signaling works into unified co-located maintenance windows"
      />

      {/* Interactive Pairwise Compatibility Checker */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4 border-cyan-400/20">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center space-x-2">
            <Sparkles className="h-4 w-4 text-cyan-300" />
            <h2 className="text-sm font-semibold text-white">
              Pairwise Compatibility Validator
            </h2>
          </div>
          <span className="text-[11px] text-cyan-300 font-mono">
            Safety &amp; Spatial Bundling Engine
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Task A (Primary Track or Power Block)
            </label>
            <select
              value={taskAId}
              onChange={(e) => {
                setTaskAId(e.target.value);
                setPairResult(null);
              }}
              className="glass-input w-full rounded-xl p-2.5 text-xs"
            >
              <option value="">-- Select Task A --</option>
              {tasks?.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.department}] {t.id} - {t.title.slice(0, 45)} ({t.section_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Task B (Candidate Co-Located Work)
            </label>
            <select
              value={taskBId}
              onChange={(e) => {
                setTaskBId(e.target.value);
                setPairResult(null);
              }}
              className="glass-input w-full rounded-xl p-2.5 text-xs"
            >
              <option value="">-- Select Task B --</option>
              {tasks?.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.department}] {t.id} - {t.title.slice(0, 45)} ({t.section_id})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allowAdjacent}
              onChange={(e) => setAllowAdjacent(e.target.checked)}
              className="rounded border-white/20 text-cyan-500 focus:ring-0"
            />
            <span>Allow spatial bundling across adjacent track sections</span>
          </label>

          <button
            onClick={handleCheckPairwise}
            disabled={isCheckingPair || !taskAId || !taskBId}
            className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(37,99,235,0.3)] hover:from-blue-500 hover:to-cyan-500 disabled:opacity-50 transition"
          >
            {isCheckingPair ? "Validating Rules..." : "Check Compatibility"}
          </button>
        </div>

        {pairError && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-xs text-rose-200">
            {pairError}
          </div>
        )}

        {pairResult && (
          <div
            className={`rounded-2xl border backdrop-blur-lg p-4 text-xs space-y-2.5 transition ${
              pairResult.is_compatible
                ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-100"
                : "border-rose-400/35 bg-rose-500/10 text-rose-100"
            }`}
          >
            <div className="flex items-center justify-between font-bold">
              <div className="flex items-center space-x-2">
                {pairResult.is_compatible ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                )}
                <span className="text-sm">
                  {pairResult.is_compatible
                    ? "Compatible for Unified Bundling"
                    : "Incompatible Tasks"}
                </span>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-wider">
                Execution: {pairResult.execution_mode}
              </span>
            </div>

            <div className="space-y-1">
              {pairResult.conflict_reason && (
                <p className="text-rose-300 font-medium">Conflict: {pairResult.conflict_reason}</p>
              )}
              {pairResult.reasons.map((r, i) => (
                <p key={i} className="text-slate-200 leading-relaxed">
                  • {r}
                </p>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/[0.1] font-mono text-[11px]">
              <div>
                <span className="text-slate-400">Duration:</span>{" "}
                <span className="font-bold text-white">{pairResult.combined_duration_min} min</span>
              </div>
              <div>
                <span className="text-slate-400">Savings:</span>{" "}
                <span className="font-bold text-emerald-300">
                  {pairResult.disruption_savings_min} min saved
                </span>
              </div>
              <div>
                <span className="text-slate-400">Track Block:</span>{" "}
                <span className="font-bold text-white">
                  {pairResult.requires_track_block ? "REQUIRED" : "NOT NEEDED"}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Power Off:</span>{" "}
                <span className="font-bold text-white">
                  {pairResult.requires_power_off ? "REQUIRED" : "NOT NEEDED"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Candidate Bundles Filter bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-400">Filter Bundles:</span>

          <button
            onClick={() => setCrossDeptOnly(!crossDeptOnly)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
              crossDeptOnly
                ? "bg-indigo-500/25 text-indigo-200 border border-indigo-400/35"
                : "bg-white/[0.04] text-slate-400 border border-white/[0.08]"
            }`}
          >
            Cross-Department Only
          </button>

          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="glass-input rounded-xl px-3 py-1.5 text-xs"
          >
            <option value="">All Track Sections</option>
            {sections?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} ({s.name})
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-300 font-mono">
          Total Candidate Bundles:{" "}
          <span className="font-bold text-white">{bundlesData?.total_candidates ?? 0}</span>
        </div>
      </div>

      {/* Candidate Bundles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-slate-400">
            Scanning cross-departmental compatibility rules...
          </div>
        ) : bundlesData?.candidates && bundlesData.candidates.length > 0 ? (
          bundlesData.candidates.map((bundle) => (
            <div key={bundle.bundle_id} className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-indigo-300">
                  {bundle.bundle_id}
                </span>
                <div className="flex items-center space-x-1">
                  {bundle.departments.map((dept) => (
                    <span
                      key={dept}
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        dept === "ENGINEERING"
                          ? "bg-amber-500/15 text-amber-300 border border-amber-400/25"
                          : dept === "TRD" || dept === "TRACTION"
                          ? "bg-sky-500/15 text-sky-300 border border-sky-400/25"
                          : "bg-emerald-500/15 text-emerald-300 border border-emerald-400/25"
                      }`}
                    >
                      {dept === "ENGINEERING" ? "ENG" : dept}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-xs text-slate-300">
                <span className="text-slate-400">Section: </span>
                <span className="font-mono font-medium text-white">{bundle.section_id}</span>
              </div>

              <div className="space-y-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-[11px]">
                <div className="text-slate-400 font-semibold text-[10px] uppercase">
                  Tasks Co-Located ({bundle.task_ids.length}):
                </div>
                {bundle.tasks_summary.map((t) => (
                  <div key={t.id} className="flex items-center justify-between text-slate-200">
                    <span className="truncate max-w-[200px]" title={t.title}>
                      {t.id}: {t.title}
                    </span>
                    <span className="font-mono text-slate-400">{t.duration_min}m</span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Duration: {bundle.duration_min}m</span>
                {bundle.disruption_savings_min > 0 && (
                  <span className="text-emerald-300 font-bold">
                    +{bundle.disruption_savings_min}m saved ({bundle.efficiency_gain_pct.toFixed(0)}%)
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-slate-400">
            No candidate bundles found for active filters.
          </div>
        )}
      </div>
    </main>
  );
}
