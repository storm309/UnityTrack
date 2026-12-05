"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CorridorLiveStateResponse,
  getCorridorLiveState,
  getPlan,
  getTrains,
  LiveActiveBlock,
  LiveActiveTrain,
  PlanResponse,
  TrainSlotResponse,
} from "@/lib/api-client";
import { CorridorKpiStack } from "@/components/CorridorKpiStack";
import { LiveCompatibilityTable } from "@/components/LiveCompatibilityTable";
import { PlanExplanationDrawer } from "@/components/PlanExplanationDrawer";
import {
  Activity,
  FastForward,
  Layers,
  Map as MapIcon,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Zap,
} from "lucide-react";

interface LiveCorridorMapProps {
  corridorId?: string;
  planId?: string;
  compact?: boolean;
}

type SpeedMultiplier = 1 | 10 | 30 | 60;
type ViewMode = "map" | "marey";

const STATION_CODES: Record<string, string> = {
  "SEC-01": "NDLS",
  "SEC-02": "GZB",
  "SEC-03": "ALJN",
  "SEC-04": "TDL",
  "SEC-05": "FZD",
  "SEC-06": "SKB",
  "SEC-07": "ETW",
  "SEC-08": "PHD",
};

const SVG_W = 1040;
const SVG_H = 340;
const PAD_L = 56;
const PAD_R = 56;
const TRACK_W = SVG_W - PAD_L - PAD_R;
const UP_Y = 126;
const DOWN_Y = 204;

// Day 2 · 03:45 Night Lull (maintenance possessions active + overnight freight running on SEC-01)
const DEFAULT_INITIAL_MINUTE = 1665;

function formatClock(totalMin: number): { day: number; hhmm: string; dayMinute: number } {
  const safeMin = Math.max(0, Math.floor(totalMin));
  const day = Math.floor(safeMin / 1440) + 1;
  const dayMinute = safeMin % 1440;
  const hh = Math.floor(dayMinute / 60);
  const mm = dayMinute % 60;
  return {
    day,
    dayMinute,
    hhmm: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
  };
}

function getBlockCompactLabel(block: LiveActiveBlock): string {
  const shortDepts = block.departments.map((d) => {
    const up = d.toUpperCase();
    if (up === "ENGINEERING" || up === "ENG") return "ENG";
    if (up === "TRACTION" || up === "TRD") return "TRD";
    if (up === "SNT" || up === "S&T") return "S&T";
    return up;
  });
  const deptStr = shortDepts.length > 0 ? shortDepts.join(" + ") : block.department_tag;
  const safetyTag = block.requires_power_off
    ? " · 25kV OHE OFF"
    : block.requires_snt_disconnection
    ? " · S&T T/351"
    : "";
  return `${block.id} · ${deptStr}${safetyTag}`;
}

function formatTrainBadge(train: LiveActiveTrain): string {
  const buffer =
    train.headway_clearance_min !== null ? `+${train.headway_clearance_min}m buffer` : "Clear";
  return `${train.train_name} · ${buffer}`;
}

const MemoKpiStack = memo(CorridorKpiStack);
const MemoManifestTable = memo(LiveCompatibilityTable);

export function LiveCorridorMap({
  corridorId = "CORR-01",
  planId,
  compact = false,
}: LiveCorridorMapProps) {
  const [syncedMinute, setSyncedMinute] = useState<number>(DEFAULT_INITIAL_MINUTE);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<SpeedMultiplier>(10);
  const [viewMode, setViewMode] = useState<ViewMode>("map");

  const [hoveredTrain, setHoveredTrain] = useState<LiveActiveTrain | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<LiveActiveBlock | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  // Isolated refs for 60fps SVG animation without re-rendering KPI stack or Manifest Table
  const simMinuteRef = useRef<number>(DEFAULT_INITIAL_MINUTE);
  const lastSyncWallRef = useRef<number>(0);
  const clockLabelRef = useRef<HTMLSpanElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const mareyCursorRef = useRef<SVGLineElement | null>(null);
  const trainGroupRefs = useRef<Record<string, SVGGElement | null>>({});

  const { data: liveState, isLoading } = useQuery<CorridorLiveStateResponse>({
    queryKey: ["corridor-live-state", corridorId, syncedMinute, planId ?? "latest"],
    queryFn: () => getCorridorLiveState(corridorId, { minute: syncedMinute, planId }),
    enabled: Boolean(corridorId),
    placeholderData: (prev) => prev,
  });

  const resolvedPlanId = planId || liveState?.plan_id || null;
  const activeDay = Math.floor(syncedMinute / 1440) + 1;
  const horizonDays = Math.max(7, Math.ceil((liveState?.horizon_minutes ?? 10080) / 1440));
  const totalKm =
    liveState?.total_length_km && liveState.total_length_km > 0 ? liveState.total_length_km : 440.0;

  const { data: allTrains } = useQuery<TrainSlotResponse[]>({
    queryKey: ["trains", corridorId],
    queryFn: () => getTrains({ corridorId }),
    enabled: viewMode === "marey",
  });

  const { data: activePlan } = useQuery<PlanResponse>({
    queryKey: ["plan", resolvedPlanId],
    queryFn: () => getPlan(resolvedPlanId as string),
    enabled: viewMode === "marey" && Boolean(resolvedPlanId),
  });

  const sectionLookup = useMemo(() => {
    const map = new Map<string, { km_start: number; km_end: number; name: string }>();
    liveState?.sections.forEach((s) => map.set(s.id, s));
    return map;
  }, [liveState?.sections]);

  const kmToX = useCallback(
    (km: number) => PAD_L + (Math.max(0, Math.min(totalKm, km)) / totalKm) * TRACK_W,
    [totalKm]
  );

  const jumpToMinute = useCallback(
    (targetMin: number) => {
      const maxMin = horizonDays * 1440 - 1;
      const clamped = Math.max(0, Math.min(maxMin, Math.floor(targetMin)));
      simMinuteRef.current = clamped;
      setSyncedMinute(clamped);
      if (clockLabelRef.current) {
        const { day, hhmm } = formatClock(clamped);
        clockLabelRef.current.textContent = `Day ${day} · ${hhmm}`;
      }
      if (scrubberRef.current) {
        scrubberRef.current.value = String(clamped % 1440);
      }
    },
    [horizonDays]
  );

  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let prevTime = performance.now();

    const step = (now: number) => {
      const dtSec = Math.min(0.1, (now - prevTime) / 1000);
      prevTime = now;

      const maxHorizon = (liveState?.horizon_minutes ?? 10080) - 1;
      let nextSim = simMinuteRef.current + dtSec * speed;
      if (nextSim > maxHorizon) nextSim = 0;
      simMinuteRef.current = nextSim;

      const { day, dayMinute, hhmm } = formatClock(nextSim);

      if (clockLabelRef.current) {
        clockLabelRef.current.textContent = `Day ${day} · ${hhmm}`;
      }
      if (scrubberRef.current) {
        scrubberRef.current.value = String(dayMinute);
      }
      if (mareyCursorRef.current) {
        const cursorX = 68 + (dayMinute / 1440) * 892;
        mareyCursorRef.current.setAttribute("x1", String(cursorX));
        mareyCursorRef.current.setAttribute("x2", String(cursorX));
      }

      if (liveState?.active_trains) {
        for (const train of liveState.active_trains) {
          const el = trainGroupRefs.current[train.slot_id];
          const sec = sectionLookup.get(train.section_id);
          if (!el || !sec) continue;
          const dur = Math.max(1, train.slot_end_min - train.slot_start_min);
          const frac = Math.max(0, Math.min(1, (nextSim - train.slot_start_min) / dur));
          const liveKm =
            train.direction === "UP"
              ? sec.km_start + frac * (sec.km_end - sec.km_start)
              : sec.km_end - frac * (sec.km_end - sec.km_start);
          const x = kmToX(liveKm);
          const y = train.direction === "UP" ? UP_Y : DOWN_Y;
          el.setAttribute("transform", `translate(${x.toFixed(1)}, ${y})`);
        }
      }

      const intMin = Math.floor(nextSim);
      if (intMin !== syncedMinute && now - lastSyncWallRef.current >= 250) {
        lastSyncWallRef.current = now;
        setSyncedMinute(intMin);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, liveState, syncedMinute, sectionLookup, kmToX]);

  // Station nodes with uniform spacing/padding tiers so closely spaced junctions never collide
  const stationNodes = useMemo(() => {
    const secs = liveState?.sections ?? [];
    if (secs.length === 0) return [];
    const nodes = secs.map((s, idx) => ({
      code: STATION_CODES[s.id] || `S${idx + 1}`,
      km: s.km_start,
      sectionId: s.id,
      tier: idx % 2,
    }));
    const last = secs[secs.length - 1];
    nodes.push({
      code: "CNB",
      km: last.km_end,
      sectionId: "CNB",
      tier: secs.length % 2,
    });
    return nodes;
  }, [liveState?.sections]);

  // Marey Chart paths for activeDay
  const mareyPaths = useMemo(() => {
    if (viewMode !== "marey" || !allTrains || !liveState?.sections) return [];
    const dStart = (activeDay - 1) * 1440;
    const dEnd = activeDay * 1440;
    const grouped = new Map<string, TrainSlotResponse[]>();
    for (const slot of allTrains) {
      if (slot.end_min > dStart && slot.start_min < dEnd) {
        const list = grouped.get(slot.train_no) || [];
        list.push(slot);
        grouped.set(slot.train_no, list);
      }
    }
    const result: {
      trainNo: string;
      priority: number;
      direction: string;
      points: string;
    }[] = [];
    grouped.forEach((slots, trainNo) => {
      slots.sort((a, b) => a.start_min - b.start_min);
      const pts: string[] = [];
      slots.forEach((s, idx) => {
        const sec = sectionLookup.get(s.section_id);
        if (!sec) return;
        const x1 = 68 + (Math.max(0, Math.min(1440, s.start_min - dStart)) / 1440) * 892;
        const x2 = 68 + (Math.max(0, Math.min(1440, s.end_min - dStart)) / 1440) * 892;
        const startKm = s.direction === "DOWN" ? sec.km_end : sec.km_start;
        const endKm = s.direction === "DOWN" ? sec.km_start : sec.km_end;
        const y1 = 26 + (startKm / totalKm) * 246;
        const y2 = 26 + (endKm / totalKm) * 246;
        if (idx === 0) pts.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)}`);
        else pts.push(`L ${x1.toFixed(1)} ${y1.toFixed(1)}`);
        pts.push(`L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      });
      if (pts.length > 0) {
        result.push({
          trainNo,
          priority: slots[0].priority,
          direction: slots[0].direction,
          points: pts.join(" "),
        });
      }
    });
    return result;
  }, [viewMode, allTrains, liveState?.sections, activeDay, sectionLookup, totalKm]);

  const mareyBlocks = useMemo(() => {
    if (viewMode !== "marey" || !activePlan) return [];
    const dStart = (activeDay - 1) * 1440;
    const dEnd = activeDay * 1440;
    return activePlan.planned_blocks.filter((b) => b.end_min > dStart && b.start_min < dEnd);
  }, [viewMode, activePlan, activeDay]);

  const { day: currentDay, dayMinute: currentDayMinute, hhmm: currentHhmm } =
    formatClock(syncedMinute);
  const pulse = liveState?.network_pulse;

  return (
    <section className="space-y-4">
      {/* Top Simulation Control Toolbar */}
      <div className="warm-panel flex flex-col justify-between gap-3 rounded-2xl p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
            <h2 className="text-sm font-bold text-[#1C1917]">
              Live Train Running Map &amp; Compatibility Tracker
            </h2>
          </div>
          <span className="rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#047857]">
            {corridorId}: NDLS → CNB · {totalKm} km
          </span>
          {liveState?.plan_id ? (
            <span className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#C2410C]">
              Overlay: {liveState.plan_id}
            </span>
          ) : (
            <span className="rounded-full border border-[#E7E5E4] bg-[#FAF7F2] px-2.5 py-0.5 font-mono text-[11px] text-[#57534E]">
              Timetable Only (No Plan Generated)
            </span>
          )}
        </div>

        {/* View Toggle & Day Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition ${
                viewMode === "map"
                  ? "bg-white text-[#047857] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Live Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("marey")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition ${
                viewMode === "marey"
                  ? "bg-white text-[#C2410C] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Marey Space-Time Chart</span>
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] p-0.5 font-mono text-[11px]">
            {Array.from({ length: Math.min(7, horizonDays) }, (_, i) => i + 1).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => jumpToMinute((d - 1) * 1440 + currentDayMinute)}
                className={`rounded-lg px-2 py-1 font-semibold transition ${
                  currentDay === d
                    ? "bg-[#059669] text-white"
                    : "text-[#57534E] hover:bg-white hover:text-[#1C1917]"
                }`}
              >
                D{d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Grid: Map Canvas (left) + KPI Stack (right) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Map / Marey Canvas + Playback Controls */}
        <div className="warm-panel flex flex-col justify-between overflow-hidden rounded-2xl xl:col-span-8">
          {/* Playback & Speed Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] bg-[#FAF7F2] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition ${
                  isPlaying
                    ? "bg-[#EA580C] hover:bg-[#C2410C]"
                    : "bg-[#059669] hover:bg-[#047857]"
                }`}
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
                <span>{isPlaying ? "Pause" : "Play"}</span>
              </button>

              <span
                ref={clockLabelRef}
                className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#1C1917]"
              >
                Day {currentDay} · {currentHhmm}
              </span>

              <div className="flex items-center gap-0.5 rounded-lg border border-[#E7E5E4] bg-white p-0.5 font-mono text-[11px]">
                <FastForward className="mx-1 h-3 w-3 text-[#78716C]" />
                {([1, 10, 30, 60] as SpeedMultiplier[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSpeed(spd)}
                    className={`rounded px-1.5 py-0.5 font-semibold transition ${
                      speed === spd
                        ? "bg-[#FFF7ED] text-[#C2410C]"
                        : "text-[#57534E] hover:text-[#1C1917]"
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {liveState && (
              <div className="font-mono text-[11px] text-[#57534E]">
                <span className="font-semibold text-[#047857]">
                  {liveState.active_trains.length} trains
                </span>{" "}
                ·{" "}
                <span className="font-semibold text-[#C2410C]">
                  {liveState.active_blocks.length} active/upcoming blocks
                </span>
              </div>
            )}
          </div>

          {/* Scrubber Bar + One-Click Operational Presets Right Beside It */}
          <div className="flex flex-col gap-2.5 border-b border-[#E7E5E4] bg-white px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 items-center gap-2.5">
              <span className="font-mono text-[10px] font-semibold text-[#78716C]">00:00</span>
              <input
                ref={scrubberRef}
                type="range"
                min={0}
                max={1439}
                defaultValue={currentDayMinute}
                onChange={(e) => {
                  const dayMin = Number(e.target.value);
                  jumpToMinute((currentDay - 1) * 1440 + dayMin);
                }}
                aria-label="Simulation timeline scrubber"
                className="h-1.5 w-full cursor-pointer accent-[#059669]"
              />
              <span className="font-mono text-[10px] font-semibold text-[#78716C]">24:00</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => jumpToMinute((currentDay - 1) * 1440 + 30)}
                className="rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-1 font-semibold text-[#047857] hover:bg-[#D1FAE5]"
              >
                Night Lull (00:30)
              </button>
              <button
                type="button"
                onClick={() => jumpToMinute((currentDay - 1) * 1440 + 480)}
                className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1 font-semibold text-[#C2410C] hover:bg-[#FFEDD5]"
              >
                Peak Rush (08:00)
              </button>
              <button
                type="button"
                onClick={() => jumpToMinute((currentDay - 1) * 1440 + 690)}
                className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1 font-medium text-[#44403C] hover:bg-[#FAF7F2]"
              >
                Midday Lull (11:30)
              </button>
              <button
                type="button"
                disabled={liveState?.next_active_block_minute == null}
                onClick={() => {
                  if (liveState?.next_active_block_minute != null) {
                    jumpToMinute(liveState.next_active_block_minute);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1 font-medium text-[#1C1917] hover:border-[#FED7AA] hover:bg-[#FFF7ED] disabled:opacity-45"
              >
                <SkipForward className="h-3 w-3 text-[#EA580C]" />
                <span>Next Active Block</span>
              </button>
            </div>
          </div>

          {/* Map OR Marey Visualization Area */}
          <div className="relative bg-[#F3FAF6] p-3 sm:p-4">
            {isLoading && !liveState ? (
              <div className="flex h-[310px] items-center justify-center text-xs text-[#57534E]">
                Loading corridor telemetry &amp; timetable geometry...
              </div>
            ) : viewMode === "map" ? (
              <div className="relative">
                <svg
                  viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                  className="h-auto w-full select-none rounded-xl border border-[#D1FAE5] bg-[#F3FAF6]"
                  role="img"
                  aria-label="Dual-track NDLS to CNB corridor live running map"
                >
                  {/* Subtle Alternating Section Boundary Bands (SEC-01..SEC-08) */}
                  {liveState?.sections.map((sec, idx) => {
                    const x1 = kmToX(sec.km_start);
                    const x2 = kmToX(sec.km_end);
                    const w = Math.max(8, x2 - x1);
                    const midX = (x1 + x2) / 2;
                    const isEven = idx % 2 === 0;
                    const isSecSelected = selectedBlock?.section_id === sec.id;
                    const secLabel = w < 44 ? `S${idx + 1}` : sec.id;

                    return (
                      <g key={sec.id}>
                        <rect
                          x={x1}
                          y={14}
                          width={w}
                          height={240}
                          fill={
                            isSecSelected
                              ? "#ECFDF5"
                              : isEven
                              ? "#FFFFFF"
                              : "#EBF7F0"
                          }
                          opacity={isSecSelected ? 0.9 : 0.65}
                        />
                        <line
                          x1={x1}
                          y1={14}
                          x2={x1}
                          y2={254}
                          stroke="#C7E8D6"
                          strokeWidth="1"
                          strokeDasharray="3 4"
                        />
                        <rect
                          x={midX - (w < 44 ? 11 : 21)}
                          y={18}
                          width={w < 44 ? 22 : 42}
                          height={15}
                          rx={4}
                          fill={isSecSelected ? "#059669" : "#FFFFFF"}
                          stroke={isSecSelected ? "#047857" : "#D1FAE5"}
                          strokeWidth="1"
                        />
                        <text
                          x={midX}
                          y={28.5}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fontWeight="700"
                          fill={isSecSelected ? "#FFFFFF" : "#065F46"}
                        >
                          {secLabel}
                        </text>
                        <title>
                          {sec.id}: {sec.name} (KM {sec.km_start}–{sec.km_end})
                        </title>
                      </g>
                    );
                  })}

                  {/* Direction Labels */}
                  <text
                    x={12}
                    y={UP_Y + 4}
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#065F46"
                  >
                    UP →
                  </text>
                  <text
                    x={12}
                    y={DOWN_Y + 4}
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#44403C"
                  >
                    ← DN
                  </text>

                  {/* Neutral Dual Parallel Rail Tracks */}
                  <line
                    x1={PAD_L}
                    y1={UP_Y}
                    x2={SVG_W - PAD_R}
                    y2={UP_Y}
                    stroke="#065F46"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1={PAD_L}
                    y1={UP_Y}
                    x2={SVG_W - PAD_R}
                    y2={UP_Y}
                    stroke="#A7F3D0"
                    strokeWidth="1"
                    strokeDasharray="6 10"
                  />
                  <line
                    x1={PAD_L}
                    y1={DOWN_Y}
                    x2={SVG_W - PAD_R}
                    y2={DOWN_Y}
                    stroke="#44403C"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1={PAD_L}
                    y1={DOWN_Y}
                    x2={SVG_W - PAD_R}
                    y2={DOWN_Y}
                    stroke="#D6D3D1"
                    strokeWidth="1"
                    strokeDasharray="6 10"
                  />

                  {/* Station Nodes & Uniform Staggered Badges (zero overlap with rails) */}
                  {stationNodes.map((node) => {
                    const x = kmToX(node.km);
                    const labelY = node.tier === 0 ? 50 : 70;
                    const kmLabelY = node.tier === 0 ? 268 : 284;
                    const pillW = Math.max(30, node.code.length * 6.8 + 8);
                    return (
                      <g key={`${node.code}-${node.km}`}>
                        <line
                          x1={x}
                          y1={labelY + 13}
                          x2={x}
                          y2={UP_Y - 4}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                        <line
                          x1={x}
                          y1={UP_Y}
                          x2={x}
                          y2={DOWN_Y}
                          stroke="#065F46"
                          strokeWidth="1"
                          opacity="0.3"
                        />
                        <line
                          x1={x}
                          y1={DOWN_Y + 4}
                          x2={x}
                          y2={kmLabelY - 9}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                        <circle
                          cx={x}
                          cy={UP_Y}
                          r="4"
                          fill="#FFFFFF"
                          stroke="#065F46"
                          strokeWidth="1.8"
                        />
                        <circle
                          cx={x}
                          cy={DOWN_Y}
                          r="4"
                          fill="#FFFFFF"
                          stroke="#44403C"
                          strokeWidth="1.8"
                        />
                        <rect
                          x={x - pillW / 2}
                          y={labelY}
                          width={pillW}
                          height={15}
                          rx={4}
                          fill="#FFFFFF"
                          stroke="#D1FAE5"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={labelY + 10.5}
                          textAnchor="middle"
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill="#1C1917"
                        >
                          {node.code}
                        </text>
                        <text
                          x={x}
                          y={kmLabelY}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#57534E"
                        >
                          {node.km.toFixed(0)}k
                        </text>
                      </g>
                    );
                  })}

                  {/* Scheduled PlannedBlock Span Overlays on (Section, Direction) */}
                  {liveState?.active_blocks.map((blk, blkIdx) => {
                    const x1 = kmToX(blk.km_start);
                    const x2 = kmToX(blk.km_end);
                    const w = Math.max(16, x2 - x1);
                    const y = blk.direction === "UP" ? UP_Y - 12 : DOWN_Y - 12;
                    const isConflict = blk.compatibility_badge === "CONFLICT";
                    const isCaution =
                      blk.compatibility_badge === "CAUTION" ||
                      blk.requires_power_off ||
                      blk.requires_snt_disconnection;
                    const fillColor = isConflict
                      ? "#FEF2F2"
                      : isCaution
                      ? "#FFF7ED"
                      : "#ECFDF5";
                    const strokeColor = isConflict
                      ? "#EF4444"
                      : isCaution
                      ? "#F97316"
                      : "#10B981";
                    const textColor = isConflict
                      ? "#B91C1C"
                      : isCaution
                      ? "#C2410C"
                      : "#047857";
                    const isSelected = selectedBlock?.id === blk.id;
                    const pillLabel = getBlockCompactLabel(blk);
                    const pillW = Math.min(220, Math.max(88, pillLabel.length * 5.6 + 14));
                    const midX = Math.max(
                      PAD_L + pillW / 2,
                      Math.min(SVG_W - PAD_R - pillW / 2, x1 + w / 2)
                    );
                    const calloutY =
                      blk.direction === "UP"
                        ? UP_Y - (blkIdx % 2 === 0 ? 36 : 52)
                        : DOWN_Y + (blkIdx % 2 === 0 ? 18 : 34);

                    return (
                      <g
                        key={blk.id}
                        className="cursor-pointer"
                        onClick={() => {
                          setSelectedBlock(blk);
                          setIsDrawerOpen(true);
                        }}
                      >
                        {/* Highlight Span directly on affected track */}
                        <rect
                          x={x1 + 1}
                          y={y}
                          width={w - 2}
                          height={24}
                          rx={6}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={isSelected ? 2.5 : blk.is_active_now ? 2 : 1.4}
                          strokeDasharray={blk.is_active_now ? undefined : "4 3"}
                          opacity={blk.is_active_now ? 0.96 : 0.82}
                        />
                        {/* Connector + Always-Readable Department/Safety Pill */}
                        <line
                          x1={x1 + w / 2}
                          y1={blk.direction === "UP" ? y : y + 24}
                          x2={midX}
                          y2={blk.direction === "UP" ? calloutY + 16 : calloutY}
                          stroke={strokeColor}
                          strokeWidth="1"
                        />
                        <rect
                          x={midX - pillW / 2}
                          y={calloutY}
                          width={pillW}
                          height={16}
                          rx={5}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={isSelected ? 1.8 : 1.1}
                        />
                        <text
                          x={midX}
                          y={calloutY + 11}
                          textAnchor="middle"
                          fontSize="8.2"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill={textColor}
                        >
                          {pillLabel}
                        </text>
                        <title>
                          {blk.id} ({blk.section_id} {blk.direction}): {pillLabel} ·{" "}
                          {blk.is_active_now ? "ACTIVE NOW" : `Starts in ${blk.starts_in_min}m`} —{" "}
                          {blk.reason}. Click to filter Manifest Table &amp; inspect rationale.
                        </title>
                      </g>
                    );
                  })}

                  {/* Live Directional Train Markers + Compact Floating Buffer Badges */}
                  {liveState?.active_trains.map((train, tIdx) => {
                    const x = kmToX(train.km_position);
                    const y = train.direction === "UP" ? UP_Y : DOWN_Y;
                    const color =
                      train.compatibility_status === "CONFLICT"
                        ? "#EF4444"
                        : train.compatibility_status === "CAUTION"
                        ? "#F97316"
                        : "#10B981";
                    const stroke =
                      train.compatibility_status === "CONFLICT"
                        ? "#B91C1C"
                        : train.compatibility_status === "CAUTION"
                        ? "#C2410C"
                        : "#047857";
                    const badgeBg =
                      train.compatibility_status === "CONFLICT"
                        ? "#FEF2F2"
                        : train.compatibility_status === "CAUTION"
                        ? "#FFF7ED"
                        : "#ECFDF5";
                    const chevronPoints =
                      train.direction === "UP"
                        ? "-9,-7 10,0 -9,7 -4,0"
                        : "9,-7 -10,0 9,7 4,0";

                    const badgeText = formatTrainBadge(train);
                    const badgeW = Math.min(200, Math.max(96, badgeText.length * 5.4 + 14));
                    const badgeOffsetY =
                      train.direction === "UP" ? -(24 + (tIdx % 2) * 16) : 16 + (tIdx % 2) * 16;

                    return (
                      <g
                        key={train.slot_id}
                        ref={(el) => {
                          trainGroupRefs.current[train.slot_id] = el;
                        }}
                        transform={`translate(${x.toFixed(1)}, ${y})`}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredTrain(train)}
                        onMouseLeave={() =>
                          setHoveredTrain((curr) =>
                            curr?.slot_id === train.slot_id ? null : curr
                          )
                        }
                      >
                        <circle r="13" fill={color} opacity="0.18" />
                        <polygon
                          points={chevronPoints}
                          fill={color}
                          stroke={stroke}
                          strokeWidth="1.5"
                        />
                        {/* Compact Floating Train & Headway Buffer Pill */}
                        <rect
                          x={-badgeW / 2}
                          y={badgeOffsetY}
                          width={badgeW}
                          height={15}
                          rx={5}
                          fill={badgeBg}
                          stroke={color}
                          strokeWidth="1"
                        />
                        <text
                          x={0}
                          y={badgeOffsetY + 10.5}
                          textAnchor="middle"
                          fontSize="8"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill={stroke}
                        >
                          {badgeText}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Hover Train Tooltip */}
                {hoveredTrain && (
                  <div className="pointer-events-none absolute right-3 top-3 z-20 w-64 rounded-xl border border-[#E7E5E4] bg-white/95 p-3 text-xs shadow-lg backdrop-blur-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#1C1917]">
                        {hoveredTrain.train_name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                          hoveredTrain.compatibility_status === "CONFLICT"
                            ? "bg-[#FEF2F2] text-[#B91C1C]"
                            : hoveredTrain.compatibility_status === "CAUTION"
                            ? "bg-[#FFF7ED] text-[#C2410C]"
                            : "bg-[#ECFDF5] text-[#047857]"
                        }`}
                      >
                        {hoveredTrain.compatibility_status}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-[#57534E]">
                      <div>
                        Class: <strong className="text-[#1C1917]">{hoveredTrain.train_class}</strong>{" "}
                        ({hoveredTrain.direction})
                      </div>
                      <div>
                        Position:{" "}
                        <strong className="text-[#1C1917]">
                          {hoveredTrain.section_id} · KM {hoveredTrain.km_position.toFixed(1)}
                        </strong>
                      </div>
                      <div>
                        Headway:{" "}
                        <strong className="text-[#047857]">
                          {hoveredTrain.headway_clearance_min !== null
                            ? `${hoveredTrain.headway_clearance_min}m before ${hoveredTrain.next_block_id}`
                            : "Clear corridor"}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Floating "Network Pulse" Overlay Card */}
                {pulse && (
                  <div className="mt-3 rounded-xl border border-[#D1FAE5] bg-white/95 p-3 shadow-md backdrop-blur-sm sm:absolute sm:bottom-3 sm:left-3 sm:mt-0 sm:w-[340px]">
                    <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#047857]">
                        <Activity className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>Network Pulse</span>
                      </div>
                      <span className="font-mono text-[10px] text-[#57534E]">
                        {pulse.active_trains_count} trains · {pulse.active_blocks_count} active
                        blocks
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-2 font-mono">
                      <div>
                        <span className="block text-[9.5px] text-[#57534E]">On-Schedule</span>
                        <span className="text-sm font-bold text-[#047857]">
                          {pulse.on_schedule_pct.toFixed(0)}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9.5px] text-[#57534E]">Headway Compat</span>
                        <span className="text-sm font-bold text-[#1C1917]">
                          {pulse.headway_compatibility_pct.toFixed(0)}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9.5px] text-[#57534E]">Track Capacity</span>
                        <span className="text-sm font-bold text-[#C2410C]">
                          {pulse.active_track_capacity_pct.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Marey Space-Time String Diagram View */
              <div className="space-y-2">
                <svg
                  viewBox="0 0 980 290"
                  className="h-auto w-full rounded-xl border border-[#E7E5E4] bg-[#FFFBF5]"
                  aria-label="Corridor Marey Space-Time Diagram"
                >
                  {[0, 4, 8, 12, 16, 20, 24].map((hr) => {
                    const x = 68 + ((hr * 60) / 1440) * 892;
                    return (
                      <g key={hr}>
                        <line x1={x} y1={22} x2={x} y2={272} stroke="#E7E5E4" strokeWidth="1" />
                        <text
                          x={x}
                          y={16}
                          textAnchor="middle"
                          fontSize="9"
                          fontFamily="monospace"
                          fill="#57534E"
                        >
                          {String(hr).padStart(2, "0")}:00
                        </text>
                      </g>
                    );
                  })}

                  {liveState?.sections.map((sec) => {
                    const y = 26 + (sec.km_start / totalKm) * 246;
                    return (
                      <g key={sec.id}>
                        <line x1={68} y1={y} x2={960} y2={y} stroke="#F5F5F4" strokeWidth="1" />
                        <text
                          x={62}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#57534E"
                        >
                          {STATION_CODES[sec.id] || sec.id}
                        </text>
                      </g>
                    );
                  })}

                  {mareyBlocks.map((blk) => {
                    const sec = sectionLookup.get(blk.section_id);
                    if (!sec) return null;
                    const dStart = (activeDay - 1) * 1440;
                    const sMin = Math.max(0, blk.start_min - dStart);
                    const eMin = Math.min(1440, blk.end_min - dStart);
                    const x = 68 + (sMin / 1440) * 892;
                    const w = Math.max(4, ((eMin - sMin) / 1440) * 892);
                    const y = 26 + (sec.km_start / totalKm) * 246;
                    const h = Math.max(8, ((sec.km_end - sec.km_start) / totalKm) * 246);
                    return (
                      <rect
                        key={blk.id}
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx={3}
                        fill={blk.requires_power_off ? "#FFF7ED" : "#ECFDF5"}
                        stroke={blk.requires_power_off ? "#F97316" : "#10B981"}
                        strokeWidth="1.2"
                        opacity="0.88"
                      >
                        <title>
                          {blk.id} ({blk.section_id} {blk.direction}): {blk.duration_min}m
                        </title>
                      </rect>
                    );
                  })}

                  {mareyPaths.map((tp) => (
                    <path
                      key={tp.trainNo}
                      d={tp.points}
                      fill="none"
                      stroke={tp.direction === "UP" ? "#059669" : "#44403C"}
                      strokeWidth={tp.priority === 1 ? 1.8 : 1.2}
                      strokeDasharray={tp.priority >= 4 ? "4 3" : undefined}
                      opacity="0.82"
                    >
                      <title>
                        {tp.trainNo} ({tp.direction})
                      </title>
                    </path>
                  ))}

                  <line
                    ref={mareyCursorRef}
                    x1={68 + (currentDayMinute / 1440) * 892}
                    y1={20}
                    x2={68 + (currentDayMinute / 1440) * 892}
                    y2={275}
                    stroke="#F97316"
                    strokeWidth="2"
                  />
                </svg>
                <div className="flex flex-wrap items-center justify-between px-1 text-[11px] text-[#57534E]">
                  <span className="font-mono">
                    Marey Space-Time Strings (Day {currentDay}) · Green: UP Trains | Charcoal: DOWN
                    Trains | Orange Line: Live Clock
                  </span>
                  {resolvedPlanId && (
                    <button
                      type="button"
                      onClick={() => setIsDrawerOpen(true)}
                      className="inline-flex items-center gap-1 font-semibold text-[#C2410C] hover:underline"
                    >
                      <Sparkles className="h-3 w-3" />
                      Explain {resolvedPlanId}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Map Semantic Legend */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Compatible / Running
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" /> Caution / 25 kV OHE
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" /> Conflict / Hold
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1 w-4 rounded bg-[#44403C]" /> UP/DOWN Track
                </span>
              </div>
              {liveState && liveState.active_blocks.length > 0 && (
                <span className="flex items-center gap-1 font-mono text-[10px] text-[#047857]">
                  <Zap className="h-3 w-3 text-[#F97316]" />
                  Click any possession span to filter table &amp; open rationale
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Rebalanced KPI Stack */}
        <div className="xl:col-span-4">
          <MemoKpiStack
            savingsBySection={liveState?.possession_savings_by_section ?? []}
            availabilityTrend={liveState?.availability_trend ?? []}
            selectedSectionId={selectedBlock?.section_id ?? null}
            onSelectSection={(secId) => {
              const matchingBlock = liveState?.active_blocks.find((b) => b.section_id === secId);
              if (matchingBlock) {
                setSelectedBlock(matchingBlock);
              } else {
                setSelectedBlock((prev) =>
                  prev?.section_id === secId
                    ? null
                    : {
                        id: `${secId}`,
                        section_id: secId,
                        section_name: secId,
                        direction: "UP",
                        km_start: 0,
                        km_end: 0,
                        start_min: 0,
                        end_min: 0,
                        duration_min: 0,
                        is_active_now: false,
                        starts_in_min: 0,
                        departments: [],
                        department_tag: "FILTER",
                        is_cross_departmental: false,
                        task_ids: [],
                        requires_power_off: false,
                        requires_track_block: false,
                        requires_snt_disconnection: false,
                        safety_compatible: true,
                        compatibility_badge: "COMPATIBLE",
                        reason: "",
                      }
                );
              }
            }}
            compact={compact}
          />
        </div>
      </div>

      {/* Live Train & Active Blocks Manifest Table */}
      <MemoManifestTable
        trains={liveState?.active_trains ?? []}
        blocks={liveState?.active_blocks ?? []}
        highlightedSectionId={selectedBlock?.section_id ?? null}
        highlightedBlockId={
          selectedBlock && selectedBlock.id !== selectedBlock.section_id ? selectedBlock.id : null
        }
        onClearSectionFilter={() => setSelectedBlock(null)}
        onInspectBlock={(blk) => {
          setSelectedBlock(blk);
          setIsDrawerOpen(true);
        }}
        compact={compact}
      />

      {/* Explanation Drawer opened on PlannedBlock click */}
      <PlanExplanationDrawer
        planId={resolvedPlanId}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </section>
  );
}
