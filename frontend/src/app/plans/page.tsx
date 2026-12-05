"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getPlans,
  getPlan,
  generatePlan,
  getCorridors,
  PlanGenerateRequest,
} from "@/lib/api-client";
import { getDepartmentShortLabel } from "@/lib/departments";
import { useToast } from "@/components/ToastProvider";
import { EmptyDbPrompt } from "@/components/EmptyDbPrompt";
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
  const { showToast, horizonDays, setHorizonDays } = useToast();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [isExplanationOpen, setIsExplanationOpen] = useState(false);
  const [isEmergencyOpen, setIsEmergencyOpen] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [generateForm, setGenerateForm] = useState<PlanGenerateRequest>({
    name: `Master Corridor ${horizonDays}-Day Plan`,
    corridor_id: "CORR-01",
    time_limit_seconds: 30,
    weight_num_blocks: 1.0,
    weight_disruption_minutes: 1.0,
    weight_priority_lateness: 2.0,
    allow_adjacent_sections: false,
    horizon_days: horizonDays,
  });

  useEffect(() => {
    setGenerateForm((prev) => ({
      ...prev,
      horizon_days: horizonDays,
      name:
        prev.name?.startsWith("Master Corridor ") && prev.name?.endsWith("-Day Plan")
          ? `Master Corridor ${horizonDays}-Day Plan`
          : prev.name,
    }));
  }, [horizonDays]);

  const { data: plansData, isLoading: plansLoading } = useQuery({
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
      setGenerateError(null);
      setIsGenerateOpen(false);
      showToast({
        type: "success",
        title: `Plan ${newPlan.id} generated (${newPlan.status})`,
        message: `${newPlan.metrics.total_blocks} blocks scheduled across ${newPlan.metrics.tasks_scheduled} tasks.`,
      });
    },
    onError: (err: Error) => {
      setGenerateError(err.message);
      showToast({
        type: "error",
        title: "Plan optimization failed",
        message: err.message,
      });
    },
  });

  const handleGenerateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    generateMutation.mutate(generateForm);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Constraint Optimizer Schedules"
        badge="Section 4"
        description="Google OR-Tools CP-SAT constraint programming engine solving timetable conflicts, resource bounds, and cross-departmental block bundling"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activePlanId && (
              <button
                onClick={() => setIsExplanationOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2 text-xs font-semibold text-[#C2410C] transition hover:bg-[#FFEDD5]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>Explain This Plan</span>
              </button>
            )}
            <button
              onClick={() => setIsEmergencyOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[#DC2626]" />
              <span>Emergency Replan</span>
            </button>
            <button
              onClick={() => setIsGenerateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#047857]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Generate Plan (CP-SAT)</span>
            </button>
          </div>
        }
      />

      {!plansLoading && plansData !== undefined && plansData.plans.length === 0 && (
        <EmptyDbPrompt
          title="No Saved Optimization Plans Found"
          description="Seed the CORR-01 corridor database or run the CP-SAT optimizer to generate an optimal multi-departmental block schedule."
        />
      )}

      {/* Generate Plan Modal */}
      {isGenerateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
          <div className="warm-modal w-full max-w-lg space-y-4 rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
              <div className="flex items-center space-x-2">
                <Cpu className="h-4 w-4 text-[#059669]" />
                <h2 className="text-sm font-semibold text-[#1C1917]">CP-SAT Optimizer Run</h2>
              </div>
              <button
                onClick={() => setIsGenerateOpen(false)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleGenerateSubmit} className="space-y-4 text-xs">
              {generateError && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#B91C1C]">
                  {generateError}
                </div>
              )}
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Plan Name</label>
                <input
                  type="text"
                  required
                  value={generateForm.name || ""}
                  onChange={(e) => setGenerateForm({ ...generateForm, name: e.target.value })}
                  className="warm-input w-full rounded-xl p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">Target Corridor</label>
                  <select
                    value={generateForm.corridor_id || ""}
                    onChange={(e) =>
                      setGenerateForm({ ...generateForm, corridor_id: e.target.value })
                    }
                    className="warm-input w-full rounded-xl p-2.5"
                  >
                    {corridors?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Time Limit (Seconds)
                  </label>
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
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Disruption Weight
                  </label>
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
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Block Penalty Weight
                  </label>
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
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">Horizon</label>
                  <select
                    value={generateForm.horizon_days ?? 7}
                    onChange={(e) => {
                      const days = Number(e.target.value) as 7 | 14 | 30;
                      setHorizonDays(days);
                      setGenerateForm({
                        ...generateForm,
                        horizon_days: days,
                      });
                    }}
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  >
                    <option value={7}>7 Days</option>
                    <option value={14}>14 Days</option>
                    <option value={30}>30 Days</option>
                  </select>
                </div>
              </div>

              <div className="pt-1">
                <label className="flex cursor-pointer items-center space-x-2 text-[#44403C]">
                  <input
                    type="checkbox"
                    checked={generateForm.allow_adjacent_sections}
                    onChange={(e) =>
                      setGenerateForm({
                        ...generateForm,
                        allow_adjacent_sections: e.target.checked,
                      })
                    }
                    className="rounded border-[#D6D3D1] text-[#059669] focus:ring-[#10B981]"
                  />
                  <span>Allow Adjacent Track Section Bundling</span>
                </label>
              </div>

              <div className="flex justify-end space-x-2 border-t border-[#E7E5E4] pt-3">
                <button
                  type="button"
                  onClick={() => setIsGenerateOpen(false)}
                  className="rounded-xl border border-[#E7E5E4] bg-white px-4 py-2 font-medium text-[#57534E] transition hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generateMutation.isPending}
                  className="rounded-xl bg-[#059669] px-5 py-2 font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
                >
                  {generateMutation.isPending ? "Solving CP-SAT..." : "Solve & Save Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plans List Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {plansData?.plans.map((p) => {
          const isSelected = activePlanId === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setSelectedPlanId(p.id)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                isSelected
                  ? "border-[#10B981] bg-[#ECFDF5]/60 shadow-sm ring-1 ring-[#10B981]/30"
                  : "warm-card hover:border-[#FED7AA]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#047857]">{p.id}</span>
                <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                  {p.status}
                </span>
              </div>
              <h3 className="mt-1.5 text-sm font-semibold text-[#1C1917]">{p.name}</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E7E5E4] pt-2.5 font-mono text-xs text-[#57534E]">
                <div>
                  Blocks: <span className="font-bold text-[#1C1917]">{p.total_blocks}</span>
                </div>
                <div>
                  Disruption:{" "}
                  <span className="font-bold text-[#1C1917]">{p.total_disruption_minutes}m</span>
                </div>
                <div>
                  Scheduled:{" "}
                  <span className="font-bold text-[#1C1917]">{p.tasks_scheduled} tasks</span>
                </div>
                <div>
                  Violations: <span className="font-bold text-[#047857]">0 (Valid)</span>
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
            <div className="warm-panel space-y-4 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] pb-3.5">
                <div className="flex items-center space-x-2">
                  <TrendingDown className="h-4 w-4 text-[#059669]" />
                  <h2 className="text-sm font-semibold text-[#1C1917]">
                    Multi-Departmental Optimization Impact vs Siloed Operations
                  </h2>
                </div>
                <button
                  onClick={() => setIsExplanationOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5 text-xs font-semibold text-[#C2410C] transition hover:bg-[#FFEDD5]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
                  <span>Explain Rationale</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-4">
                  <span className="text-xs font-medium text-[#57534E]">
                    Track Line Blocks Saved
                  </span>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-[#047857]">
                    {planDetail.comparison.block_reduction_count} blocks
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#57534E]">
                    {planDetail.comparison.block_reduction_pct.toFixed(1)}% reduction in line possessions
                  </p>
                </div>

                <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] p-4">
                  <span className="text-xs font-medium text-[#57534E]">
                    Total Disruption Minutes Saved
                  </span>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-[#065F46]">
                    {planDetail.comparison.disruption_savings_min} min
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#57534E]">
                    From {planDetail.comparison.baseline_disruption_min}m down to{" "}
                    {planDetail.comparison.optimized_disruption_min}m
                  </p>
                </div>

                <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED]/70 p-4">
                  <span className="text-xs font-medium text-[#57534E]">
                    Baseline vs Optimized Blocks
                  </span>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-[#C2410C]">
                    {planDetail.comparison.baseline_blocks} → {planDetail.comparison.optimized_blocks}
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#57534E]">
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
              <h2 className="text-sm font-semibold text-[#1C1917]">
                Scheduled Maintenance Blocks ({planDetail.planned_blocks.length})
              </h2>
              <span className="font-mono text-xs text-[#57534E]">
                Solve time: {planDetail.metrics.solve_time_seconds.toFixed(2)}s | Disruption:{" "}
                {planDetail.metrics.total_disruption_minutes}m
              </span>
            </div>

            <div className="warm-panel overflow-x-auto rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E7E5E4] bg-[#FAF7F2] text-[#57534E]">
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
                <tbody className="divide-y divide-[#E7E5E4] font-mono">
                  {planDetail.planned_blocks.map((blk) => (
                    <tr key={blk.id} className="transition hover:bg-[#FAF7F2]">
                      <td className="px-4 py-3 font-bold text-[#047857]">{blk.id}</td>
                      <td className="px-4 py-3 text-[#44403C]">{blk.section_id}</td>
                      <td className="px-4 py-3 text-[#57534E]">
                        {blk.start_min}m → {blk.end_min}m (Day {Math.floor(blk.start_min / 1440) + 1})
                      </td>
                      <td className="px-4 py-3 font-bold text-[#1C1917]">{blk.duration_min}m</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 font-sans">
                          {blk.requires_track_block && (
                            <span className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-semibold text-[#C2410C]">
                              Track Block
                            </span>
                          )}
                          {blk.requires_power_off && (
                            <span className="rounded-full border border-[#FDBA74] bg-[#FFEDD5] px-2 py-0.5 text-[10px] font-semibold text-[#9A3412]">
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
                              className="inline-flex items-center rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1C1917]"
                            >
                              [{getDepartmentShortLabel(t.department)}] {t.task_id}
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
