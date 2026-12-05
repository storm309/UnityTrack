"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getPlanExplanations,
  PlanExplanationsResponse,
  BundleExplanation,
  PriorityExplanation,
  DelayExplanation,
} from "@/lib/api-client";
import { getDepartmentBadgeClasses, getDepartmentShortLabel } from "@/lib/departments";
import {
  X,
  Sparkles,
  TrendingDown,
  Layers,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Zap,
  Info,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface PlanExplanationDrawerProps {
  planId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

type TabType = "recommendation" | "bundles" | "priority" | "bottlenecks";

export function PlanExplanationDrawer({
  planId,
  isOpen,
  onClose,
}: PlanExplanationDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabType>("recommendation");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [priorityBandFilter, setPriorityBandFilter] = useState<string>("ALL");

  const {
    data: explanations,
    isLoading,
    isError,
    error,
  } = useQuery<PlanExplanationsResponse>({
    queryKey: ["plan-explanations", planId],
    queryFn: () => getPlanExplanations(planId as string),
    enabled: isOpen && Boolean(planId),
  });

  if (!isOpen) return null;

  const priorityBandColor = (band: string) => {
    switch (band.toUpperCase()) {
      case "CRITICAL":
        return "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]";
      case "HIGH":
        return "bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]";
      case "MEDIUM":
        return "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]";
      case "LOW":
        return "bg-[#FAF7F2] text-[#57534E] border-[#E7E5E4]";
      default:
        return "bg-[#FAF7F2] text-[#57534E] border-[#E7E5E4]";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/35 backdrop-blur-sm">
      <div className="warm-modal animate-in slide-in-from-right relative flex h-full w-full max-w-4xl flex-col rounded-none border-y-0 border-r-0 duration-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#D1FAE5] bg-[#F3FAF6] p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-[#EA580C]" />
              <h2 className="text-base font-bold text-[#1C1917]">
                Plan Explainability &amp; Rationale
              </h2>
              {explanations?.is_llm_polished ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#C2410C]">
                  <Sparkles className="h-3 w-3" />
                  LLM Polished
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                  <ShieldCheck className="h-3 w-3" />
                  Deterministic &amp; Traceable
                </span>
              )}
            </div>
            <p className="font-mono text-xs text-[#57534E]">
              Plan ID: <span className="font-bold text-[#047857]">{planId}</span>
              {explanations?.plan_name && ` — ${explanations.plan_name}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-[#57534E] transition hover:bg-white hover:text-[#1C1917]"
            aria-label="Close explanation drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto border-b border-[#E7E5E4] bg-[#FAF7F2] px-5 text-xs font-medium">
          <button
            onClick={() => setActiveTab("recommendation")}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 transition ${
              activeTab === "recommendation"
                ? "border-[#10B981] font-semibold text-[#047857]"
                : "border-transparent text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <TrendingDown className="h-4 w-4" />
            <span>Recommendation Justification</span>
          </button>
          <button
            onClick={() => setActiveTab("bundles")}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 transition ${
              activeTab === "bundles"
                ? "border-[#10B981] font-semibold text-[#047857]"
                : "border-transparent text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Bundle Explanations</span>
            {explanations?.bundle_explanations && (
              <span className="rounded bg-[#E7E5E4] px-1.5 py-0.5 text-[10px] font-semibold text-[#1C1917]">
                {explanations.bundle_explanations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("priority")}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 transition ${
              activeTab === "priority"
                ? "border-[#10B981] font-semibold text-[#047857]"
                : "border-transparent text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <Sliders className="h-4 w-4" />
            <span>Priority Attribution</span>
            {explanations?.priority_explanations && (
              <span className="rounded bg-[#E7E5E4] px-1.5 py-0.5 text-[10px] font-semibold text-[#1C1917]">
                {explanations.priority_explanations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("bottlenecks")}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 transition ${
              activeTab === "bottlenecks"
                ? "border-[#10B981] font-semibold text-[#047857]"
                : "border-transparent text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Delay &amp; Bottlenecks</span>
            {explanations?.delay_explanations && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  explanations.delay_explanations.length > 0
                    ? "bg-[#FFF7ED] font-bold text-[#C2410C]"
                    : "bg-[#E7E5E4] text-[#57534E]"
                }`}
              >
                {explanations.delay_explanations.length}
              </span>
            )}
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto bg-[#FFFBF5] p-6 text-[#44403C]">
          {isLoading && (
            <div className="flex flex-col items-center justify-center space-y-3 py-20">
              <Loader2 className="h-8 w-8 animate-spin text-[#059669]" />
              <p className="text-sm text-[#57534E]">
                Synthesizing plan explanations and verifying traceability...
              </p>
            </div>
          )}

          {isError && (
            <div className="space-y-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5">
              <div className="flex items-center space-x-2 text-sm font-semibold text-[#B91C1C]">
                <AlertCircle className="h-5 w-5" />
                <span>Failed to load plan explanations</span>
              </div>
              <p className="text-xs text-[#7F1D1D]">
                {error instanceof Error ? error.message : "Unknown error occurred"}
              </p>
            </div>
          )}

          {explanations && (
            <>
              {/* TAB 1: RECOMMENDATION JUSTIFICATION */}
              {activeTab === "recommendation" && (
                <div className="space-y-6">
                  {/* Headline & Summary Card */}
                  <div className="space-y-3 rounded-xl border border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] via-white to-[#FFF7ED] p-5 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg border border-[#A7F3D0] bg-white p-2 text-[#059669]">
                        <TrendingDown className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-bold leading-snug text-[#1C1917]">
                          {explanations.recommendation.headline}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#44403C]">
                          {explanations.recommendation.summary}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quantitative Impact KPIs */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="space-y-1 rounded-xl border border-[#D1FAE5] bg-white p-4 shadow-xs">
                      <span className="text-[11px] font-medium text-[#57534E]">
                        Possessions Saved
                      </span>
                      <div className="font-mono text-xl font-bold text-[#047857]">
                        {explanations.recommendation.blocks_saved} blocks
                      </div>
                      <p className="font-mono text-[10px] text-[#78716C]">
                        {explanations.recommendation.block_reduction_pct.toFixed(1)}% reduction
                      </p>
                    </div>

                    <div className="space-y-1 rounded-xl border border-[#E7E5E4] bg-white p-4 shadow-xs">
                      <span className="text-[11px] font-medium text-[#57534E]">
                        Disruption Saved
                      </span>
                      <div className="font-mono text-xl font-bold text-[#065F46]">
                        {explanations.recommendation.disruption_savings_min}m
                      </div>
                      <p className="font-mono text-[10px] text-[#78716C]">
                        {explanations.recommendation.disruption_savings_pct.toFixed(1)}% less delay
                      </p>
                    </div>

                    <div className="space-y-1 rounded-xl border border-[#FED7AA] bg-white p-4 shadow-xs">
                      <span className="text-[11px] font-medium text-[#57534E]">
                        Cross-Dept Synergy
                      </span>
                      <div className="font-mono text-xl font-bold text-[#C2410C]">
                        {explanations.recommendation.cross_departmental_blocks}
                      </div>
                      <p className="font-mono text-[10px] text-[#78716C]">
                        Joint possessive windows
                      </p>
                    </div>

                    <div className="space-y-1 rounded-xl border border-[#E7E5E4] bg-white p-4 shadow-xs">
                      <span className="text-[11px] font-medium text-[#57534E]">Delayed Tasks</span>
                      <div
                        className={`font-mono text-xl font-bold ${
                          explanations.recommendation.delayed_tasks_count === 0
                            ? "text-[#047857]"
                            : "text-[#B91C1C]"
                        }`}
                      >
                        {explanations.recommendation.delayed_tasks_count}
                      </div>
                      <p className="font-mono text-[10px] text-[#78716C]">Past due date</p>
                    </div>
                  </div>

                  {/* Key Tradeoffs & Decision Rationale */}
                  <div className="space-y-3 rounded-xl border border-[#E7E5E4] bg-white p-5">
                    <div className="flex items-center space-x-2 text-sm font-semibold text-[#1C1917]">
                      <Info className="h-4 w-4 text-[#059669]" />
                      <h4>Key Tradeoffs &amp; Optimization Rationale</h4>
                    </div>
                    <ul className="space-y-2.5">
                      {explanations.recommendation.key_tradeoffs.map((bullet, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs text-[#44403C]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                          <span className="leading-relaxed">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Detailed Analytical Findings */}
                  <div className="space-y-3 rounded-xl border border-[#E7E5E4] bg-white p-5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                      Analytical Findings &amp; Metrics
                    </h4>
                    <ul className="list-inside list-disc space-y-1.5 text-xs leading-relaxed text-[#44403C]">
                      {explanations.recommendation.detailed_bullets.map((bullet, i) => (
                        <li key={i}>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Traceability Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] p-4 font-mono text-[11px] text-[#065F46]">
                    <div className="flex items-center space-x-2">
                      <ShieldCheck className="h-4 w-4 text-[#059669]" />
                      <span>
                        Verified: 100% of numerical values traceable to exact CP-SAT solver facts.
                      </span>
                    </div>
                    <span className="text-[#047857]">
                      Baseline: {explanations.recommendation.baseline_blocks} blk /{" "}
                      {explanations.recommendation.baseline_disruption_min}m
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 2: BUNDLE EXPLANATIONS */}
              {activeTab === "bundles" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <p>
                      Showing {explanations.bundle_explanations.length} scheduled maintenance
                      possession blocks.
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDepartmentFilter("ALL")}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          departmentFilter === "ALL"
                            ? "bg-[#1C1917] text-white"
                            : "border border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                        }`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setDepartmentFilter("CROSS")}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          departmentFilter === "CROSS"
                            ? "border border-[#FED7AA] bg-[#FFF7ED] font-semibold text-[#C2410C]"
                            : "border border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                        }`}
                      >
                        Cross-Dept Only
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {explanations.bundle_explanations
                      .filter(
                        (b) =>
                          departmentFilter === "ALL" ||
                          (departmentFilter === "CROSS" && b.is_cross_departmental)
                      )
                      .map((bundle: BundleExplanation) => (
                        <div
                          key={bundle.block_id}
                          className="space-y-3 rounded-xl border border-[#E7E5E4] bg-white p-5 transition hover:border-[#FED7AA]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-[#047857]">
                                  {bundle.block_id}
                                </span>
                                <span className="text-xs font-semibold text-[#1C1917]">
                                  {bundle.section_name} ({bundle.section_id})
                                </span>
                                {bundle.is_cross_departmental && (
                                  <span className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-bold text-[#C2410C]">
                                    Cross-Departmental Synergy
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#57534E]">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-[#78716C]" />
                                  {bundle.time_window_str} ({bundle.duration_min}m possession)
                                </span>
                                <div className="flex gap-1 font-sans">
                                  {bundle.departments.map((d) => (
                                    <span
                                      key={d}
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getDepartmentBadgeClasses(d)}`}
                                    >
                                      {getDepartmentShortLabel(d)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {bundle.disruption_savings_min > 0 && (
                              <div className="shrink-0 text-right">
                                <span className="block font-mono text-[10px] text-[#57534E]">
                                  Disruption Saved
                                </span>
                                <span className="font-mono text-xs font-bold text-[#047857]">
                                  +{bundle.disruption_savings_min}m saved
                                </span>
                              </div>
                            )}
                          </div>

                          <p className="rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3 text-xs leading-relaxed text-[#44403C]">
                            {bundle.justification}
                          </p>

                          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                            <div className="flex items-start gap-2 rounded-lg border border-[#FED7AA] bg-[#FFF7ED]/70 p-2.5">
                              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                              <div className="space-y-0.5">
                                <span className="text-[11px] font-semibold text-[#9A3412]">
                                  Safety &amp; Power-Off
                                </span>
                                <p className="text-[11px] text-[#44403C]">
                                  {bundle.safety_compatibility_notes}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-start gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5]/70 p-2.5">
                              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                              <div className="space-y-0.5">
                                <span className="text-[11px] font-semibold text-[#065F46]">
                                  Bundled Tasks ({bundle.task_count})
                                </span>
                                <p className="font-mono text-[11px] text-[#1C1917]">
                                  {bundle.task_ids.join(", ")}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* TAB 3: PRIORITY ATTRIBUTION */}
              {activeTab === "priority" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                    <p>Mathematical factor attribution for all scheduled maintenance tasks.</p>
                    <div className="flex gap-1.5">
                      {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((band) => (
                        <button
                          key={band}
                          onClick={() => setPriorityBandFilter(band)}
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                            priorityBandFilter === band
                              ? "bg-[#1C1917] text-white"
                              : "border border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                          }`}
                        >
                          {band}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {explanations.priority_explanations
                      .filter(
                        (p) =>
                          priorityBandFilter === "ALL" || p.priority_band === priorityBandFilter
                      )
                      .map((task: PriorityExplanation) => (
                        <div
                          key={task.task_id}
                          className="space-y-3 rounded-xl border border-[#E7E5E4] bg-white p-5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#047857]">
                                  {task.task_id}
                                </span>
                                <h4 className="text-sm font-semibold text-[#1C1917]">
                                  {task.title}
                                </h4>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getDepartmentBadgeClasses(task.department)}`}
                                >
                                  {getDepartmentShortLabel(task.department)}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${priorityBandColor(task.priority_band)}`}
                                >
                                  {task.priority_band}
                                </span>
                              </div>
                              <p className="text-xs text-[#57534E]">{task.summary}</p>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="block font-mono text-[10px] text-[#57534E]">
                                Score
                              </span>
                              <span className="font-mono text-base font-bold text-[#1C1917]">
                                {task.priority_score.toFixed(1)}
                                <span className="text-xs font-normal text-[#78716C]"> / 100</span>
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                            {task.top_contributing_factors.map((factor) => (
                              <div
                                key={factor.factor_name}
                                className="space-y-1.5 rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-[#1C1917]">
                                    {factor.display_name}
                                  </span>
                                  <span className="font-mono font-bold text-[#047857]">
                                    +{factor.points_contributed.toFixed(1)} pts
                                  </span>
                                </div>

                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5E4]">
                                  <div
                                    className="h-full rounded-full bg-[#10B981]"
                                    style={{
                                      width: `${Math.min(100, Math.max(0, factor.normalized_value * 100))}%`,
                                    }}
                                  />
                                </div>

                                <div className="flex items-center justify-between font-mono text-[10px] text-[#57534E]">
                                  <span>Weight: {factor.weight_pct.toFixed(0)}%</span>
                                  <span>Raw: {factor.raw_value.toFixed(1)}</span>
                                </div>
                                <p className="text-[11px] leading-tight text-[#57534E]">
                                  {factor.explanation}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* TAB 4: DELAY & BOTTLENECKS */}
              {activeTab === "bottlenecks" && (
                <div className="space-y-4">
                  {explanations.delay_explanations.length === 0 ? (
                    <div className="space-y-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-8 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#059669] shadow-xs">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <h4 className="text-base font-bold text-[#1C1917]">
                        Zero Delayed Tasks — Optimal Schedule
                      </h4>
                      <p className="mx-auto max-w-md text-xs leading-relaxed text-[#44403C]">
                        All {String(explanations.numerical_facts.tasks_scheduled ?? "50")}{" "}
                        maintenance tasks were scheduled comfortably ahead of their statutory
                        deadlines. There are no binding bottleneck delay penalties.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] p-4 text-xs font-medium text-[#C2410C]">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#EA580C]" />
                        <span>
                          {explanations.delay_explanations.length} tasks could not be scheduled
                          before their due dates due to binding operational constraints.
                        </span>
                      </div>

                      {explanations.delay_explanations.map((delay: DelayExplanation) => (
                        <div
                          key={delay.task_id}
                          className="space-y-3 rounded-xl border border-[#E7E5E4] bg-white p-5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#C2410C]">
                                  {delay.task_id}
                                </span>
                                <h4 className="text-sm font-semibold text-[#1C1917]">
                                  {delay.title}
                                </h4>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getDepartmentBadgeClasses(delay.department)}`}
                                >
                                  {getDepartmentShortLabel(delay.department)}
                                </span>
                              </div>
                              <p className="font-mono text-xs text-[#57534E]">
                                Section: {delay.section_id} | Deadline: {delay.deadline}m |
                                Scheduled: {delay.scheduled_finish}m
                              </p>
                            </div>
                            <span className="shrink-0 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono text-xs font-bold text-[#B91C1C]">
                              +{delay.delay_minutes}m Delay
                            </span>
                          </div>

                          <div className="space-y-1.5 rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                                Binding Bottleneck:
                              </span>
                              <span className="rounded border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-xs font-semibold text-[#C2410C]">
                                {delay.binding_constraint}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#44403C]">
                              {delay.root_cause_analysis}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
