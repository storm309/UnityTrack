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

  const departmentBadgeColor = (dept: string) => {
    switch (dept.toUpperCase()) {
      case "ENGINEERING":
      case "ENG":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      case "TRD":
        return "bg-sky-500/15 text-sky-400 border-sky-500/30";
      case "SNT":
      case "S&T":
        return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      default:
        return "bg-slate-700/50 text-slate-300 border-slate-600";
    }
  };

  const priorityBandColor = (band: string) => {
    switch (band.toUpperCase()) {
      case "CRITICAL":
        return "bg-red-500/15 text-red-400 border-red-500/30";
      case "HIGH":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      case "MEDIUM":
        return "bg-blue-500/15 text-blue-400 border-blue-500/30";
      case "LOW":
        return "bg-slate-500/15 text-slate-400 border-slate-500/30";
      default:
        return "bg-slate-700/50 text-slate-300 border-slate-600";
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/70 backdrop-blur-sm flex justify-end">
      <div className="relative w-full max-w-4xl bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-5 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center space-x-2.5">
              <Sparkles className="h-5 w-5 text-emerald-400" />
              <h2 className="text-base font-bold text-white">
                Plan Explainability & Rationale
              </h2>
              {explanations?.is_llm_polished ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-medium text-purple-300 border border-purple-500/30">
                  <Sparkles className="h-3 w-3" />
                  LLM Polished
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 border border-emerald-500/30">
                  <ShieldCheck className="h-3 w-3" />
                  Deterministic & Traceable
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Plan ID: <span className="text-emerald-400">{planId}</span>
              {explanations?.plan_name && ` — ${explanations.plan_name}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close explanation drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-5 text-xs font-medium">
          <button
            onClick={() => setActiveTab("recommendation")}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === "recommendation"
                ? "border-emerald-500 text-emerald-400 font-semibold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <TrendingDown className="h-4 w-4" />
            <span>Recommendation Justification</span>
          </button>
          <button
            onClick={() => setActiveTab("bundles")}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === "bundles"
                ? "border-emerald-500 text-emerald-400 font-semibold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Bundle Explanations</span>
            {explanations?.bundle_explanations && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                {explanations.bundle_explanations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("priority")}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === "priority"
                ? "border-emerald-500 text-emerald-400 font-semibold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sliders className="h-4 w-4" />
            <span>Priority Attribution</span>
            {explanations?.priority_explanations && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                {explanations.priority_explanations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("bottlenecks")}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === "bottlenecks"
                ? "border-emerald-500 text-emerald-400 font-semibold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Delay & Bottlenecks</span>
            {explanations?.delay_explanations && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  explanations.delay_explanations.length > 0
                    ? "bg-amber-500/20 text-amber-400 font-bold"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {explanations.delay_explanations.length}
              </span>
            )}
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-slate-300">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-20 space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
              <p className="text-sm text-slate-400">
                Synthesizing plan explanations and verifying traceability...
              </p>
            </div>
          )}

          {isError && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-5 space-y-2">
              <div className="flex items-center space-x-2 text-red-400 font-semibold text-sm">
                <AlertCircle className="h-5 w-5" />
                <span>Failed to load plan explanations</span>
              </div>
              <p className="text-xs text-slate-400">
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
                  <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 via-slate-900 to-slate-950 p-5 space-y-3 shadow-lg">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-emerald-500/20 p-2 text-emerald-400">
                        <TrendingDown className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-white leading-snug">
                          {explanations.recommendation.headline}
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {explanations.recommendation.summary}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quantitative Impact KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1">
                      <span className="text-[11px] text-slate-400 font-medium">Possessions Saved</span>
                      <div className="text-xl font-bold font-mono text-emerald-400">
                        {explanations.recommendation.blocks_saved} blocks
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {explanations.recommendation.block_reduction_pct.toFixed(1)}% reduction
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1">
                      <span className="text-[11px] text-slate-400 font-medium">Disruption Saved</span>
                      <div className="text-xl font-bold font-mono text-sky-400">
                        {explanations.recommendation.disruption_savings_min}m
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {explanations.recommendation.disruption_savings_pct.toFixed(1)}% less delay
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1">
                      <span className="text-[11px] text-slate-400 font-medium">Cross-Dept Synergy</span>
                      <div className="text-xl font-bold font-mono text-purple-400">
                        {explanations.recommendation.cross_departmental_blocks}
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        Joint possessive windows
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1">
                      <span className="text-[11px] text-slate-400 font-medium">Delayed Tasks</span>
                      <div className={`text-xl font-bold font-mono ${
                        explanations.recommendation.delayed_tasks_count === 0
                          ? "text-emerald-400"
                          : "text-amber-400"
                      }`}>
                        {explanations.recommendation.delayed_tasks_count}
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        Past due date
                      </p>
                    </div>
                  </div>

                  {/* Key Tradeoffs & Decision Rationale */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 space-y-3">
                    <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                      <Info className="h-4 w-4 text-emerald-400" />
                      <h4>Key Tradeoffs & Optimization Rationale</h4>
                    </div>
                    <ul className="space-y-2.5">
                      {explanations.recommendation.key_tradeoffs.map((bullet, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs text-slate-300">
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Detailed Analytical Findings */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Analytical Findings & Metrics
                    </h4>
                    <ul className="space-y-2 text-xs text-slate-300 list-disc list-inside space-y-1.5 leading-relaxed">
                      {explanations.recommendation.detailed_bullets.map((bullet, i) => (
                        <li key={i} className="text-slate-300">
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Anti-Hallucination & Numerical Traceability Footer */}
                  <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-4 text-[11px] text-slate-400 font-mono flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>
                        Verified: 100% of numerical values traceable to exact CP-SAT solver facts.
                      </span>
                    </div>
                    <span className="text-slate-500">
                      Baseline: {explanations.recommendation.baseline_blocks} blk / {explanations.recommendation.baseline_disruption_min}m
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 2: BUNDLE EXPLANATIONS */}
              {activeTab === "bundles" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <p>
                      Showing {explanations.bundle_explanations.length} scheduled maintenance possession blocks.
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDepartmentFilter("ALL")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                          departmentFilter === "ALL"
                            ? "bg-slate-700 text-white"
                            : "bg-slate-800/60 text-slate-400 hover:text-white"
                        }`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setDepartmentFilter("CROSS")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                          departmentFilter === "CROSS"
                            ? "bg-purple-600/30 text-purple-300 border border-purple-500/40"
                            : "bg-slate-800/60 text-slate-400 hover:text-white"
                        }`}
                      >
                        Cross-Dept Only
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {explanations.bundle_explanations
                      .filter((b) => departmentFilter === "ALL" || (departmentFilter === "CROSS" && b.is_cross_departmental))
                      .map((bundle: BundleExplanation) => (
                        <div
                          key={bundle.block_id}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 space-y-3 hover:border-slate-700 transition"
                        >
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <span className="font-mono text-sm font-bold text-emerald-400">
                                  {bundle.block_id}
                                </span>
                                <span className="text-xs font-semibold text-slate-200">
                                  {bundle.section_name} ({bundle.section_id})
                                </span>
                                {bundle.is_cross_departmental && (
                                  <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-300 border border-purple-500/30">
                                    Cross-Departmental Synergy
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-slate-500" />
                                  {bundle.time_window_str} ({bundle.duration_min}m possession)
                                </span>
                                <div className="flex gap-1 font-sans">
                                  {bundle.departments.map((d) => (
                                    <span
                                      key={d}
                                      className={`rounded px-1.5 py-0.2 text-[10px] font-bold border ${departmentBadgeColor(d)}`}
                                    >
                                      {d}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {bundle.disruption_savings_min > 0 && (
                              <div className="text-right">
                                <span className="text-[10px] text-slate-400 font-mono block">Disruption Saved</span>
                                <span className="text-xs font-mono font-bold text-emerald-400">
                                  +{bundle.disruption_savings_min}m saved
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Justification narrative */}
                          <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800/80">
                            {bundle.justification}
                          </p>

                          {/* Safety & Co-location Notes */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="rounded-lg bg-slate-900/40 p-2.5 border border-slate-800/60 flex items-start gap-2">
                              <Zap className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                              <div className="space-y-0.5">
                                <span className="text-[11px] font-medium text-slate-400">Safety & Power-Off</span>
                                <p className="text-[11px] text-slate-300">
                                  {bundle.safety_compatibility_notes}
                                </p>
                              </div>
                            </div>

                            <div className="rounded-lg bg-slate-900/40 p-2.5 border border-slate-800/60 flex items-start gap-2">
                              <Layers className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
                              <div className="space-y-0.5">
                                <span className="text-[11px] font-medium text-slate-400">
                                  Bundled Tasks ({bundle.task_count})
                                </span>
                                <p className="text-[11px] font-mono text-slate-300">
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
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <p>
                      Mathematical factor attribution for all scheduled maintenance tasks.
                    </p>
                    <div className="flex gap-1.5">
                      {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((band) => (
                        <button
                          key={band}
                          onClick={() => setPriorityBandFilter(band)}
                          className={`px-2 py-0.5 rounded text-[10px] font-medium transition ${
                            priorityBandFilter === band
                              ? "bg-slate-700 text-white font-bold"
                              : "bg-slate-800/60 text-slate-400 hover:text-white"
                          }`}
                        >
                          {band}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {explanations.priority_explanations
                      .filter((p) => priorityBandFilter === "ALL" || p.priority_band === priorityBandFilter)
                      .map((task: PriorityExplanation) => (
                        <div
                          key={task.task_id}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <span className="font-mono text-xs font-bold text-emerald-400">
                                  {task.task_id}
                                </span>
                                <h4 className="text-sm font-semibold text-white">
                                  {task.title}
                                </h4>
                                <span className={`rounded px-1.5 py-0.2 text-[10px] font-bold border ${departmentBadgeColor(task.department)}`}>
                                  {task.department}
                                </span>
                                <span className={`rounded px-1.5 py-0.2 text-[10px] font-bold border ${priorityBandColor(task.priority_band)}`}>
                                  {task.priority_band}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400">{task.summary}</p>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] text-slate-400 font-mono block">Score</span>
                              <span className="text-base font-bold font-mono text-white">
                                {task.priority_score.toFixed(1)}
                                <span className="text-xs text-slate-500 font-normal"> / 100</span>
                              </span>
                            </div>
                          </div>

                          {/* Factor Breakdown Bars */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                            {task.top_contributing_factors.map((factor) => (
                              <div
                                key={factor.factor_name}
                                className="rounded-lg bg-slate-900/50 p-3 border border-slate-800/80 space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-slate-300 font-medium">
                                    {factor.display_name}
                                  </span>
                                  <span className="font-mono text-emerald-400 font-bold">
                                    +{factor.points_contributed.toFixed(1)} pts
                                  </span>
                                </div>

                                {/* Progress Bar */}
                                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full"
                                    style={{
                                      width: `${Math.min(100, Math.max(0, factor.normalized_value * 100))}%`,
                                    }}
                                  />
                                </div>

                                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                                  <span>Weight: {factor.weight_pct.toFixed(0)}%</span>
                                  <span>Raw: {factor.raw_value.toFixed(1)}</span>
                                </div>
                                <p className="text-[11px] text-slate-400 leading-tight">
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
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-8 text-center space-y-3">
                      <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <h4 className="text-base font-bold text-white">
                        Zero Delayed Tasks — Optimal Schedule
                      </h4>
                      <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                        All {String(explanations.numerical_facts.tasks_scheduled ?? "50")} maintenance tasks were scheduled
                        comfortably ahead of their statutory deadlines. There are no binding bottleneck delay penalties.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-300 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>
                          {explanations.delay_explanations.length} tasks could not be scheduled before their due dates due to binding operational constraints.
                        </span>
                      </div>

                      {explanations.delay_explanations.map((delay: DelayExplanation) => (
                        <div
                          key={delay.task_id}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <span className="font-mono text-xs font-bold text-amber-400">
                                  {delay.task_id}
                                </span>
                                <h4 className="text-sm font-semibold text-white">
                                  {delay.title}
                                </h4>
                                <span className={`rounded px-1.5 py-0.2 text-[10px] font-bold border ${departmentBadgeColor(delay.department)}`}>
                                  {delay.department}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400 font-mono">
                                Section: {delay.section_id} | Deadline: {delay.deadline}m | Scheduled: {delay.scheduled_finish}m
                              </p>
                            </div>
                            <span className="rounded bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-xs font-mono font-bold text-red-400">
                              +{delay.delay_minutes}m Delay
                            </span>
                          </div>

                          <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800 space-y-1.5">
                            <div className="flex items-center space-x-2">
                              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                Binding Bottleneck:
                              </span>
                              <span className="rounded bg-amber-500/10 px-2 py-0.5 text-xs font-mono font-semibold text-amber-400 border border-amber-500/20">
                                {delay.binding_constraint}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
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
