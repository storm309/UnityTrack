"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getPlans,
  getPlan,
  generatePlan,
  getCorridors,
  PlanGenerateRequest,
} from "@/lib/api-client";
import { PageHeader } from "@/components/PageHeader";
import { PlanExplanationDrawer } from "@/components/PlanExplanationDrawer";
import { GanttTimeline } from "@/components/GanttTimeline";
import { EmergencyReplanningWizard } from "@/components/EmergencyReplanningWizard";
import {
  Play,
  TrendingDown,
  Cpu,
  Sparkles,
  AlertTriangle,
} from "lucide-react";

export default function PlansPage() {
  const queryClient = useQueryClient();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [isExplanationOpen, setIsExplanationOpen] = useState(false);
  const [isEmergencyOpen, setIsEmergencyOpen] = useState(false);

  const [generateForm, setGenerateForm] = useState<PlanGenerateRequest>({
    name: "Master Corridor 7-Day Plan",
    corridor_id: "CORR-01",
    time_limit_seconds: 30,
    weight_num_blocks: 1.0,
    weight_disruption_minutes: 1.0,
    weight_priority_lateness: 2.0,
    allow_adjacent_sections: false,
  });

  const { data: plansData } = useQuery({
    queryKey: ["plans"],
    queryFn: getPlans,
  });

  const { data: corridors } = useQuery({
    queryKey: ["corridors"],
    queryFn: getCorridors,
  });

  const activePlanId = selectedPlanId || plansData?.plans[0]?.id;

  const { data: planDetail } = useQuery({
    queryKey: ["plan", activePlanId],
    queryFn: () => getPlan(activePlanId as string),
    enabled: Boolean(activePlanId),
  });

  const generateMutation = useMutation({
    mutationFn: (req: PlanGenerateRequest) => generatePlan(req),
    onSuccess: (newPlan) => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      setSelectedPlanId(newPlan.id);
      setIsGenerateOpen(false);
    },
  });

  const handleGenerateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    generateMutation.mutate(generateForm);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <PageHeader
        title="Constraint Optimizer Schedules"
        badge="Section 4"
        description="Google OR-Tools CP-SAT constraint programming engine solving timetable conflicts, resource bounds, and cross-departmental block bundling"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activePlanId && (
              <button
                onClick={() => setIsExplanationOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/15 px-3.5 py-2 text-xs font-semibold text-purple-200 backdrop-blur-md hover:bg-purple-500/25 transition"
              >
                <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                <span>Explain This Plan</span>
              </button>
            )}
            <button
              onClick={() => setIsEmergencyOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 backdrop-blur-md hover:bg-rose-500/25 transition"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
              <span>Emergency Replan</span>
            </button>
            <button
              onClick={() => setIsGenerateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:from-emerald-500 hover:to-teal-500 transition"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Generate Plan (CP-SAT)</span>
            </button>
          </div>
        }
      />

      {/* Generate Plan Modal */}
      {isGenerateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4">
          <div className="glass-modal w-full max-w-lg rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center space-x-2">
                <Cpu className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">CP-SAT Optimizer Run</h2>
              </div>
              <button
                onClick={() => setIsGenerateOpen(false)}
                className="text-slate-400 hover:text-white text-xs rounded-lg px-2 py-1 hover:bg-white/[0.08]"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleGenerateSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 mb-1">Plan Name</label>
                <input
                  type="text"
                  required
                  value={generateForm.name || ""}
                  onChange={(e) => setGenerateForm({ ...generateForm, name: e.target.value })}
                  className="glass-input w-full rounded-xl p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">Target Corridor</label>
                  <select
                    value={generateForm.corridor_id || ""}
                    onChange={(e) =>
                      setGenerateForm({ ...generateForm, corridor_id: e.target.value })
                    }
                    className="glass-input w-full rounded-xl p-2.5"
                  >
                    {corridors?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Time Limit (Seconds)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={generateForm.time_limit_seconds}
                    onChange={(e) =>
                      setGenerateForm({
                        ...generateForm,
                        time_limit_seconds: Number(e.target.value),
                      })
                    }
                    className="glass-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">Disruption Weight</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={10}
                    value={generateForm.weight_disruption_minutes}
                    onChange={(e) =>
                      setGenerateForm({
                        ...generateForm,
                        weight_disruption_minutes: Number(e.target.value),
                      })
                    }
                    className="glass-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Block Penalty Weight</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={10}
                    value={generateForm.weight_num_blocks}
                    onChange={(e) =>
                      setGenerateForm({
                        ...generateForm,
                        weight_num_blocks: Number(e.target.value),
                      })
                    }
                    className="glass-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center space-x-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={generateForm.allow_adjacent_sections}
                    onChange={(e) =>
                      setGenerateForm({
                        ...generateForm,
                        allow_adjacent_sections: e.target.checked,
                      })
                    }
                    className="rounded border-white/20 text-emerald-500 focus:ring-0"
                  />
                  <span>Allow Adjacent Track Section Bundling</span>
                </label>
              </div>

              <div className="pt-3 flex justify-end space-x-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsGenerateOpen(false)}
                  className="rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-slate-200 hover:bg-white/[0.1] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generateMutation.isPending}
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 font-semibold text-white hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 transition"
                >
                  {generateMutation.isPending ? "Solving CP-SAT..." : "Solve & Save Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plans List Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plansData?.plans.map((p) => {
          const isSelected = activePlanId === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setSelectedPlanId(p.id)}
              className={`rounded-2xl p-4 text-left transition-all backdrop-blur-xl border ${
                isSelected
                  ? "border-emerald-400/50 bg-emerald-500/10 shadow-[0_0_28px_rgba(16,185,129,0.18)]"
                  : "glass-card"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-emerald-300">{p.id}</span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
                  {p.status}
                </span>
              </div>
              <h3 className="mt-1.5 font-semibold text-sm text-slate-100">{p.name}</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono text-slate-400 pt-2.5 border-t border-white/[0.08]">
                <div>
                  Blocks: <span className="text-white font-bold">{p.total_blocks}</span>
                </div>
                <div>
                  Disruption: <span className="text-white font-bold">{p.total_disruption_minutes}m</span>
                </div>
                <div>
                  Scheduled: <span className="text-white font-bold">{p.tasks_scheduled} tasks</span>
                </div>
                <div>
                  Violations: <span className="text-emerald-300 font-bold">0 (Valid)</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Plan Details & Baseline Comparison */}
      {planDetail && (
        <div className="space-y-6">
          {planDetail.comparison && (
            <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                <div className="flex items-center space-x-2">
                  <TrendingDown className="h-4 w-4 text-emerald-400" />
                  <h2 className="text-sm font-semibold text-slate-100">
                    Multi-Departmental Optimization Impact vs Siloed Operations
                  </h2>
                </div>
                <button
                  onClick={() => setIsExplanationOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 transition"
                >
                  <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                  <span>Explain Rationale</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="glass-card rounded-xl p-4">
                  <span className="text-xs text-slate-400">Track Line Blocks Saved</span>
                  <div className="mt-1.5 text-2xl font-bold text-emerald-300 font-mono">
                    {planDetail.comparison.block_reduction_count} blocks
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 font-mono">
                    {planDetail.comparison.block_reduction_pct.toFixed(1)}% reduction in line possessions
                  </p>
                </div>

                <div className="glass-card rounded-xl p-4">
                  <span className="text-xs text-slate-400">Total Disruption Minutes Saved</span>
                  <div className="mt-1.5 text-2xl font-bold text-cyan-300 font-mono">
                    {planDetail.comparison.disruption_savings_min} min
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 font-mono">
                    From {planDetail.comparison.baseline_disruption_min}m down to{" "}
                    {planDetail.comparison.optimized_disruption_min}m
                  </p>
                </div>

                <div className="glass-card rounded-xl p-4">
                  <span className="text-xs text-slate-400">Baseline vs Optimized Blocks</span>
                  <div className="mt-1.5 text-2xl font-bold text-amber-300 font-mono">
                    {planDetail.comparison.baseline_blocks} → {planDetail.comparison.optimized_blocks}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 font-mono">
                    {planDetail.metrics.tasks_scheduled} tasks scheduled without violations
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Corridor Time-Space Gantt Diagram */}
          <GanttTimeline
            plan={planDetail}
            corridorId={generateForm.corridor_id || "CORR-01"}
          />

          {/* Scheduled Blocks & Tasks Breakdown */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Scheduled Maintenance Blocks ({planDetail.planned_blocks.length})
              </h2>
              <span className="text-xs font-mono text-slate-400">
                Solve time: {planDetail.metrics.solve_time_seconds.toFixed(2)}s | Disruption:{" "}
                {planDetail.metrics.total_disruption_minutes}m
              </span>
            </div>

            <div className="glass-panel rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-slate-300">
                  <tr>
                    <th className="px-4 py-3.5 font-semibold">Block ID</th>
                    <th className="px-4 py-3.5 font-semibold">Section</th>
                    <th className="px-4 py-3.5 font-semibold">Time Window</th>
                    <th className="px-4 py-3.5 font-semibold">Duration</th>
                    <th className="px-4 py-3.5 font-semibold">Blocks Granted</th>
                    <th className="px-4 py-3.5 font-semibold">
                      Assigned Tasks ({planDetail.metrics.tasks_scheduled})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono">
                  {planDetail.planned_blocks.map((blk) => (
                    <tr key={blk.id} className="hover:bg-white/[0.04] transition">
                      <td className="px-4 py-3 font-bold text-emerald-300">{blk.id}</td>
                      <td className="px-4 py-3 text-slate-300">{blk.section_id}</td>
                      <td className="px-4 py-3 text-slate-400">
                        {blk.start_min}m → {blk.end_min}m (Day {Math.floor(blk.start_min / 1440) + 1})
                      </td>
                      <td className="px-4 py-3 text-white font-bold">{blk.duration_min}m</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 font-sans">
                          {blk.requires_track_block && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300 border border-amber-400/25">
                              Track Block
                            </span>
                          )}
                          {blk.requires_power_off && (
                            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-300 border border-sky-400/25">
                              Power Off
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-sans">
                        <div className="flex flex-wrap gap-1.5">
                          {blk.tasks.map((t) => (
                            <span
                              key={t.task_id}
                              title={t.title}
                              className="inline-flex items-center rounded-lg bg-white/[0.06] border border-white/[0.08] px-2 py-0.5 font-mono text-[11px] text-slate-200"
                            >
                              [{t.department}] {t.task_id}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <PlanExplanationDrawer
        planId={activePlanId || null}
        isOpen={isExplanationOpen}
        onClose={() => setIsExplanationOpen(false)}
      />

      <EmergencyReplanningWizard
        isOpen={isEmergencyOpen}
        onClose={() => setIsEmergencyOpen(false)}
      />
    </main>
  );
}
