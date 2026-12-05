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
import { getDepartmentBadgeClasses, getDepartmentShortLabel } from "@/lib/departments";
import { useToast } from "@/components/ToastProvider";
import { EmptyDbPrompt } from "@/components/EmptyDbPrompt";
import { PageHeader } from "@/components/PageHeader";
import { CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";

export default function BundlesPage() {
  const { showToast } = useToast();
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
      const message = (err as Error).message || "Compatibility check failed";
      setPairError(message);
      showToast({
        type: "error",
        title: "Compatibility check failed",
        message,
      });
    } finally {
      setIsCheckingPair(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Cross-Departmental Task Bundling"
        badge="Section 3"
        description="Synchronize Engineering line blocks, TRD power cutoffs, and S&T signaling works into unified co-located maintenance windows"
      />

      {!isLoading && tasks !== undefined && tasks.length === 0 && (
        <EmptyDbPrompt
          title="No Maintenance Tasks Available to Bundle"
          description="Seed the CORR-01 corridor dataset to generate cross-departmental tasks and evaluate spatial/OHE compatibility rules."
        />
      )}

      {/* Interactive Pairwise Compatibility Checker */}
      <div className="warm-panel space-y-4 rounded-2xl border border-[#FED7AA] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
          <div className="flex items-center space-x-2">
            <Sparkles className="h-4 w-4 text-[#EA580C]" />
            <h2 className="text-sm font-semibold text-[#1C1917]">
              Pairwise Compatibility Validator
            </h2>
          </div>
          <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#047857]">
            Safety &amp; Spatial Bundling Engine
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
              Task A (Primary Track or Power Block)
            </label>
            <select
              value={taskAId}
              onChange={(e) => {
                setTaskAId(e.target.value);
                setPairResult(null);
              }}
              className="warm-input w-full rounded-xl p-2.5 text-xs"
            >
              <option value="">-- Select Task A --</option>
              {tasks?.map((t) => (
                <option key={t.id} value={t.id}>
                  [{getDepartmentShortLabel(t.department)}] {t.id} - {t.title.slice(0, 45)} ({t.section_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
              Task B (Candidate Co-Located Work)
            </label>
            <select
              value={taskBId}
              onChange={(e) => {
                setTaskBId(e.target.value);
                setPairResult(null);
              }}
              className="warm-input w-full rounded-xl p-2.5 text-xs"
            >
              <option value="">-- Select Task B --</option>
              {tasks?.map((t) => (
                <option key={t.id} value={t.id}>
                  [{getDepartmentShortLabel(t.department)}] {t.id} - {t.title.slice(0, 45)} ({t.section_id})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="flex cursor-pointer items-center space-x-2 text-xs text-[#44403C]">
            <input
              type="checkbox"
              checked={allowAdjacent}
              onChange={(e) => setAllowAdjacent(e.target.checked)}
              className="rounded border-[#D6D3D1] text-[#059669] focus:ring-[#10B981]"
            />
            <span>Allow spatial bundling across adjacent track sections</span>
          </label>

          <button
            onClick={handleCheckPairwise}
            disabled={isCheckingPair || !taskAId || !taskBId}
            className="rounded-xl bg-[#EA580C] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#C2410C] disabled:opacity-50"
          >
            {isCheckingPair ? "Validating Rules..." : "Check Compatibility"}
          </button>
        </div>

        {pairError && (
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#B91C1C]">
            {pairError}
          </div>
        )}

        {pairResult && (
          <div
            className={`space-y-2.5 rounded-2xl border p-4 text-xs transition ${
              pairResult.is_compatible
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
            }`}
          >
            <div className="flex items-center justify-between font-bold">
              <div className="flex items-center space-x-2">
                {pairResult.is_compatible ? (
                  <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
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
                <p className="font-semibold text-[#B91C1C]">
                  Conflict: {pairResult.conflict_reason}
                </p>
              )}
              {pairResult.reasons.map((r, i) => (
                <p key={i} className="leading-relaxed text-[#44403C]">
                  • {r}
                </p>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-black/10 pt-2 font-mono text-[11px] sm:grid-cols-4">
              <div>
                <span className="text-[#57534E]">Duration:</span>{" "}
                <span className="font-bold text-[#1C1917]">{pairResult.combined_duration_min} min</span>
              </div>
              <div>
                <span className="text-[#57534E]">Savings:</span>{" "}
                <span className="font-bold text-[#047857]">
                  {pairResult.disruption_savings_min} min saved
                </span>
              </div>
              <div>
                <span className="text-[#57534E]">Track Block:</span>{" "}
                <span className="font-bold text-[#1C1917]">
                  {pairResult.requires_track_block ? "REQUIRED" : "NOT NEEDED"}
                </span>
              </div>
              <div>
                <span className="text-[#57534E]">Power Off:</span>{" "}
                <span className="font-bold text-[#1C1917]">
                  {pairResult.requires_power_off ? "REQUIRED" : "NOT NEEDED"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Candidate Bundles Filter bar */}
      <div className="warm-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#57534E]">Filter Bundles:</span>

          <button
            onClick={() => setCrossDeptOnly(!crossDeptOnly)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              crossDeptOnly
                ? "border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                : "border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#FAF7F2]"
            }`}
          >
            Cross-Department Only
          </button>

          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="warm-input rounded-xl px-3 py-1.5 text-xs"
          >
            <option value="">All Track Sections</option>
            {sections?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} ({s.name})
              </option>
            ))}
          </select>
        </div>

        <div className="font-mono text-xs text-[#57534E]">
          Total Candidate Bundles:{" "}
          <span className="font-bold text-[#1C1917]">{bundlesData?.total_candidates ?? 0}</span>
        </div>
      </div>

      {/* Candidate Bundles Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-[#57534E]">
            Scanning cross-departmental compatibility rules...
          </div>
        ) : bundlesData?.candidates && bundlesData.candidates.length > 0 ? (
          bundlesData.candidates.map((bundle) => (
            <div key={bundle.bundle_id} className="warm-card space-y-3 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#C2410C]">
                  {bundle.bundle_id}
                </span>
                <div className="flex items-center space-x-1">
                  {bundle.departments.map((dept) => (
                    <span
                      key={dept}
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${getDepartmentBadgeClasses(dept)}`}
                    >
                      {getDepartmentShortLabel(dept)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-xs text-[#57534E]">
                <span>Section: </span>
                <span className="font-mono font-semibold text-[#1C1917]">{bundle.section_id}</span>
              </div>

              <div className="space-y-1.5 rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] p-3 text-[11px]">
                <div className="text-[10px] font-semibold uppercase text-[#78716C]">
                  Tasks Co-Located ({bundle.task_ids.length}):
                </div>
                {bundle.tasks_summary.map((t) => (
                  <div key={t.id} className="flex items-center justify-between text-[#1C1917]">
                    <span className="max-w-[200px] truncate" title={t.title}>
                      {t.id}: {t.title}
                    </span>
                    <span className="font-mono text-[#57534E]">{t.duration_min}m</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-[#E7E5E4] pt-2 font-mono text-xs">
                <span className="text-[#57534E]">Duration: {bundle.duration_min}m</span>
                {bundle.disruption_savings_min > 0 && (
                  <span className="font-bold text-[#047857]">
                    +{bundle.disruption_savings_min}m saved ({bundle.efficiency_gain_pct.toFixed(0)}%)
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-[#57534E]">
            No candidate bundles found for active filters.
          </div>
        )}
      </div>
    </main>
  );
}
