"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getConfigDefaults, getPriorityRanking } from "@/lib/api-client";
import { DEPARTMENTS, getDepartmentShortLabel } from "@/lib/departments";
import { PageHeader } from "@/components/PageHeader";
import { Sliders, RotateCcw } from "lucide-react";

const FALLBACK_WEIGHTS = {
  criticality: 0.35,
  defect_severity: 0.30,
  overdue_ratio: 0.20,
  traffic_impact: 0.15,
};

export default function PriorityPage() {
  const [wCrit, setWCrit] = useState<number>(FALLBACK_WEIGHTS.criticality);
  const [wSev, setWSev] = useState<number>(FALLBACK_WEIGHTS.defect_severity);
  const [wDue, setWDue] = useState<number>(FALLBACK_WEIGHTS.overdue_ratio);
  const [wTraf, setWTraf] = useState<number>(FALLBACK_WEIGHTS.traffic_impact);

  const [selectedDept, setSelectedDept] = useState<string>("");
  const [selectedBand, setSelectedBand] = useState<string>("");

  const { data: configDefaults } = useQuery({
    queryKey: ["config-defaults"],
    queryFn: getConfigDefaults,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (configDefaults?.priority_weights) {
      setWCrit(configDefaults.priority_weights.criticality);
      setWSev(configDefaults.priority_weights.defect_severity);
      setWDue(configDefaults.priority_weights.overdue_ratio);
      setWTraf(configDefaults.priority_weights.traffic_impact);
    }
  }, [configDefaults]);

  const weightSum = Number((wCrit + wSev + wDue + wTraf).toFixed(3));
  const isWeightsValid = Math.abs(weightSum - 1.0) < 0.001;

  const { data: rankingData, isLoading, isFetching } = useQuery({
    queryKey: [
      "priority-ranking",
      wCrit,
      wSev,
      wDue,
      wTraf,
      selectedDept,
      selectedBand,
    ],
    queryFn: () =>
      getPriorityRanking({
        weightCriticality: wCrit,
        weightSeverity: wSev,
        weightOverdue: wDue,
        weightTraffic: wTraf,
        department: selectedDept || undefined,
        priorityBand: selectedBand || undefined,
      }),
    enabled: isWeightsValid,
  });

  const handleNormalize = () => {
    if (weightSum <= 0) return;
    setWCrit(Number((wCrit / weightSum).toFixed(2)));
    setWSev(Number((wSev / weightSum).toFixed(2)));
    setWDue(Number((wDue / weightSum).toFixed(2)));
    setWTraf(
      Number(
        (
          1.0 -
          Number((wCrit / weightSum).toFixed(2)) -
          Number((wSev / weightSum).toFixed(2)) -
          Number((wDue / weightSum).toFixed(2))
        ).toFixed(2)
      )
    );
  };

  const handleResetDefaults = () => {
    const defaults = configDefaults?.priority_weights ?? FALLBACK_WEIGHTS;
    setWCrit(defaults.criticality);
    setWSev(defaults.defect_severity);
    setWDue(defaults.overdue_ratio);
    setWTraf(defaults.traffic_impact);
  };

  const getBandBadge = (band: string) => {
    switch (band) {
      case "CRITICAL":
        return (
          <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[10px] font-bold text-[#B91C1C] border border-[#FECACA]">
            CRITICAL (80-100)
          </span>
        );
      case "HIGH":
        return (
          <span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[10px] font-bold text-[#C2410C] border border-[#FED7AA]">
            HIGH (60-79)
          </span>
        );
      case "MEDIUM":
        return (
          <span className="rounded-full bg-[#FFEDD5] px-2.5 py-0.5 text-[10px] font-bold text-[#C2410C] border border-[#FDBA74]">
            MEDIUM (40-59)
          </span>
        );
      case "LOW":
        return (
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857] border border-[#A7F3D0]">
            LOW (&lt;40)
          </span>
        );
      default:
        return <span>{band}</span>;
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <PageHeader
        title="Multi-Criteria Priority Scoring"
        badge="Section 2"
        description="Explainable 0-100 priority index calculating urgency across Engineering, TRD, and S&T tasks with mathematical factor traceability"
        actions={
          <button
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:border-[#FED7AA] hover:bg-[#FFF7ED] transition"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#F97316]" />
            <span>Reset IR Defaults</span>
          </button>
        }
      />

      {/* Interactive Weights Workbench */}
      <div className="warm-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E5E4] pb-3">
          <div className="flex items-center space-x-2">
            <Sliders className="h-4 w-4 text-[#F97316]" />
            <h2 className="text-sm font-semibold text-[#1C1917]">
              Interactive Objective Weights Tuning
            </h2>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-[#57534E]">Sum of Weights:</span>
            <span
              className={`font-mono font-bold px-2.5 py-0.5 rounded-full ${
                isWeightsValid
                  ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                  : "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
              }`}
            >
              {weightSum.toFixed(2)} / 1.00
            </span>
            {!isWeightsValid && (
              <button
                onClick={handleNormalize}
                className="rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-2.5 py-1 text-[11px] font-semibold text-white transition"
              >
                Auto-Normalize to 1.0
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-5 text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <span className="text-[#C2410C]">Asset Criticality</span>
              <span className="font-mono text-[#1C1917]">{Math.round(wCrit * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={wCrit}
              onChange={(e) => setWCrit(Number(e.target.value))}
              className="w-full accent-[#EF4444]"
            />
            <p className="text-[11px] text-[#57534E]">Safety risk of asset failure</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <span className="text-[#C2410C]">Defect Severity</span>
              <span className="font-mono text-[#1C1917]">{Math.round(wSev * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={wSev}
              onChange={(e) => setWSev(Number(e.target.value))}
              className="w-full accent-[#F97316]"
            />
            <p className="text-[11px] text-[#57534E]">USFD / OHE inspection grade</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <span className="text-[#047857]">Overdue Ratio</span>
              <span className="font-mono text-[#1C1917]">{Math.round(wDue * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={wDue}
              onChange={(e) => setWDue(Number(e.target.value))}
              className="w-full accent-[#10B981]"
            />
            <p className="text-[11px] text-[#57534E]">Schedule slippage beyond due date</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <span className="text-[#047857]">Traffic Impact</span>
              <span className="font-mono text-[#1C1917]">{Math.round(wTraf * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={wTraf}
              onChange={(e) => setWTraf(Number(e.target.value))}
              className="w-full accent-[#059669]"
            />
            <p className="text-[11px] text-[#57534E]">Corridor train throughput sensitivity</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="warm-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[#57534E] font-medium mr-1">Department:</span>
          {(["", ...DEPARTMENTS] as const).map((dept) => (
            <button
              key={dept}
              onClick={() => setSelectedDept(dept)}
              className={`rounded-xl px-3 py-1.5 transition ${
                selectedDept === dept
                  ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] font-semibold"
                  : "bg-[#FFFBF5] text-[#57534E] hover:text-[#1C1917] border border-[#E7E5E4]"
              }`}
            >
              {dept === "" ? "All" : getDepartmentShortLabel(dept)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[#57534E] font-medium mr-1">Priority Band:</span>
          {["", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((band) => (
            <button
              key={band}
              onClick={() => setSelectedBand(band)}
              className={`rounded-xl px-3 py-1.5 transition ${
                selectedBand === band
                  ? "bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] font-semibold"
                  : "bg-[#FFFBF5] text-[#57534E] hover:text-[#1C1917] border border-[#E7E5E4]"
              }`}
            >
              {band === "" ? "All" : band}
            </button>
          ))}
        </div>
      </div>

      {/* Ranked Tasks Table */}
      <div className="warm-panel rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E7E5E4] bg-[#FFFBF5] text-[#44403C]">
            <tr>
              <th className="px-4 py-3.5 font-semibold">Rank</th>
              <th className="px-4 py-3.5 font-semibold">Task ID &amp; Description</th>
              <th className="px-4 py-3.5 font-semibold">Department</th>
              <th className="px-4 py-3.5 font-semibold">Section</th>
              <th className="px-4 py-3.5 font-semibold">Score (0-100)</th>
              <th className="px-4 py-3.5 font-semibold">Band</th>
              <th className="px-4 py-3.5 font-semibold min-w-[220px]">
                Factor Contributions Breakdown
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E5E4] font-mono">
            {isLoading || isFetching ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#57534E]">
                  Calculating real-time priority scores...
                </td>
              </tr>
            ) : rankingData?.tasks && rankingData.tasks.length > 0 ? (
              rankingData.tasks.map((item, idx) => (
                <tr key={item.task_id} className="hover:bg-[#FFF7ED]/50 transition">
                  <td className="px-4 py-3 font-bold text-[#57534E]">#{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#047857]">{item.task_id}</div>
                    <div
                      className="font-sans text-xs text-[#1C1917] truncate max-w-sm"
                      title={item.title}
                    >
                      {item.title}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-sans">
                    {item.department === "ENGINEERING" && (
                      <span className="text-[#C2410C] font-semibold">ENG</span>
                    )}
                    {item.department === "TRACTION" && (
                      <span className="text-[#EA580C] font-semibold">TRD</span>
                    )}
                    {item.department === "SNT" && (
                      <span className="text-[#047857] font-semibold">SNT</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#44403C]">{item.section_id}</td>
                  <td className="px-4 py-3">
                    <span className="text-sm font-bold text-[#1C1917]">
                      {item.score.toFixed(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-sans">{getBandBadge(item.priority_band)}</td>
                  <td className="px-4 py-3">
                    <div className="space-y-1.5 font-sans text-[11px]">
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F5F5F4]">
                        <div
                          style={{ width: `${item.contributions.criticality}%` }}
                          className="bg-[#EF4444]"
                          title={`Criticality: ${item.contributions.criticality.toFixed(1)}`}
                        />
                        <div
                          style={{ width: `${item.contributions.defect_severity}%` }}
                          className="bg-[#F97316]"
                          title={`Defect Severity: ${item.contributions.defect_severity.toFixed(1)}`}
                        />
                        <div
                          style={{ width: `${item.contributions.overdue_ratio}%` }}
                          className="bg-[#10B981]"
                          title={`Overdue Ratio: ${item.contributions.overdue_ratio.toFixed(1)}`}
                        />
                        <div
                          style={{ width: `${item.contributions.traffic_impact}%` }}
                          className="bg-[#059669]"
                          title={`Traffic Impact: ${item.contributions.traffic_impact.toFixed(1)}`}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-[#57534E] font-mono">
                        <span>Crit: +{item.contributions.criticality.toFixed(1)}</span>
                        <span>Sev: +{item.contributions.defect_severity.toFixed(1)}</span>
                        <span>Due: +{item.contributions.overdue_ratio.toFixed(1)}</span>
                        <span>Traf: +{item.contributions.traffic_impact.toFixed(1)}</span>
                      </div>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#57534E]">
                  No tasks available for ranking. Adjust filters or seed database.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
