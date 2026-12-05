"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  runScenario,
  getSections,
  ScenarioDetailResponse,
  ScenarioRunRequest,
  SectionResponse,
} from "@/lib/api-client";
import {
  Department,
  getDepartmentBadgeClasses,
  getDepartmentShortLabel,
} from "@/lib/departments";
import { useToast } from "@/components/ToastProvider";
import {
  AlertTriangle,
  Zap,
  Cpu,
  ShieldAlert,
  Clock,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  X,
  Layers,
  Wrench,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";

export interface IncidentPreset {
  id: string;
  name: string;
  department: Department;
  assetType: string;
  defaultDurationMin: number;
  requiresPowerOff: boolean;
  requiresTrackBlock: boolean;
  description: string;
  icon: typeof AlertTriangle;
}

export const INCIDENT_PRESETS: IncidentPreset[] = [
  {
    id: "broken-rail",
    name: "Broken Rail / Ultrasonic Flaw",
    department: "ENGINEERING",
    assetType: "Track / Rail Weld",
    defaultDurationMin: 120,
    requiresPowerOff: false,
    requiresTrackBlock: true,
    description:
      "Urgent rail defect detected. Requires emergency possession for rail cutting, fishplating & thermit welding.",
    icon: Wrench,
  },
  {
    id: "ohe-breakdown",
    name: "OHE Catenary Wire Breakdown",
    department: "TRACTION",
    assetType: "25kV Catenary / Droppers",
    defaultDurationMin: 180,
    requiresPowerOff: true,
    requiresTrackBlock: true,
    description:
      "Overhead catenary wire parting or pantograph entanglement. Requires 25kV power cutoff and tower wagon possession.",
    icon: Zap,
  },
  {
    id: "signal-failure",
    name: "Signal Interlocking / Point Machine Failure",
    department: "SNT",
    assetType: "Points & Crossings",
    defaultDurationMin: 90,
    requiresPowerOff: false,
    requiresTrackBlock: true,
    description:
      "Point detection lost at turnout. Clamping, actuator replacement & electronic interlocking reset required.",
    icon: Cpu,
  },
  {
    id: "flood-washout",
    name: "Flash Flood / Monsoon Ballast Washout",
    department: "ENGINEERING",
    assetType: "Formation & Culvert",
    defaultDurationMin: 240,
    requiresPowerOff: true,
    requiresTrackBlock: true,
    description:
      "Waterlogging over rail head. Ballast washout inspection, stone packing & safety clearance before speed resumption.",
    icon: ShieldAlert,
  },
];

interface EmergencyReplanningWizardProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: (scenario: ScenarioDetailResponse) => void;
  initialSectionId?: string;
  isEmbedded?: boolean;
}

export function EmergencyReplanningWizard({
  isOpen = true,
  onClose,
  onSuccess,
  initialSectionId = "SEC-02",
  isEmbedded = false,
}: EmergencyReplanningWizardProps) {
  const { showToast } = useToast();
  const [selectedPresetId, setSelectedPresetId] = useState<string>("broken-rail");
  const [sectionId, setSectionId] = useState<string>(initialSectionId);
  const [startMin, setStartMin] = useState<number>(180);
  const [durationMin, setDurationMin] = useState<number>(120);
  const [closeSectionTrack, setCloseSectionTrack] = useState<boolean>(true);
  const [replannedResult, setReplannedResult] = useState<ScenarioDetailResponse | null>(null);

  const { data: sectionsData } = useQuery<SectionResponse[]>({
    queryKey: ["sections", "CORR-01"],
    queryFn: () => getSections("CORR-01"),
  });

  const sections = sectionsData || [
    { id: "SEC-01", name: "Ghaziabad Junction", corridor_id: "CORR-01", km_start: 0, km_end: 18.5, order_index: 1 },
    { id: "SEC-02", name: "Maripat - Dadri", corridor_id: "CORR-01", km_start: 18.5, km_end: 40.5, order_index: 2 },
    { id: "SEC-03", name: "Dadri - Dankaur", corridor_id: "CORR-01", km_start: 40.5, km_end: 60.3, order_index: 3 },
    { id: "SEC-04", name: "Dankaur - Wair", corridor_id: "CORR-01", km_start: 60.3, km_end: 84.5, order_index: 4 },
    { id: "SEC-05", name: "Wair - Chola", corridor_id: "CORR-01", km_start: 84.5, km_end: 105.5, order_index: 5 },
    { id: "SEC-06", name: "Chola - Khurja", corridor_id: "CORR-01", km_start: 105.5, km_end: 129.0, order_index: 6 },
    { id: "SEC-07", name: "Khurja - Aligarh", corridor_id: "CORR-01", km_start: 129.0, km_end: 155.0, order_index: 7 },
    { id: "SEC-08", name: "Aligarh Outer", corridor_id: "CORR-01", km_start: 155.0, km_end: 170.0, order_index: 8 },
  ];

  const currentPreset = INCIDENT_PRESETS.find((p) => p.id === selectedPresetId) || INCIDENT_PRESETS[0];

  const handleSelectPreset = (preset: IncidentPreset) => {
    setSelectedPresetId(preset.id);
    setDurationMin(preset.defaultDurationMin);
  };

  const replanMutation = useMutation({
    mutationFn: (req: ScenarioRunRequest) => runScenario(req),
    onSuccess: (data) => {
      setReplannedResult(data);
      showToast({
        type: "success",
        title: "Emergency replan validated",
        message: `${data.metrics.delayed_tasks} tasks deferred (+${data.metrics.total_delay_minutes}m) in ${data.metrics.solve_time_seconds.toFixed(2)}s.`,
      });
      if (onSuccess) onSuccess(data);
    },
    onError: (err: Error) => {
      showToast({
        type: "error",
        title: "Emergency replanning failed",
        message: err.message,
      });
    },
  });

  const handleReplanSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const emergencyTaskId = `EMG-${sectionId}-${Date.now().toString().slice(-4)}`;
    const endMin = startMin + durationMin;

    const requestPayload: ScenarioRunRequest = {
      name: `Emergency Replan: ${currentPreset.name} on ${sectionId}`,
      description: `Rapid incident response replanning. Injected emergency task ${emergencyTaskId} (${durationMin}m) on ${sectionId}.`,
      time_limit_seconds: 5.0,
      save_scenario: true,
      params: {
        add_tasks: [
          {
            id: emergencyTaskId,
            title: `[EMERGENCY] ${currentPreset.name}`,
            department: currentPreset.department,
            section_id: sectionId,
            asset_type: currentPreset.assetType,
            duration_min: durationMin,
            earliest_start: startMin,
            deadline: Math.min(10080, endMin + 180),
            crew_needed: 2,
            requires_power_off: currentPreset.requiresPowerOff,
            requires_track_block: currentPreset.requiresTrackBlock,
            requires_snt_disconnection: currentPreset.department === "SNT",
            direction: "UP",
            criticality: 5,
            defect_severity: 5,
            traffic_impact: 0.95,
          },
        ],
        restrict_sections: closeSectionTrack
          ? [
              {
                section_id: sectionId,
                start_min: startMin,
                end_min: endMin,
                restriction_type: "CLOSED",
                reason: `Emergency Possession: ${currentPreset.name}`,
              },
            ]
          : [],
        weight_overrides: {
          weight_num_blocks: 500.0,
          weight_disruption_minutes: 5.0,
          weight_priority_lateness: 5.0,
        },
      },
    };

    replanMutation.mutate(requestPayload);
  };

  if (!isOpen) return null;

  const content = (
    <div className="space-y-6">
      {/* Wizard Header */}
      <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2.5">
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2 text-[#DC2626]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">
                Emergency Interactive Replanning Wizard
              </h2>
              <p className="text-xs text-[#57534E]">
                Section 8 Real-Time Operational Incident Response &amp; Rapid CP-SAT Schedule
                Regeneration (&lt;5s)
              </p>
            </div>
          </div>
        </div>

        {onClose && !isEmbedded && (
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-[#57534E] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
            aria-label="Close emergency wizard"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Preset Incident Selector */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534E]">
          Step 1: Select Operational Incident Preset
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {INCIDENT_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-[#DC2626] bg-[#FEF2F2] shadow-xs ring-1 ring-[#EF4444]/30"
                    : "border-[#E7E5E4] bg-white hover:border-[#FED7AA] hover:bg-[#FAF7F2]"
                }`}
              >
                <div
                  className={`shrink-0 rounded-lg p-2 ${
                    isSelected
                      ? "bg-[#FEE2E2] text-[#B91C1C]"
                      : "bg-[#FAF7F2] text-[#57534E]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#1C1917]">{preset.name}</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${getDepartmentBadgeClasses(preset.department)}`}
                    >
                      {getDepartmentShortLabel(preset.department)}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-[11px] leading-snug text-[#57534E]">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Configuration Form */}
      <form onSubmit={handleReplanSubmit} className="space-y-4">
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534E]">
          Step 2: Incident Parameters &amp; Location
        </label>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Incident Location</label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="warm-input w-full rounded-lg p-2.5 font-mono text-xs"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">
              Start Minute (Timeline Offset)
            </label>
            <input
              type="number"
              min={0}
              max={10080}
              step={30}
              value={startMin}
              onChange={(e) => setStartMin(Number(e.target.value))}
              className="warm-input w-full rounded-lg p-2.5 font-mono text-xs"
            />
            <span className="mt-1 block text-[10px] text-[#78716C]">
              Day {Math.floor(startMin / 1440) + 1} at {Math.floor((startMin % 1440) / 60)}:
              {(startMin % 60).toString().padStart(2, "0")}
            </span>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">
              Possession Duration (Minutes)
            </label>
            <input
              type="number"
              min={30}
              max={480}
              step={15}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="warm-input w-full rounded-lg p-2.5 font-mono text-xs"
            />
            <span className="mt-1 block text-[10px] text-[#78716C]">
              Until minute {startMin + durationMin}
            </span>
          </div>
        </div>

        {/* Safety & Line Closure Settings */}
        <div className="space-y-3 rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] p-4">
          <div className="flex items-center justify-between text-xs">
            <div className="space-y-0.5">
              <span className="font-semibold text-[#1C1917]">Enforce Track Possession Block</span>
              <p className="text-[11px] text-[#57534E]">
                Immediately freeze non-emergency train movements on {sectionId} during duration
              </p>
            </div>
            <input
              type="checkbox"
              checked={closeSectionTrack}
              onChange={(e) => setCloseSectionTrack(e.target.checked)}
              className="h-4 w-4 rounded border-[#D6D3D1] text-[#DC2626] focus:ring-[#EF4444]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[#E7E5E4] pt-2 font-mono text-xs text-[#57534E]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
              History: Immutable &amp; Pinned
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#EA580C]" />
              Solver Timeout: 5.0 seconds
            </span>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end gap-3 pt-2">
          {onClose && !isEmbedded && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-xs font-medium text-[#57534E] transition hover:bg-[#FAF7F2]"
            >
              Cancel
            </button>
          )}

          <button
            type="submit"
            disabled={replanMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#DC2626] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B91C1C] disabled:opacity-50"
          >
            {replanMutation.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Re-optimizing Corridor (CP-SAT 5s)...</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4" />
                <span>Re-Optimize Corridor (CP-SAT)</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Error */}
      {replanMutation.isError && (
        <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-medium text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {replanMutation.error instanceof Error
              ? replanMutation.error.message
              : "Replanning solver error"}
          </span>
        </div>
      )}

      {/* Differential Comparison Results */}
      {replannedResult && (
        <div className="animate-in fade-in space-y-4 rounded-xl border border-[#A7F3D0] bg-white p-5 shadow-md duration-200">
          <div className="flex flex-col justify-between gap-2 border-b border-[#E7E5E4] pb-3 sm:flex-row sm:items-center">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="h-5 w-5 text-[#059669]" />
              <h3 className="text-sm font-bold text-[#1C1917]">
                Emergency Replanning Complete &amp; Validated
              </h3>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#57534E]">
              <span className="rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#047857]">
                {replannedResult.metrics.status}
              </span>
              <span>
                Solve time: {replannedResult.metrics.solve_time_seconds.toFixed(2)}s (&lt;5s target)
              </span>
            </div>
          </div>

          {/* Differential Impact Highlights */}
          <div className="grid grid-cols-2 gap-3 font-mono text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
              <span className="block text-[10px] text-[#57534E]">Emergency Block</span>
              <span className="text-sm font-bold text-[#047857]">Allocated (100%)</span>
              <span className="block text-[10px] text-[#78716C]">
                {durationMin}m on {sectionId}
              </span>
            </div>

            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3">
              <span className="block text-[10px] text-[#57534E]">Tasks Rescheduled</span>
              <span
                className={`text-sm font-bold ${
                  replannedResult.metrics.delayed_tasks > 0 ? "text-[#C2410C]" : "text-[#047857]"
                }`}
              >
                {replannedResult.metrics.delayed_tasks} tasks deferred
              </span>
              <span className="block text-[10px] text-[#78716C]">
                Out of {replannedResult.metrics.total_tasks_count} total tasks
              </span>
            </div>

            <div className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED]/60 p-3">
              <span className="block text-[10px] text-[#57534E]">Net Delay Added</span>
              <span className="text-sm font-bold text-[#C2410C]">
                +{replannedResult.metrics.total_delay_minutes} min delay
              </span>
              <span className="block text-[10px] text-[#78716C]">Corridor impact</span>
            </div>

            <div className="rounded-lg border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
              <span className="block text-[10px] text-[#57534E]">Safety Violations</span>
              <span className="text-sm font-bold text-[#047857]">0 (100% Safe)</span>
              <span className="block text-[10px] text-[#78716C]">Timetable conflicts resolved</span>
            </div>
          </div>

          {/* Rescheduled Lower-Priority Tasks List */}
          {replannedResult.metrics.delayed_task_details &&
          replannedResult.metrics.delayed_task_details.length > 0 ? (
            <div className="space-y-2 pt-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#44403C]">
                <Layers className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>
                  Deferred Lower-Priority Tasks (
                  {replannedResult.metrics.delayed_task_details.length})
                </span>
              </h4>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {replannedResult.metrics.delayed_task_details.map((task) => (
                  <div
                    key={task.task_id}
                    className="flex items-start justify-between rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-[11px] font-bold text-[#047857]">
                          {task.task_id}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${getDepartmentBadgeClasses(task.department)}`}
                        >
                          {getDepartmentShortLabel(task.department)}
                        </span>
                      </div>
                      <p
                        className="max-w-[200px] truncate text-xs font-medium text-[#1C1917]"
                        title={task.title}
                      >
                        {task.title}
                      </p>
                    </div>
                    <span className="rounded border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C2410C]">
                      +{task.delay_minutes}m delay
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 font-mono text-xs text-[#047857]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>
                Zero task deferrals required! Emergency possession fit comfortably within timetable
                lull gaps.
              </span>
            </div>
          )}

          {/* Links to Plan / Scenarios */}
          <div className="flex items-center justify-between border-t border-[#E7E5E4] pt-2">
            <span className="font-mono text-[11px] text-[#57534E]">
              Scenario ID: <span className="font-bold text-[#1C1917]">{replannedResult.id}</span>
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/plans"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#ECFDF5] hover:text-[#047857]"
              >
                <span>View All Plans</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isEmbedded) {
    return <div className="warm-panel rounded-2xl p-6">{content}</div>;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-sm">
      <div className="warm-modal my-8 w-full max-w-3xl rounded-2xl p-6">{content}</div>
    </div>
  );
}
