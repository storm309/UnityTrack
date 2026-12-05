"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getSections,
  getTrains,
  PlanResponse,
  PlannedBlockResponse,
  PlannedTaskResponse,
  SectionResponse,
  TrainSlotResponse,
} from "@/lib/api-client";
import {
  Department,
  getDepartmentBadgeClasses,
  getDepartmentShortLabel,
} from "@/lib/departments";
import {
  Calendar,
  Layers,
  Train,
  X,
  Eye,
  EyeOff,
  Sparkles,
} from "lucide-react";

interface GanttTimelineProps {
  plan: PlanResponse;
  corridorId?: string;
}

type DepartmentFilter = "ALL" | Department | "BUNDLED";

export function GanttTimeline({ plan, corridorId = "CORR-01" }: GanttTimelineProps) {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [showTrains, setShowTrains] = useState<boolean>(true);
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentFilter>("ALL");
  const [selectedBlock, setSelectedBlock] = useState<PlannedBlockResponse | null>(null);
  const [hoveredTrain, setHoveredTrain] = useState<string | null>(null);

  const { data: sectionsData } = useQuery<SectionResponse[]>({
    queryKey: ["sections", corridorId],
    queryFn: () => getSections(corridorId),
  });

  const { data: trainsData } = useQuery<TrainSlotResponse[]>({
    queryKey: ["trains", corridorId],
    queryFn: () => getTrains({ corridorId }),
  });

  // Default fallback sections if not yet loaded or empty
  const sections = useMemo(() => {
    if (sectionsData && sectionsData.length > 0) {
      return [...sectionsData].sort((a, b) => a.id.localeCompare(b.id));
    }
    return [
      { id: "SEC-01", name: "Ghaziabad Junction", corridor_id: "CORR-01", km_start: 0, km_end: 18.5, order_index: 1 },
      { id: "SEC-02", name: "Maripat - Dadri", corridor_id: "CORR-01", km_start: 18.5, km_end: 40.5, order_index: 2 },
      { id: "SEC-03", name: "Dadri - Dankaur", corridor_id: "CORR-01", km_start: 40.5, km_end: 60.3, order_index: 3 },
      { id: "SEC-04", name: "Dankaur - Wair", corridor_id: "CORR-01", km_start: 60.3, km_end: 84.5, order_index: 4 },
      { id: "SEC-05", name: "Wair - Chola", corridor_id: "CORR-01", km_start: 84.5, km_end: 105.5, order_index: 5 },
      { id: "SEC-06", name: "Chola - Khurja", corridor_id: "CORR-01", km_start: 105.5, km_end: 129.0, order_index: 6 },
      { id: "SEC-07", name: "Khurja - Aligarh", corridor_id: "CORR-01", km_start: 129.0, km_end: 155.0, order_index: 7 },
      { id: "SEC-08", name: "Aligarh Outer", corridor_id: "CORR-01", km_start: 155.0, km_end: 170.0, order_index: 8 },
    ];
  }, [sectionsData]);

  // Section index mapping for Y coordinates
  const sectionIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    sections.forEach((sec, idx) => {
      map.set(sec.id, idx);
    });
    return map;
  }, [sections]);

  // Day window boundaries (minutes in planning horizon)
  const dayStartMin = (selectedDay - 1) * 1440;
  const dayEndMin = selectedDay * 1440;

  // Filter planned blocks for the selected day and department
  const dayBlocks = useMemo(() => {
    return plan.planned_blocks.filter((blk) => {
      const inDay = blk.end_min > dayStartMin && blk.start_min < dayEndMin;
      if (!inDay) return false;

      if (departmentFilter === "ALL") return true;
      if (departmentFilter === "BUNDLED") {
        return blk.is_cross_departmental || blk.departments.length > 1;
      }
      return blk.departments.includes(departmentFilter);
    });
  }, [plan.planned_blocks, dayStartMin, dayEndMin, departmentFilter]);

  // Train paths grouped by train_no for the selected day
  const dayTrainPaths = useMemo(() => {
    if (!trainsData) return [];

    const grouped = new Map<string, TrainSlotResponse[]>();
    trainsData.forEach((slot) => {
      if (slot.end_min > dayStartMin && slot.start_min < dayEndMin) {
        if (!grouped.has(slot.train_no)) {
          grouped.set(slot.train_no, []);
        }
        grouped.get(slot.train_no)?.push(slot);
      }
    });

    const paths: {
      train_no: string;
      priority: number;
      points: { xMin: number; yIdx: number; slot: TrainSlotResponse }[];
    }[] = [];

    grouped.forEach((slots, trainNo) => {
      slots.sort((a, b) => a.start_min - b.start_min);
      const points = slots
        .filter((s) => sectionIndexMap.has(s.section_id))
        .map((s) => {
          const yIdx = sectionIndexMap.get(s.section_id) ?? 0;
          const midMin = (s.start_min + s.end_min) / 2;
          const xMin = Math.max(0, Math.min(1440, midMin - dayStartMin));
          return { xMin, yIdx, slot: s };
        });

      if (points.length > 0) {
        paths.push({
          train_no: trainNo,
          priority: slots[0].priority,
          points,
        });
      }
    });

    return paths;
  }, [trainsData, dayStartMin, dayEndMin, sectionIndexMap]);

  const timeTicks = [
    { min: 0, label: "00:00" },
    { min: 120, label: "02:00" },
    { min: 240, label: "04:00" },
    { min: 360, label: "06:00" },
    { min: 480, label: "08:00" },
    { min: 600, label: "10:00" },
    { min: 720, label: "12:00" },
    { min: 840, label: "14:00" },
    { min: 960, label: "16:00" },
    { min: 1080, label: "18:00" },
    { min: 1200, label: "20:00" },
    { min: 1320, label: "22:00" },
    { min: 1440, label: "24:00" },
  ];

  const formatMinToTime = (minOffset: number) => {
    const min = ((minOffset % 1440) + 1440) % 1440;
    const h = Math.floor(min / 60);
    const m = Math.floor(min % 60);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
  };

  // Warm semantic colors for block bars
  const getBlockStyles = (block: PlannedBlockResponse) => {
    if (block.is_cross_departmental || block.departments.length > 1) {
      return {
        bg: "bg-gradient-to-r from-[#059669] to-[#EA580C]",
        border: "border-[#047857]",
        text: "text-white font-bold",
        durationText: "text-white/95",
      };
    }
    const dept = block.departments[0] || "";
    switch (dept.toUpperCase()) {
      case "ENGINEERING":
      case "ENG":
        return {
          bg: "bg-[#F59E0B]",
          border: "border-[#D97706]",
          text: "text-[#1C1917] font-bold",
          durationText: "text-[#1C1917]/90",
        };
      case "TRACTION":
      case "TRD":
        return {
          bg: "bg-[#EA580C]",
          border: "border-[#C2410C]",
          text: "text-white font-bold",
          durationText: "text-white/95",
        };
      case "SNT":
      case "S&T":
        return {
          bg: "bg-[#10B981]",
          border: "border-[#059669]",
          text: "text-white font-bold",
          durationText: "text-white/95",
        };
      default:
        return {
          bg: "bg-[#047857]",
          border: "border-[#065F46]",
          text: "text-white font-bold",
          durationText: "text-white/95",
        };
    }
  };

  const ROW_HEIGHT = 56;
  const HEADER_HEIGHT = 42;
  const TOTAL_HEIGHT = sections.length * ROW_HEIGHT + HEADER_HEIGHT;

  return (
    <div className="warm-panel space-y-4 rounded-2xl p-5 sm:p-6">
      {/* Header & Controls Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E7E5E4] pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Train className="h-5 w-5 text-[#059669]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1917]">
              Corridor Time-Space Gantt Diagram (Section 7)
            </h2>
            <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
              7-Day Horizon
            </span>
          </div>
          <p className="text-xs text-[#57534E]">
            Interactive train timetable strings overlaid with CP-SAT maintenance possessions across corridor track sections.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-medium text-[#44403C]">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-[#F59E0B]" />
            <span>Engineering</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-[#EA580C]" />
            <span>TRD</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-[#10B981]" />
            <span>S&amp;T</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-gradient-to-r from-[#059669] to-[#EA580C]" />
            <span>Bundled</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#B91C1C]">
            <span className="inline-block h-0.5 w-4 bg-[#DC2626]" />
            <span>Train Path</span>
          </div>
        </div>
      </div>

      {/* Toolbar: Day Selector, Filter, and Train Toggle */}
      <div className="flex flex-col justify-between gap-3 text-xs md:flex-row md:items-center">
        {/* Day Switcher */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="mr-1 flex items-center gap-1 font-medium text-[#57534E]">
            <Calendar className="h-3.5 w-3.5 text-[#78716C]" /> Day:
          </span>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDay(d)}
              className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition ${
                selectedDay === d
                  ? "bg-[#059669] text-white shadow-sm"
                  : "border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
              }`}
            >
              Day {d}
            </button>
          ))}
        </div>

        {/* Action Buttons: Department filter & Train visibility */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-0.5 text-[11px]">
            <button
              onClick={() => setDepartmentFilter("ALL")}
              className={`rounded-md px-2 py-0.5 transition ${
                departmentFilter === "ALL"
                  ? "bg-white font-semibold text-[#1C1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setDepartmentFilter("ENGINEERING")}
              className={`rounded-md px-2 py-0.5 transition ${
                departmentFilter === "ENGINEERING"
                  ? "bg-[#FFF7ED] font-semibold text-[#C2410C]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              ENG
            </button>
            <button
              onClick={() => setDepartmentFilter("TRACTION")}
              className={`rounded-md px-2 py-0.5 transition ${
                departmentFilter === "TRACTION"
                  ? "bg-[#FFEDD5] font-semibold text-[#9A3412]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              TRD
            </button>
            <button
              onClick={() => setDepartmentFilter("SNT")}
              className={`rounded-md px-2 py-0.5 transition ${
                departmentFilter === "SNT"
                  ? "bg-[#ECFDF5] font-semibold text-[#047857]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              S&amp;T
            </button>
            <button
              onClick={() => setDepartmentFilter("BUNDLED")}
              className={`rounded-md px-2 py-0.5 transition ${
                departmentFilter === "BUNDLED"
                  ? "bg-[#D1FAE5] font-semibold text-[#065F46]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Bundled
            </button>
          </div>

          {/* Toggle Trains */}
          <button
            onClick={() => setShowTrains(!showTrains)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showTrains
                ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                : "border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            {showTrains ? (
              <Eye className="h-3.5 w-3.5 text-[#DC2626]" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-[#78716C]" />
            )}
            <span>{showTrains ? "Hide Trains" : "Show Trains"}</span>
          </button>
        </div>
      </div>

      {/* Main Diagram Area */}
      <div className="relative overflow-x-auto rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] shadow-inner">
        <div className="relative min-w-[960px] select-none" style={{ height: TOTAL_HEIGHT }}>
          {/* Section labels column on the left */}
          <div className="absolute bottom-0 left-0 top-0 z-20 w-44 border-r border-[#D1FAE5] bg-[#F3FAF6]">
            <div
              className="flex items-center justify-between border-b border-[#D1FAE5] px-3 text-[11px] font-semibold uppercase tracking-wider text-[#065F46]"
              style={{ height: HEADER_HEIGHT }}
            >
              <span>Track Section</span>
              <span className="font-mono text-[10px] text-[#57534E]">Km</span>
            </div>

            {sections.map((sec) => (
              <div
                key={sec.id}
                className="flex flex-col justify-center border-b border-[#E7E5E4] px-3 text-xs transition hover:bg-[#ECFDF5]"
                style={{ height: ROW_HEIGHT }}
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="font-bold text-[#1C1917]">{sec.id}</span>
                  <span className="text-[10px] text-[#57534E]">{sec.km_start}k</span>
                </div>
                <span className="truncate text-[10px] text-[#57534E]" title={sec.name}>
                  {sec.name}
                </span>
              </div>
            ))}
          </div>

          {/* Time & Grid Area */}
          <div className="absolute bottom-0 left-44 right-0 top-0">
            {/* Horizontal Timeline Header */}
            <div
              className="relative border-b border-[#E7E5E4] bg-[#FAF7F2] font-mono text-[11px] text-[#57534E]"
              style={{ height: HEADER_HEIGHT }}
            >
              {timeTicks.map((tick) => {
                const leftPct = (tick.min / 1440) * 100;
                return (
                  <div
                    key={tick.min}
                    className="absolute bottom-0 top-0 flex flex-col items-start justify-center border-l border-[#E7E5E4] pl-1.5"
                    style={{ left: `${leftPct}%` }}
                  >
                    <span className="text-[10px] font-semibold text-[#44403C]">{tick.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Grid rows for each section */}
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="absolute left-0 right-0 border-b border-[#E7E5E4]/80"
                style={{
                  top: HEADER_HEIGHT + idx * ROW_HEIGHT,
                  height: ROW_HEIGHT,
                }}
              >
                {timeTicks.map((tick) => (
                  <div
                    key={tick.min}
                    className="absolute bottom-0 top-0 border-l border-[#E7E5E4]/60"
                    style={{ left: `${(tick.min / 1440) * 100}%` }}
                  />
                ))}

                {/* Night Window subtle highlight (00:30 to 04:30) */}
                <div
                  className="pointer-events-none absolute bottom-0 top-0 border-x border-[#10B981]/20 bg-[#10B981]/[0.06]"
                  style={{
                    left: `${(30 / 1440) * 100}%`,
                    width: `${((270 - 30) / 1440) * 100}%`,
                  }}
                  title="Night Possession Window (00:30 - 04:30)"
                />

                {/* Midday Lull subtle highlight (11:30 to 13:30) */}
                <div
                  className="pointer-events-none absolute bottom-0 top-0 border-x border-[#F97316]/15 bg-[#F97316]/[0.05]"
                  style={{
                    left: `${(690 / 1440) * 100}%`,
                    width: `${((810 - 690) / 1440) * 100}%`,
                  }}
                  title="Midday Traffic Window (11:30 - 13:30)"
                />
              </div>
            ))}

            {/* SVG Overlay for Train Timetable Paths */}
            {showTrains && (
              <svg
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                style={{ top: HEADER_HEIGHT, height: sections.length * ROW_HEIGHT }}
                preserveAspectRatio="none"
                viewBox={`0 0 1440 ${sections.length * ROW_HEIGHT}`}
              >
                {dayTrainPaths.map((tp) => {
                  if (tp.points.length < 2) return null;
                  const isHovered = hoveredTrain === tp.train_no;

                  const d = tp.points.reduce((acc, pt, i) => {
                    const y = pt.yIdx * ROW_HEIGHT + ROW_HEIGHT / 2;
                    return i === 0 ? `M ${pt.xMin} ${y}` : `${acc} L ${pt.xMin} ${y}`;
                  }, "");

                  const strokeColor =
                    tp.priority === 1
                      ? isHovered
                        ? "#B91C1C"
                        : "#DC2626"
                      : tp.priority === 2
                      ? isHovered
                        ? "#1E293B"
                        : "#475569"
                      : isHovered
                      ? "#B45309"
                      : "#D97706";

                  const strokeWidth = isHovered ? 3.0 : tp.priority === 1 ? 2.0 : 1.5;
                  const strokeDash = tp.priority >= 4 ? "4 4" : undefined;

                  return (
                    <g
                      key={tp.train_no}
                      className="pointer-events-auto cursor-pointer"
                      onMouseEnter={() => setHoveredTrain(tp.train_no)}
                      onMouseLeave={() => setHoveredTrain(null)}
                    >
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={strokeDash}
                        opacity={hoveredTrain && !isHovered ? 0.25 : 0.85}
                        className="transition-all duration-150"
                      />
                      {tp.points.length > 0 && (
                        <text
                          x={tp.points[0].xMin + 3}
                          y={tp.points[0].yIdx * ROW_HEIGHT + ROW_HEIGHT / 2 - 5}
                          fill={strokeColor}
                          fontSize={9}
                          fontFamily="monospace"
                          fontWeight="bold"
                          opacity={isHovered ? 1 : 0.85}
                        >
                          {tp.train_no.split("-")[0]}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Scheduled Maintenance Blocks */}
            <div
              className="pointer-events-auto absolute inset-0 z-20"
              style={{ top: HEADER_HEIGHT, height: sections.length * ROW_HEIGHT }}
            >
              {dayBlocks.map((blk) => {
                const yIdx = sectionIndexMap.get(blk.section_id);
                if (yIdx === undefined) return null;

                const startInDay = Math.max(0, blk.start_min - dayStartMin);
                const endInDay = Math.min(1440, blk.end_min - dayStartMin);
                const durationInDay = endInDay - startInDay;

                if (durationInDay <= 0) return null;

                const leftPct = (startInDay / 1440) * 100;
                const widthPct = (durationInDay / 1440) * 100;
                const topPx = yIdx * ROW_HEIGHT + 8;
                const heightPx = ROW_HEIGHT - 16;

                const styles = getBlockStyles(blk);
                const isSelected = selectedBlock?.id === blk.id;

                return (
                  <div
                    key={blk.id}
                    onClick={() => setSelectedBlock(blk)}
                    style={{
                      left: `${leftPct}%`,
                      width: `${Math.max(widthPct, 1.5)}%`,
                      top: topPx,
                      height: heightPx,
                    }}
                    className={`absolute flex cursor-pointer items-center justify-between rounded-md border px-2 text-xs shadow-sm transition-all duration-150 hover:z-30 hover:scale-[1.02] ${
                      styles.bg
                    } ${styles.border} ${
                      isSelected ? "z-30 ring-2 ring-[#1C1917] ring-offset-2 ring-offset-[#FFFBF5]" : ""
                    }`}
                    title={`Click to inspect block ${blk.id} (${blk.duration_min}m possession on ${blk.section_id})`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <span className={`truncate font-mono text-[11px] ${styles.text}`}>
                        {blk.id}
                      </span>
                      {blk.is_cross_departmental && (
                        <Sparkles className="h-3 w-3 shrink-0 text-[#FEF3C7]" />
                      )}
                    </div>

                    <div className={`hidden items-center space-x-1 font-mono text-[10px] sm:flex ${styles.durationText}`}>
                      <span>{blk.duration_min}m</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Block Details Inspector Card */}
      {selectedBlock && (
        <div className="animate-in fade-in space-y-4 rounded-xl border border-[#A7F3D0] bg-white p-5 shadow-md duration-150">
          <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-base font-bold text-[#047857]">
                {selectedBlock.id}
              </span>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                {selectedBlock.section_name} ({selectedBlock.section_id})
              </h3>
              {selectedBlock.is_cross_departmental && (
                <span className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">
                  Cross-Departmental Block
                </span>
              )}
            </div>

            <button
              onClick={() => setSelectedBlock(null)}
              className="rounded-lg p-1 text-[#57534E] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
              aria-label="Close block inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3">
              <span className="block text-[10px] text-[#57534E]">Time Window</span>
              <span className="font-bold text-[#1C1917]">
                {formatMinToTime(selectedBlock.start_min)} → {formatMinToTime(selectedBlock.end_min)}
              </span>
              <span className="block text-[10px] text-[#78716C]">
                {selectedBlock.start_min}m - {selectedBlock.end_min}m
              </span>
            </div>

            <div className="rounded-lg border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
              <span className="block text-[10px] text-[#57534E]">Possession Duration</span>
              <span className="text-sm font-bold text-[#047857]">
                {selectedBlock.duration_min} minutes
              </span>
            </div>

            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3">
              <span className="block text-[10px] text-[#57534E]">Possession Types</span>
              <div className="mt-1 flex flex-wrap gap-1.5 font-sans">
                {selectedBlock.requires_track_block && (
                  <span className="rounded border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 text-[10px] font-semibold text-[#C2410C]">
                    Track Block
                  </span>
                )}
                {selectedBlock.requires_power_off && (
                  <span className="rounded border border-[#FDBA74] bg-[#FFEDD5] px-1.5 py-0.5 text-[10px] font-semibold text-[#9A3412]">
                    OHE Power-Off
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3">
              <span className="block text-[10px] text-[#57534E]">Departments</span>
              <div className="mt-1 flex flex-wrap gap-1 font-sans">
                {selectedBlock.departments.map((d) => (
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

          {/* Assigned Tasks in Block */}
          <div className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#44403C]">
              <Layers className="h-3.5 w-3.5 text-[#059669]" />
              <span>Assigned Maintenance Tasks ({selectedBlock.tasks.length})</span>
            </h4>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              {selectedBlock.tasks.map((task: PlannedTaskResponse) => (
                <div
                  key={task.task_id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#E7E5E4] bg-[#FAF7F2] p-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#047857]">
                        {task.task_id}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${getDepartmentBadgeClasses(task.department)}`}
                      >
                        {getDepartmentShortLabel(task.department)}
                      </span>
                      {task.is_delayed && (
                        <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                          +{task.delay_minutes}m Delayed
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#1C1917]">{task.title}</p>
                    <p className="font-mono text-[11px] text-[#57534E]">
                      Work: {formatMinToTime(task.start_min)} → {formatMinToTime(task.finish_min)} ({task.duration_min}m)
                    </p>
                  </div>

                  <div className="text-right font-mono">
                    <span className="block text-[10px] text-[#57534E]">Priority</span>
                    <span className="text-xs font-bold text-[#1C1917]">
                      {task.priority_score.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
