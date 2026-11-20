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

type DepartmentFilter = "ALL" | "ENGINEERING" | "TRD" | "SNT" | "BUNDLED";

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
    // Standard Northern Corridor 8 sections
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
      // Overlaps with selected day
      const inDay = blk.end_min > dayStartMin && blk.start_min < dayEndMin;
      if (!inDay) return false;

      // Department filter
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
      // Check if slot falls in current day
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
      // Sort slots by section or start time
      slots.sort((a, b) => a.start_min - b.start_min);
      const points = slots
        .filter((s) => sectionIndexMap.has(s.section_id))
        .map((s) => {
          const yIdx = sectionIndexMap.get(s.section_id) ?? 0;
          // Midpoint of train transit in day minutes (0 to 1440)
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

  // 2-hour tick marks: [0, 120, 240, 360, 480, 600, 720, 840, 960, 1080, 1200, 1320, 1440]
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

  // Helper formatting minute offset to HH:MM
  const formatMinToTime = (minOffset: number) => {
    const min = ((minOffset % 1440) + 1440) % 1440;
    const h = Math.floor(min / 60);
    const m = Math.floor(min % 60);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
  };

  // Color generator for block rectangles
  const getBlockStyles = (block: PlannedBlockResponse) => {
    if (block.is_cross_departmental || block.departments.length > 1) {
      return {
        bg: "bg-gradient-to-r from-indigo-600 to-purple-600",
        border: "border-indigo-400/50",
        text: "text-white",
        badge: "bg-purple-950/80 text-purple-200 border-purple-400/40",
      };
    }
    const dept = block.departments[0] || "";
    switch (dept.toUpperCase()) {
      case "ENGINEERING":
      case "ENG":
        return {
          bg: "bg-amber-500",
          border: "border-amber-400",
          text: "text-slate-950 font-bold",
          badge: "bg-amber-950/80 text-amber-300 border-amber-500/40",
        };
      case "TRD":
        return {
          bg: "bg-sky-500",
          border: "border-sky-400",
          text: "text-slate-950 font-bold",
          badge: "bg-sky-950/80 text-sky-300 border-sky-500/40",
        };
      case "SNT":
      case "S&T":
        return {
          bg: "bg-emerald-500",
          border: "border-emerald-400",
          text: "text-slate-950 font-bold",
          badge: "bg-emerald-950/80 text-emerald-300 border-emerald-500/40",
        };
      default:
        return {
          bg: "bg-indigo-600",
          border: "border-indigo-400",
          text: "text-white font-bold",
          badge: "bg-indigo-950/80 text-indigo-300 border-indigo-500/40",
        };
    }
  };

  // Row height in pixels for each section
  const ROW_HEIGHT = 56;
  const HEADER_HEIGHT = 42;
  const TOTAL_HEIGHT = sections.length * ROW_HEIGHT + HEADER_HEIGHT;

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
      {/* Header & Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Train className="h-5 w-5 text-emerald-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Corridor Time-Space Gantt Diagram (Section 7)
            </h2>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-400 border border-emerald-500/30">
              7-Day Horizon
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Interactive train timetable strings overlaid with CP-SAT maintenance possessions across corridor track sections.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-300 font-mono">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-amber-500" />
            <span>Engineering</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-sky-500" />
            <span>TRD</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-emerald-500" />
            <span>S&T</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-gradient-to-r from-indigo-500 to-purple-500" />
            <span>Bundled</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-400">
            <span className="h-0.5 w-4 bg-rose-500 inline-block" />
            <span>Train Path</span>
          </div>
        </div>
      </div>

      {/* Toolbar: Day Selector, Filter, and Train Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Day Switcher */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-slate-400 font-medium mr-1 flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-500" /> Day:
          </span>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDay(d)}
              className={`rounded-lg px-2.5 py-1 text-xs font-mono font-semibold transition ${
                selectedDay === d
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Day {d}
            </button>
          ))}
        </div>

        {/* Action Buttons: Department filter & Train visibility */}
        <div className="flex items-center gap-2">
          {/* Department filter */}
          <div className="flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800 text-[11px]">
            <button
              onClick={() => setDepartmentFilter("ALL")}
              className={`px-2 py-0.5 rounded-md transition ${
                departmentFilter === "ALL" ? "bg-slate-800 text-white font-semibold" : "text-slate-400 hover:text-white"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setDepartmentFilter("ENGINEERING")}
              className={`px-2 py-0.5 rounded-md transition ${
                departmentFilter === "ENGINEERING" ? "bg-amber-500/20 text-amber-300 font-semibold" : "text-slate-400 hover:text-white"
              }`}
            >
              ENG
            </button>
            <button
              onClick={() => setDepartmentFilter("TRD")}
              className={`px-2 py-0.5 rounded-md transition ${
                departmentFilter === "TRD" ? "bg-sky-500/20 text-sky-300 font-semibold" : "text-slate-400 hover:text-white"
              }`}
            >
              TRD
            </button>
            <button
              onClick={() => setDepartmentFilter("SNT")}
              className={`px-2 py-0.5 rounded-md transition ${
                departmentFilter === "SNT" ? "bg-emerald-500/20 text-emerald-300 font-semibold" : "text-slate-400 hover:text-white"
              }`}
            >
              S&T
            </button>
            <button
              onClick={() => setDepartmentFilter("BUNDLED")}
              className={`px-2 py-0.5 rounded-md transition ${
                departmentFilter === "BUNDLED" ? "bg-purple-600/30 text-purple-300 font-semibold" : "text-slate-400 hover:text-white"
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
                ? "border-rose-500/30 bg-rose-950/20 text-rose-300 hover:bg-rose-950/30"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            {showTrains ? <Eye className="h-3.5 w-3.5 text-rose-400" /> : <EyeOff className="h-3.5 w-3.5 text-slate-500" />}
            <span>{showTrains ? "Hide Trains" : "Show Trains"}</span>
          </button>
        </div>
      </div>

      {/* Main Diagram Area */}
      <div className="relative overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/90 shadow-inner">
        <div className="min-w-[960px] relative select-none" style={{ height: TOTAL_HEIGHT }}>
          {/* Section labels column on the left */}
          <div className="absolute top-0 left-0 bottom-0 w-44 border-r border-slate-800 bg-slate-950 z-20">
            {/* Header placeholder */}
            <div
              className="border-b border-slate-800 px-3 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider"
              style={{ height: HEADER_HEIGHT }}
            >
              <span>Track Section</span>
              <span className="text-[10px] text-slate-500 font-mono">Km</span>
            </div>

            {/* Section rows labels */}
            {sections.map((sec) => (
              <div
                key={sec.id}
                className="px-3 border-b border-slate-800/60 flex flex-col justify-center text-xs transition hover:bg-slate-900/50"
                style={{ height: ROW_HEIGHT }}
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="font-bold text-slate-200">{sec.id}</span>
                  <span className="text-[10px] text-slate-500">{sec.km_start}k</span>
                </div>
                <span className="text-[10px] text-slate-400 truncate" title={sec.name}>
                  {sec.name}
                </span>
              </div>
            ))}
          </div>

          {/* Time & Grid Area (offset by 44rem = 176px for left section label) */}
          <div className="absolute top-0 left-44 right-0 bottom-0">
            {/* Horizontal Timeline Header */}
            <div
              className="border-b border-slate-800 relative bg-slate-950/80 text-[11px] font-mono text-slate-400"
              style={{ height: HEADER_HEIGHT }}
            >
              {timeTicks.map((tick) => {
                const leftPct = (tick.min / 1440) * 100;
                return (
                  <div
                    key={tick.min}
                    className="absolute top-0 bottom-0 flex flex-col justify-center items-start border-l border-slate-800/80 pl-1.5"
                    style={{ left: `${leftPct}%` }}
                  >
                    <span className="text-[10px] font-semibold text-slate-300">{tick.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Grid rows for each section */}
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="absolute left-0 right-0 border-b border-slate-800/40"
                style={{
                  top: HEADER_HEIGHT + idx * ROW_HEIGHT,
                  height: ROW_HEIGHT,
                }}
              >
                {/* 2-hour vertical grid lines */}
                {timeTicks.map((tick) => (
                  <div
                    key={tick.min}
                    className="absolute top-0 bottom-0 border-l border-slate-900/80"
                    style={{ left: `${(tick.min / 1440) * 100}%` }}
                  />
                ))}

                {/* Night Window subtle highlight (00:30 to 04:30 = 30 to 270 min) */}
                <div
                  className="absolute top-0 bottom-0 bg-indigo-500/[0.03] border-x border-indigo-500/10 pointer-events-none"
                  style={{
                    left: `${(30 / 1440) * 100}%`,
                    width: `${((270 - 30) / 1440) * 100}%`,
                  }}
                  title="Night Possession Window (00:30 - 04:30)"
                />

                {/* Midday Lull subtle highlight (11:30 to 13:30 = 690 to 810 min) */}
                <div
                  className="absolute top-0 bottom-0 bg-sky-500/[0.03] border-x border-sky-500/10 pointer-events-none"
                  style={{
                    left: `${(690 / 1440) * 100}%`,
                    width: `${((810 - 690) / 1440) * 100}%`,
                  }}
                  title="Midday Traffic Window (11:30 - 13:30)"
                />
              </div>
            ))}

            {/* SVG Overlay for Train Timetable Paths (Diagonal lines) */}
            {showTrains && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
                style={{ top: HEADER_HEIGHT, height: sections.length * ROW_HEIGHT }}
                preserveAspectRatio="none"
                viewBox={`0 0 1440 ${sections.length * ROW_HEIGHT}`}
              >
                {dayTrainPaths.map((tp) => {
                  if (tp.points.length < 2) return null;
                  const isHovered = hoveredTrain === tp.train_no;

                  // Build SVG path data
                  const d = tp.points.reduce((acc, pt, i) => {
                    const y = pt.yIdx * ROW_HEIGHT + ROW_HEIGHT / 2;
                    return i === 0 ? `M ${pt.xMin} ${y}` : `${acc} L ${pt.xMin} ${y}`;
                  }, "");

                  // Line style by priority
                  const strokeColor =
                    tp.priority === 1
                      ? isHovered ? "#fda4af" : "#f43f5e"
                      : tp.priority === 2
                      ? isHovered ? "#cbd5e1" : "#94a3b8"
                      : isHovered ? "#fde047" : "#eab308";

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
                      {/* Train label at start of path */}
                      {tp.points.length > 0 && (
                        <text
                          x={tp.points[0].xMin + 3}
                          y={tp.points[0].yIdx * ROW_HEIGHT + ROW_HEIGHT / 2 - 5}
                          fill={strokeColor}
                          fontSize={9}
                          fontFamily="monospace"
                          fontWeight="bold"
                          opacity={isHovered ? 1 : 0.75}
                        >
                          {tp.train_no.split("-")[0]}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Scheduled Maintenance Blocks (Horizontal Bars) */}
            <div
              className="absolute inset-0 z-20 pointer-events-auto"
              style={{ top: HEADER_HEIGHT, height: sections.length * ROW_HEIGHT }}
            >
              {dayBlocks.map((blk) => {
                const yIdx = sectionIndexMap.get(blk.section_id);
                if (yIdx === undefined) return null;

                // Relative start and end within the day (0 to 1440 min)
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
                    className={`absolute rounded-md cursor-pointer transition-all duration-150 border px-2 flex items-center justify-between text-xs shadow-md hover:scale-[1.02] hover:z-30 ${
                      styles.bg
                    } ${styles.border} ${isSelected ? "ring-2 ring-white ring-offset-2 ring-offset-slate-950 z-30" : ""}`}
                    title={`Click to inspect block ${blk.id} (${blk.duration_min}m possession on ${blk.section_id})`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <span className={`font-mono font-bold text-[11px] truncate ${styles.text}`}>
                        {blk.id}
                      </span>
                      {blk.is_cross_departmental && (
                        <Sparkles className="h-3 w-3 text-yellow-300 shrink-0" />
                      )}
                    </div>

                    <div className="hidden sm:flex items-center space-x-1 text-[10px] font-mono opacity-90">
                      <span>{blk.duration_min}m</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Block Details Inspector Popover / Card */}
      {selectedBlock && (
        <div className="rounded-xl border border-emerald-500/40 bg-slate-950 p-5 space-y-4 shadow-2xl animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-3">
              <span className="font-mono text-base font-bold text-emerald-400">
                {selectedBlock.id}
              </span>
              <h3 className="text-sm font-semibold text-white">
                {selectedBlock.section_name} ({selectedBlock.section_id})
              </h3>
              {selectedBlock.is_cross_departmental && (
                <span className="rounded-full bg-purple-500/15 border border-purple-500/30 px-2.5 py-0.5 text-[11px] font-bold text-purple-300">
                  Cross-Departmental Block
                </span>
              )}
            </div>

            <button
              onClick={() => setSelectedBlock(null)}
              className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800 transition"
              aria-label="Close block inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800/80">
              <span className="text-slate-400 text-[10px] block">Time Window</span>
              <span className="text-white font-bold">
                {formatMinToTime(selectedBlock.start_min)} → {formatMinToTime(selectedBlock.end_min)}
              </span>
              <span className="text-[10px] text-slate-500 block">
                {selectedBlock.start_min}m - {selectedBlock.end_min}m
              </span>
            </div>

            <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800/80">
              <span className="text-slate-400 text-[10px] block">Possession Duration</span>
              <span className="text-emerald-400 font-bold text-sm">
                {selectedBlock.duration_min} minutes
              </span>
            </div>

            <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800/80">
              <span className="text-slate-400 text-[10px] block">Possession Types</span>
              <div className="flex gap-1.5 mt-0.5 font-sans">
                {selectedBlock.requires_track_block && (
                  <span className="rounded bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.2 text-[10px] text-amber-400">
                    Track Block
                  </span>
                )}
                {selectedBlock.requires_power_off && (
                  <span className="rounded bg-sky-500/10 border border-sky-500/20 px-1.5 py-0.2 text-[10px] text-sky-400">
                    OHE Power-Off
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800/80">
              <span className="text-slate-400 text-[10px] block">Departments</span>
              <div className="flex gap-1 mt-0.5 font-sans">
                {selectedBlock.departments.map((d) => (
                  <span
                    key={d}
                    className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.2 text-[10px] text-slate-200"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Assigned Tasks in Block */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-emerald-400" />
              <span>Assigned Maintenance Tasks ({selectedBlock.tasks.length})</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {selectedBlock.tasks.map((task: PlannedTaskResponse) => (
                <div
                  key={task.task_id}
                  className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono font-bold text-emerald-400 text-[11px]">
                        {task.task_id}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.2 text-[10px] font-mono text-slate-300">
                        {task.department}
                      </span>
                      {task.is_delayed && (
                        <span className="rounded bg-red-500/15 border border-red-500/30 px-1.5 py-0.2 text-[10px] text-red-400">
                          +{task.delay_minutes}m Delayed
                        </span>
                      )}
                    </div>
                    <p className="text-slate-200 text-xs font-medium">{task.title}</p>
                    <p className="text-slate-500 text-[11px] font-mono">
                      Work: {formatMinToTime(task.start_min)} → {formatMinToTime(task.finish_min)} ({task.duration_min}m)
                    </p>
                  </div>

                  <div className="text-right font-mono">
                    <span className="text-[10px] text-slate-500 block">Priority</span>
                    <span className="text-xs font-bold text-slate-300">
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
