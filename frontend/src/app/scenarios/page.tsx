"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getScenarios,
  runScenario,
  compareScenarios,
  deleteScenario,
  getSections,
  ScenarioRunRequest,
  ScenarioCompareRequest,
  ScenarioComparisonResponse,
  ScenarioSummaryResponse,
} from "@/lib/api-client";
import { DEPARTMENTS, getDepartmentShortLabel } from "@/lib/departments";
import { useToast } from "@/components/ToastProvider";
import { EmptyDbPrompt } from "@/components/EmptyDbPrompt";
import { PageHeader } from "@/components/PageHeader";
import {
  GitBranch,
  Play,
  Trash2,
  Users,
  CloudRain,
  AlertTriangle,
  Scale,
  Award,
} from "lucide-react";

export default function ScenariosPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);
  const [selectedScenarioIds, setSelectedScenarioIds] = useState<string[]>([]);
  const [comparisonResult, setComparisonResult] = useState<ScenarioComparisonResponse | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  const [scenarioName, setScenarioName] = useState("Engineering Crew Crunch (Capacity=2)");
  const [scenarioDesc, setScenarioDesc] = useState("Simulate shortage of civil track maintenance gangs");
  const [engCap, setEngCap] = useState(2);
  const [trdCap, setTrdCap] = useState(2);
  const [sntCap, setSntCap] = useState(2);

  const [hasRestriction, setHasRestriction] = useState(false);
  const [restrictedSection, setRestrictedSection] = useState("SEC-02");
  const [restrictStart, setRestrictStart] = useState(360);
  const [restrictEnd, setRestrictEnd] = useState(1080);

  const [hasEmergency, setHasEmergency] = useState(false);
  const [emergencyTitle, setEmergencyTitle] = useState("Emergency Rail Defect Ultrasonic Replacement");
  const [emergencyDept, setEmergencyDept] = useState("ENGINEERING");
  const [emergencySection, setEmergencySection] = useState("SEC-03");

  const { data: scenarios, isLoading: scenariosLoading } = useQuery({
    queryKey: ["scenarios"],
    queryFn: getScenarios,
  });

  const { data: sections } = useQuery({
    queryKey: ["sections"],
    queryFn: () => getSections(),
  });

  const runMutation = useMutation({
    mutationFn: (payload: ScenarioRunRequest) => runScenario(payload),
    onSuccess: (newScen) => {
      queryClient.invalidateQueries({ queryKey: ["scenarios"] });
      setIsRunModalOpen(false);
      setSelectedScenarioIds((prev) => [...prev, newScen.id]);
      showToast({
        type: "success",
        title: `Scenario ${newScen.id} simulated`,
        message: `${newScen.name} saved to the comparison catalog.`,
      });
    },
    onError: (err: Error) => {
      showToast({
        type: "error",
        title: "Scenario simulation failed",
        message: err.message,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteScenario(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["scenarios"] });
      setSelectedScenarioIds((prev) => prev.filter((item) => item !== id));
      setComparisonResult(null);
      showToast({
        type: "info",
        title: `Deleted scenario ${id}`,
      });
    },
    onError: (err: Error) => {
      showToast({
        type: "error",
        title: "Could not delete scenario",
        message: err.message,
      });
    },
  });

  const compareMutation = useMutation({
    mutationFn: (payload: ScenarioCompareRequest) => compareScenarios(payload),
    onSuccess: (data) => {
      setComparisonResult(data);
      setCompareError(null);
      showToast({
        type: "success",
        title: "Scenario comparison complete",
        message: data.best_scenario_name
          ? `Recommended: ${data.best_scenario_name}`
          : `${data.scenarios_evaluated} scenarios evaluated.`,
      });
    },
    onError: (err: Error) => {
      setCompareError(err.message);
      showToast({
        type: "error",
        title: "Scenario comparison failed",
        message: err.message,
      });
    },
  });

  const handleToggleSelectScenario = (id: string) => {
    setSelectedScenarioIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRunSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: ScenarioRunRequest = {
      name: scenarioName,
      description: scenarioDesc,
      params: {
        capacity_overrides: {
          ENGINEERING: engCap,
          TRACTION: trdCap,
          SNT: sntCap,
        },
        restrict_sections: hasRestriction
          ? [
              {
                section_id: restrictedSection,
                start_min: restrictStart,
                end_min: restrictEnd,
                restriction_type: "WEATHER_OR_CLOSURE",
                reason: "Emergency Track Weather/Bridge Closure",
              },
            ]
          : undefined,
        add_tasks: hasEmergency
          ? [
              {
                title: emergencyTitle,
                department: emergencyDept,
                section_id: emergencySection,
                asset_type: "Rails",
                duration_min: 120,
                earliest_start: 0,
                deadline: 2880,
                criticality: 5,
                defect_severity: 5,
                traffic_impact: 0.9,
                crew_needed: 3,
                requires_track_block: true,
                requires_power_off: emergencyDept === "TRACTION",
                requires_snt_disconnection: emergencyDept === "SNT",
                direction: "UP",
              },
            ]
          : undefined,
      },
      time_limit_seconds: 30,
      save_scenario: true,
    };
    runMutation.mutate(payload);
  };

  const handleCompareClick = () => {
    if (selectedScenarioIds.length < 1) {
      setCompareError("Please select at least 1 scenario to compare against the baseline");
      return;
    }
    const compareReq: ScenarioCompareRequest = {
      scenarios: selectedScenarioIds.map((id) => {
        const match = scenarios?.find((s: ScenarioSummaryResponse) => s.id === id);
        return {
          name: match?.name || id,
          scenario_id: id,
        };
      }),
      include_baseline: true,
      time_limit_seconds: 20,
    };
    compareMutation.mutate(compareReq);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="What-If Scenario Simulator"
        badge="Section 5"
        description="Simulate real-world operational disruptions: labor bottlenecks, timetable train traffic surges, speed restrictions, and weather storm windows"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsRunModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#C2410C]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Simulate New Scenario</span>
            </button>
            <button
              onClick={handleCompareClick}
              disabled={selectedScenarioIds.length === 0 || compareMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#047857] transition hover:bg-[#D1FAE5] disabled:opacity-50"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Compare Selected ({selectedScenarioIds.length})</span>
            </button>
          </div>
        }
      />

      {!scenariosLoading &&
        sections !== undefined &&
        sections.length === 0 &&
        scenarios?.length === 0 && (
          <EmptyDbPrompt
            title="Corridor Network Not Seeded Yet"
            description="Seed CORR-01 first before simulating labor bottlenecks, weather restrictions, or emergency defect injections."
          />
        )}

      {/* Preset Simulation Shortcuts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button
          onClick={() => {
            setScenarioName("Severe Crew Bottleneck (ENG=1, TRD=1)");
            setScenarioDesc("Simulate severe labor strike or peak festival leave");
            setEngCap(1);
            setTrdCap(1);
            setSntCap(2);
            setHasRestriction(false);
            setHasEmergency(false);
            setIsRunModalOpen(true);
          }}
          className="warm-card rounded-2xl p-4 text-left hover:border-[#FED7AA]"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C2410C]">
            <Users className="h-4 w-4 text-[#EA580C]" />
            <span>Severe Crew Bottleneck</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-tight text-[#57534E]">
            Force maximum 1 gang each for Track &amp; TRD works
          </p>
        </button>

        <button
          onClick={() => {
            setScenarioName("Monsoon Bridge Line Closure (SEC-02)");
            setScenarioDesc("Waterlogging restricts track section for 12 hours");
            setEngCap(2);
            setTrdCap(2);
            setSntCap(2);
            setHasRestriction(true);
            setRestrictedSection("SEC-02");
            setRestrictStart(360);
            setRestrictEnd(1080);
            setHasEmergency(false);
            setIsRunModalOpen(true);
          }}
          className="warm-card rounded-2xl p-4 text-left hover:border-[#A7F3D0]"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#047857]">
            <CloudRain className="h-4 w-4 text-[#10B981]" />
            <span>Section Closure (SEC-02)</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-tight text-[#57534E]">
            12-hour block closure due to weather flood alerts
          </p>
        </button>

        <button
          onClick={() => {
            setScenarioName("Urgent Rail Fracture Defect Injection");
            setScenarioDesc("Critical flaw detected by ultrasonic testing car");
            setEngCap(2);
            setTrdCap(2);
            setSntCap(2);
            setHasRestriction(false);
            setHasEmergency(true);
            setEmergencyTitle("Emergency Rail Fracture Replacement");
            setEmergencyDept("ENGINEERING");
            setEmergencySection("SEC-01");
            setIsRunModalOpen(true);
          }}
          className="warm-card rounded-2xl p-4 text-left hover:border-[#FECACA]"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#B91C1C]">
            <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
            <span>Emergency Defect Injection</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-tight text-[#57534E]">
            Inject emergency task with Criticality 5 into active timetable
          </p>
        </button>
      </div>

      {/* Multi-Scenario Side-by-Side Comparison Matrix */}
      {comparisonResult && (
        <div className="warm-panel space-y-4 rounded-2xl border border-[#A7F3D0] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E7E5E4] pb-3.5 sm:flex-row sm:items-center">
            <div className="flex items-center space-x-2">
              <Scale className="h-4 w-4 text-[#059669]" />
              <h2 className="text-sm font-semibold text-[#1C1917]">
                Multi-Scenario Comparative Decision Matrix ({comparisonResult.scenarios_evaluated}{" "}
                Evaluated)
              </h2>
            </div>
            {comparisonResult.best_scenario_name && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
                <Award className="h-4 w-4" />
                <span>Recommended: {comparisonResult.best_scenario_name}</span>
              </div>
            )}
          </div>

          {comparisonResult.best_scenario_reason && (
            <p className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3.5 text-xs leading-relaxed text-[#44403C]">
              <span className="font-semibold text-[#065F46]">Decision Justification: </span>
              {comparisonResult.best_scenario_reason}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-[#E7E5E4] bg-[#FAF7F2] text-[#57534E]">
                <tr>
                  <th className="px-4 py-3 font-sans font-semibold">Scenario Candidate</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Total Blocks</th>
                  <th className="px-4 py-3 font-semibold">Disruption (min)</th>
                  <th className="px-4 py-3 font-semibold">Cross-Dept Blocks</th>
                  <th className="px-4 py-3 font-semibold">Delayed Tasks</th>
                  <th className="px-4 py-3 font-semibold">Delay Min</th>
                  <th className="px-4 py-3 font-semibold">Solve Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4]">
                {comparisonResult.comparison_table.map((row) => {
                  const isBest = row.name === comparisonResult.best_scenario_name;
                  return (
                    <tr
                      key={row.name}
                      className={isBest ? "bg-[#ECFDF5]/70 font-bold" : "hover:bg-[#FAF7F2]"}
                    >
                      <td className="flex items-center gap-2 px-4 py-3 font-sans text-[#1C1917]">
                        {isBest && <Award className="h-3.5 w-3.5 shrink-0 text-[#059669]" />}
                        <span>{row.name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.status === "OPTIMAL"
                              ? "border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                              : "border border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]"
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#1C1917]">{row.total_blocks}</td>
                      <td className="px-4 py-3 font-semibold text-[#C2410C]">
                        {row.total_disruption_minutes}m
                      </td>
                      <td className="px-4 py-3 text-[#047857]">
                        {row.cross_departmental_blocks}
                      </td>
                      <td className="px-4 py-3">
                        <span className={row.delayed_tasks > 0 ? "text-[#B91C1C]" : "text-[#047857]"}>
                          {row.delayed_tasks}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#44403C]">{row.total_delay_minutes}m</td>
                      <td className="px-4 py-3 text-[#57534E]">
                        {row.solve_time_seconds.toFixed(2)}s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {compareError && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#B91C1C]">
          {compareError}
        </div>
      )}

      {/* Scenario Catalog List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#1C1917]">Simulated Scenario Catalog</h2>
          <span className="font-mono text-xs text-[#57534E]">
            {scenarios?.length ?? 0} scenarios saved
          </span>
        </div>

        <div className="warm-panel overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E7E5E4] bg-[#FAF7F2] text-[#57534E]">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Select</th>
                <th className="px-4 py-3.5 font-semibold">Scenario ID &amp; Name</th>
                <th className="px-4 py-3.5 font-semibold">Blocks</th>
                <th className="px-4 py-3.5 font-semibold">Disruption</th>
                <th className="px-4 py-3.5 font-semibold">Delayed Tasks</th>
                <th className="px-4 py-3.5 font-semibold">Penalty Score</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4] font-mono">
              {scenariosLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#57534E]">
                    Loading scenario catalog...
                  </td>
                </tr>
              ) : scenarios && scenarios.length > 0 ? (
                scenarios.map((s: ScenarioSummaryResponse) => {
                  const isChecked = selectedScenarioIds.includes(s.id);
                  return (
                    <tr key={s.id} className="transition hover:bg-[#FAF7F2]">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectScenario(s.id)}
                          className="cursor-pointer rounded border-[#D6D3D1] text-[#059669] focus:ring-[#10B981]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#047857]">{s.id}</div>
                        <div className="font-sans text-xs font-medium text-[#1C1917]">{s.name}</div>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#1C1917]">{s.total_blocks}</td>
                      <td className="px-4 py-3 font-bold text-[#1C1917]">
                        {s.total_disruption_minutes}m
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            s.delayed_tasks > 0 ? "font-bold text-[#B91C1C]" : "text-[#047857]"
                          }
                        >
                          {s.delayed_tasks}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#C2410C]">
                        {s.composite_penalty_score.toFixed(0)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => deleteMutation.mutate(s.id)}
                          className="text-[#78716C] transition hover:text-[#DC2626]"
                          title="Delete Scenario"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#57534E]">
                    No scenarios simulated yet. Click &quot;Simulate New Scenario&quot; above to run
                    one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simulate Modal */}
      {isRunModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
          <div className="warm-modal max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
              <div className="flex items-center space-x-2">
                <GitBranch className="h-4 w-4 text-[#EA580C]" />
                <h2 className="text-sm font-semibold text-[#1C1917]">Simulate What-If Scenario</h2>
              </div>
              <button
                onClick={() => setIsRunModalOpen(false)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleRunSubmit} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Scenario Name</label>
                <input
                  type="text"
                  required
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  className="warm-input w-full rounded-xl p-2.5"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Description / Notes</label>
                <input
                  type="text"
                  value={scenarioDesc}
                  onChange={(e) => setScenarioDesc(e.target.value)}
                  className="warm-input w-full rounded-xl p-2.5"
                />
              </div>

              <div className="space-y-2 border-t border-[#E7E5E4] pt-2">
                <span className="font-semibold text-[#1C1917]">
                  Department Crew Gang Capacities
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-[#57534E]">ENG Gangs</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={engCap}
                      onChange={(e) => setEngCap(Number(e.target.value))}
                      className="warm-input w-full rounded-xl p-2.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[#57534E]">TRD Gangs</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={trdCap}
                      onChange={(e) => setTrdCap(Number(e.target.value))}
                      className="warm-input w-full rounded-xl p-2.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[#57534E]">SNT Gangs</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={sntCap}
                      onChange={(e) => setSntCap(Number(e.target.value))}
                      className="warm-input w-full rounded-xl p-2.5 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E7E5E4] pt-2">
                <label className="flex cursor-pointer items-center space-x-2 text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={hasRestriction}
                    onChange={(e) => setHasRestriction(e.target.checked)}
                    className="rounded border-[#D6D3D1] text-[#059669] focus:ring-[#10B981]"
                  />
                  <span>Inject Section Restriction / Line Closure</span>
                </label>

                {hasRestriction && (
                  <div className="grid grid-cols-3 gap-3 pl-6 pt-1">
                    <div>
                      <label className="mb-1 block text-[#57534E]">Section</label>
                      <select
                        value={restrictedSection}
                        onChange={(e) => setRestrictedSection(e.target.value)}
                        className="warm-input w-full rounded-xl p-2"
                      >
                        {sections?.map((sec) => (
                          <option key={sec.id} value={sec.id}>
                            {sec.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[#57534E]">Start (min)</label>
                      <input
                        type="number"
                        value={restrictStart}
                        onChange={(e) => setRestrictStart(Number(e.target.value))}
                        className="warm-input w-full rounded-xl p-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[#57534E]">End (min)</label>
                      <input
                        type="number"
                        value={restrictEnd}
                        onChange={(e) => setRestrictEnd(Number(e.target.value))}
                        className="warm-input w-full rounded-xl p-2 font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-[#E7E5E4] pt-2">
                <label className="flex cursor-pointer items-center space-x-2 text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={hasEmergency}
                    onChange={(e) => setHasEmergency(e.target.checked)}
                    className="rounded border-[#D6D3D1] text-[#DC2626] focus:ring-[#EF4444]"
                  />
                  <span>Inject Emergency Urgent Task</span>
                </label>

                {hasEmergency && (
                  <div className="space-y-2 pl-6 pt-1">
                    <div>
                      <label className="mb-1 block text-[#57534E]">Emergency Title</label>
                      <input
                        type="text"
                        value={emergencyTitle}
                        onChange={(e) => setEmergencyTitle(e.target.value)}
                        className="warm-input w-full rounded-xl p-2"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[#57534E]">Department</label>
                        <select
                          value={emergencyDept}
                          onChange={(e) => setEmergencyDept(e.target.value)}
                          className="warm-input w-full rounded-xl p-2"
                        >
                          {DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>
                              {getDepartmentShortLabel(dept)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[#57534E]">Section</label>
                        <select
                          value={emergencySection}
                          onChange={(e) => setEmergencySection(e.target.value)}
                          className="warm-input w-full rounded-xl p-2"
                        >
                          {sections?.map((sec) => (
                            <option key={sec.id} value={sec.id}>
                              {sec.id}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-2 border-t border-[#E7E5E4] pt-3">
                <button
                  type="button"
                  onClick={() => setIsRunModalOpen(false)}
                  className="rounded-xl border border-[#E7E5E4] bg-white px-4 py-2 font-medium text-[#57534E] transition hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={runMutation.isPending}
                  className="rounded-xl bg-[#EA580C] px-5 py-2 font-semibold text-white transition hover:bg-[#C2410C] disabled:opacity-50"
                >
                  {runMutation.isPending ? "Simulating CP-SAT..." : "Run Simulation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
