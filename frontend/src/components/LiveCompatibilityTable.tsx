"use client";

import { useMemo, useState } from "react";
import {
  LiveActiveBlock,
  LiveActiveTrain,
  LiveCompatibilityStatus,
} from "@/lib/api-client";
import { getDepartmentBadgeClasses, getDepartmentShortLabel } from "@/lib/departments";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Filter,
  Layers,
  Search,
  ShieldAlert,
  Train,
  X,
} from "lucide-react";

interface LiveCompatibilityTableProps {
  trains: LiveActiveTrain[];
  blocks?: LiveActiveBlock[];
  highlightedSectionId?: string | null;
  highlightedBlockId?: string | null;
  onClearSectionFilter?: () => void;
  onInspectBlock?: (block: LiveActiveBlock) => void;
  compact?: boolean;
}

type TableViewMode = "trains" | "blocks";

const STATUS_BADGE: Record<
  LiveCompatibilityStatus,
  { bg: string; dot: string; label: string }
> = {
  COMPATIBLE: {
    bg: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]",
    dot: "bg-[#10B981]",
    label: "COMPATIBLE",
  },
  CAUTION: {
    bg: "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]",
    dot: "bg-[#F97316]",
    label: "CAUTION",
  },
  CONFLICT: {
    bg: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    dot: "bg-[#EF4444]",
    label: "CONFLICT",
  },
};

function formatMinuteOfDay(totalMin: number): string {
  const m = ((Math.floor(totalMin) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function LiveCompatibilityTable({
  trains,
  blocks = [],
  highlightedSectionId,
  highlightedBlockId,
  onClearSectionFilter,
  onInspectBlock,
  compact = false,
}: LiveCompatibilityTableProps) {
  const [tableMode, setTableMode] = useState<TableViewMode>("trains");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | LiveCompatibilityStatus>("ALL");
  const [directionFilter, setDirectionFilter] = useState<"ALL" | "UP" | "DOWN">("ALL");

  const filteredTrains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trains.filter((t) => {
      if (highlightedSectionId && t.section_id !== highlightedSectionId) return false;
      if (statusFilter !== "ALL" && t.compatibility_status !== statusFilter) return false;
      if (directionFilter !== "ALL" && t.direction !== directionFilter) return false;
      if (!q) return true;
      return (
        t.train_no.toLowerCase().includes(q) ||
        t.train_name.toLowerCase().includes(q) ||
        t.section_id.toLowerCase().includes(q) ||
        t.section_name.toLowerCase().includes(q)
      );
    });
  }, [trains, highlightedSectionId, statusFilter, directionFilter, searchQuery]);

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blocks.filter((b) => {
      if (highlightedSectionId && b.section_id !== highlightedSectionId) return false;
      if (statusFilter !== "ALL" && b.compatibility_badge !== statusFilter) return false;
      if (directionFilter !== "ALL" && b.direction !== directionFilter) return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.section_id.toLowerCase().includes(q) ||
        b.section_name.toLowerCase().includes(q) ||
        b.department_tag.toLowerCase().includes(q) ||
        b.task_ids.some((tid) => tid.toLowerCase().includes(q))
      );
    });
  }, [blocks, highlightedSectionId, statusFilter, directionFilter, searchQuery]);

  const displayedTrains = compact ? filteredTrains.slice(0, 6) : filteredTrains;
  const displayedBlocks = compact ? filteredBlocks.slice(0, 6) : filteredBlocks;

  return (
    <div className="warm-panel overflow-hidden rounded-2xl">
      {/* Table Header, Segmented Toggle & Filters */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#E7E5E4] bg-[#FAF7F2] px-4 py-3.5 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Live Train &amp; Compatibility Manifest
          </h3>
          <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#57534E]">
            {tableMode === "trains"
              ? `${filteredTrains.length} running`
              : `${filteredBlocks.length} blocks`}
          </span>
          {highlightedSectionId && (
            <button
              type="button"
              onClick={onClearSectionFilter}
              className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#C2410C] hover:bg-[#FFEDD5]"
            >
              <Filter className="h-3 w-3" />
              <span>
                {highlightedBlockId ? `${highlightedBlockId} · ` : ""}
                {highlightedSectionId}
              </span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Toggle: Trains | Active Blocks */}
          <div className="flex items-center rounded-lg border border-[#E7E5E4] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTableMode("trains")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                tableMode === "trains"
                  ? "bg-[#ECFDF5] text-[#047857]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <Train className="h-3.5 w-3.5" />
              <span>Trains ({filteredTrains.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTableMode("blocks")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                tableMode === "blocks"
                  ? "bg-[#FFF7ED] text-[#C2410C]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Active Blocks ({filteredBlocks.length})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#78716C]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tableMode === "trains" ? "Search train or section..." : "Search block or task..."}
              className="warm-input w-40 rounded-lg py-1.5 pl-8 pr-2.5 text-xs sm:w-48"
            />
          </div>

          {/* Status Filter Pills */}
          <div className="flex items-center rounded-lg border border-[#E7E5E4] bg-white p-0.5 text-[11px]">
            {(["ALL", "COMPATIBLE", "CAUTION", "CONFLICT"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  statusFilter === st
                    ? st === "COMPATIBLE"
                      ? "bg-[#ECFDF5] font-semibold text-[#047857]"
                      : st === "CAUTION"
                      ? "bg-[#FFF7ED] font-semibold text-[#C2410C]"
                      : st === "CONFLICT"
                      ? "bg-[#FEF2F2] font-semibold text-[#B91C1C]"
                      : "bg-[#1C1917] font-semibold text-white"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Direction Filter Pills */}
          <div className="flex items-center rounded-lg border border-[#E7E5E4] bg-white p-0.5 text-[11px]">
            {(["ALL", "UP", "DOWN"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirectionFilter(dir)}
                className={`rounded-md px-2 py-1 font-mono font-medium transition ${
                  directionFilter === dir
                    ? "bg-[#ECFDF5] font-bold text-[#047857]"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {dir}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Manifest Table Body */}
      <div className="overflow-x-auto">
        {tableMode === "trains" ? (
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E7E5E4] bg-[#FFFBF5] text-xs text-[#57534E]">
              <tr>
                <th className="px-4 py-3 font-semibold">Train ID &amp; Name</th>
                <th className="px-3 py-3 font-semibold">Dir</th>
                <th className="px-3 py-3 font-semibold">Current Section</th>
                <th className="px-3 py-3 font-semibold">Compatibility Status</th>
                <th className="px-3 py-3 font-semibold">Route Progress</th>
                <th className="px-3 py-3 font-semibold">Next Block / Headway Check</th>
                <th className="px-4 py-3 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]">
              {displayedTrains.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[13px] text-[#57534E]">
                    {trains.length === 0
                      ? "No trains actively traversing the corridor at this minute. Switch to Active Blocks or jump to Peak Rush (08:00)."
                      : "No running trains match the active filters."}
                  </td>
                </tr>
              ) : (
                displayedTrains.map((train) => {
                  const badge = STATUS_BADGE[train.compatibility_status];
                  const isArrived = train.route_progress_pct >= 99.9;
                  return (
                    <tr key={train.slot_id} className="transition hover:bg-[#FAF7F2]">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[13px] font-bold text-[#1C1917]">
                          {train.train_name}
                        </div>
                        <div className="text-[11px] text-[#57534E]">
                          {train.train_class} · P{train.priority}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold ${
                            train.direction === "UP"
                              ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                              : "border-[#E7E5E4] bg-[#FAF7F2] text-[#44403C]"
                          }`}
                        >
                          {train.direction === "UP" ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownLeft className="h-3 w-3" />
                          )}
                          {train.direction}
                        </span>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="font-mono font-bold text-[#1C1917]">{train.section_id}</div>
                        <div className="font-mono text-[11px] text-[#57534E]">
                          KM {train.km_position.toFixed(1)}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.bg}`}
                          title={train.compatibility_reason}
                        >
                          {train.compatibility_status === "COMPATIBLE" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : train.compatibility_status === "CAUTION" ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )}
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-[#E7E5E4]">
                            <div
                              className={`h-full rounded-full ${
                                isArrived ? "bg-[#A8A29E]" : badge.dot
                              }`}
                              style={{
                                width: `${Math.min(100, Math.max(4, train.route_progress_pct))}%`,
                              }}
                            />
                          </div>
                          <span
                            className={`font-mono text-[12px] font-semibold ${
                              isArrived ? "text-[#78716C]" : "text-[#1C1917]"
                            }`}
                          >
                            {isArrived ? "Arrived" : `${train.route_progress_pct.toFixed(0)}%`}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        {train.next_block_id ? (
                          <div>
                            <div className="font-mono text-[12px] font-semibold text-[#1C1917]">
                              {train.next_block_id} ·{" "}
                              <span
                                className={
                                  (train.headway_clearance_min ?? 99) < 15
                                    ? "text-[#C2410C]"
                                    : "text-[#047857]"
                                }
                              >
                                {train.headway_clearance_min ?? 0}m headway
                              </span>
                            </div>
                            <div
                              className="max-w-[240px] truncate text-[11px] text-[#57534E]"
                              title={train.compatibility_reason}
                            >
                              {train.compatibility_reason}
                            </div>
                          </div>
                        ) : (
                          <span
                            className="text-[12px] text-[#57534E]"
                            title={train.compatibility_reason}
                          >
                            {train.compatibility_status === "COMPATIBLE"
                              ? "No upcoming block on line"
                              : train.compatibility_reason}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-[13px] font-bold text-[#047857]">
                        {train.efficiency_score.toFixed(0)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E7E5E4] bg-[#FFFBF5] text-xs text-[#57534E]">
              <tr>
                <th className="px-4 py-3 font-semibold">Block ID</th>
                <th className="px-3 py-3 font-semibold">Dir</th>
                <th className="px-3 py-3 font-semibold">Section &amp; Span</th>
                <th className="px-3 py-3 font-semibold">Departments &amp; Safety</th>
                <th className="px-3 py-3 font-semibold">Window Status</th>
                <th className="px-3 py-3 font-semibold">Tasks</th>
                <th className="px-4 py-3 text-right font-semibold">Compatibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]">
              {displayedBlocks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[13px] text-[#57534E]">
                    No maintenance possessions active or starting within 60 minutes. Click
                    &quot;Next Active Block&quot; to jump to the next scheduled block.
                  </td>
                </tr>
              ) : (
                displayedBlocks.map((blk) => {
                  const badge = STATUS_BADGE[blk.compatibility_badge];
                  return (
                    <tr
                      key={blk.id}
                      onClick={() => onInspectBlock?.(blk)}
                      className="cursor-pointer transition hover:bg-[#FAF7F2]"
                    >
                      <td className="px-4 py-3.5 font-mono font-bold text-[#047857]">{blk.id}</td>
                      <td className="px-3 py-3.5">
                        <span className="rounded-full border border-[#E7E5E4] bg-[#FAF7F2] px-2 py-0.5 font-mono text-[11px] font-bold text-[#44403C]">
                          {blk.direction}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="font-mono font-bold text-[#1C1917]">{blk.section_id}</div>
                        <div className="text-[11px] text-[#57534E]">
                          KM {blk.km_start.toFixed(1)}–{blk.km_end.toFixed(1)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {blk.departments.map((d) => (
                            <span
                              key={d}
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${getDepartmentBadgeClasses(d)}`}
                            >
                              {getDepartmentShortLabel(d)}
                            </span>
                          ))}
                          {blk.requires_power_off && (
                            <span className="rounded border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C2410C]">
                              25kV OHE OFF
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[12px]">
                        <div className="font-semibold text-[#1C1917]">
                          {formatMinuteOfDay(blk.start_min)} → {formatMinuteOfDay(blk.end_min)} (
                          {blk.duration_min}m)
                        </div>
                        <div className="text-[11px] text-[#57534E]">
                          {blk.is_active_now ? "Active possession" : `Starts in ${blk.starts_in_min}m`}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[12px] text-[#44403C]">
                        {blk.task_ids.join(", ")}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.bg}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
