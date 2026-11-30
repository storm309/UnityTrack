"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCorridors, getCorridor, getSections, getTrains, getWindows } from "@/lib/api-client";
import { PageHeader } from "@/components/PageHeader";
import { Train, Search } from "lucide-react";

export default function CorridorsPage() {
  const [selectedCorridorId, setSelectedCorridorId] = useState<string>("CORR-01");
  const [activeTab, setActiveTab] = useState<"sections" | "trains" | "windows">("sections");
  const [searchFilter, setSearchFilter] = useState("");

  const { data: corridors } = useQuery({
    queryKey: ["corridors"],
    queryFn: getCorridors,
  });

  const { data: corridorDetail } = useQuery({
    queryKey: ["corridor", selectedCorridorId],
    queryFn: () => getCorridor(selectedCorridorId),
    enabled: Boolean(selectedCorridorId),
  });

  const { data: sections } = useQuery({
    queryKey: ["sections", selectedCorridorId],
    queryFn: () => getSections(selectedCorridorId),
  });

  const { data: trains } = useQuery({
    queryKey: ["trains", selectedCorridorId],
    queryFn: () => getTrains({ corridorId: selectedCorridorId }),
  });

  const { data: windows } = useQuery({
    queryKey: ["windows"],
    queryFn: () => getWindows(),
  });

  const totalLengthKm =
    sections?.reduce((sum, s) => sum + (s.km_end - s.km_start), 0) || 0;

  const filteredSections = sections?.filter(
    (s) =>
      s.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      s.id.toLowerCase().includes(searchFilter.toLowerCase())
  );

  const filteredTrains = trains?.filter(
    (t) =>
      t.train_no.toLowerCase().includes(searchFilter.toLowerCase()) ||
      t.section_id.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <PageHeader
        title="Corridors & Network Assets"
        badge="Section 1"
        description="Physical track topology, kilometer posts, timetable train paths, and maintenance block windows"
      />

      {/* Corridor Selector bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Active Corridor:
        </span>
        <div className="flex flex-wrap gap-2">
          {corridors?.map((corr) => (
            <button
              key={corr.id}
              onClick={() => setSelectedCorridorId(corr.id)}
              className={`inline-flex items-center space-x-2 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all ${
                selectedCorridorId === corr.id
                  ? "bg-gradient-to-r from-blue-500/30 to-cyan-500/25 text-cyan-100 border border-cyan-400/40 shadow-[0_0_20px_rgba(56,189,248,0.2)]"
                  : "bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] border border-white/[0.08]"
              }`}
            >
              <Train className="h-3.5 w-3.5" />
              <span>{corr.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Corridor Quick Stats */}
      {corridorDetail && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass-card rounded-2xl p-4">
            <span className="text-xs text-slate-400">Total Route Length</span>
            <div className="mt-1.5 text-2xl font-bold text-white font-mono">
              {totalLengthKm.toFixed(1)} km
            </div>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <span className="text-xs text-slate-400">Track Sections</span>
            <div className="mt-1.5 text-2xl font-bold text-cyan-300 font-mono">
              {corridorDetail.sections.length} blocks
            </div>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <span className="text-xs text-slate-400">Timetable Trains</span>
            <div className="mt-1.5 text-2xl font-bold text-amber-300 font-mono">
              {trains?.length ?? 0} slots
            </div>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <span className="text-xs text-slate-400">Maintenance Windows</span>
            <div className="mt-1.5 text-2xl font-bold text-emerald-300 font-mono">
              {windows?.length ?? 0} windows
            </div>
          </div>
        </div>
      )}

      {/* Tab Controls & Search */}
      <div className="glass-panel rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveTab("sections")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "sections"
                ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
            }`}
          >
            Track Sections ({sections?.length ?? 0})
          </button>
          <button
            onClick={() => setActiveTab("trains")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "trains"
                ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
            }`}
          >
            Timetable Train Slots ({trains?.length ?? 0})
          </button>
          <button
            onClick={() => setActiveTab("windows")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "windows"
                ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
            }`}
          >
            Block Windows ({windows?.length ?? 0})
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search assets or train no..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="glass-input w-full sm:w-64 rounded-xl pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Sections Table View */}
      {activeTab === "sections" && (
        <div className="glass-panel rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-slate-300">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Section ID</th>
                <th className="px-4 py-3.5 font-semibold">Section Name</th>
                <th className="px-4 py-3.5 font-semibold">Corridor</th>
                <th className="px-4 py-3.5 font-semibold">KM Range</th>
                <th className="px-4 py-3.5 font-semibold">Length (km)</th>
                <th className="px-4 py-3.5 font-semibold">Sequence Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] font-mono">
              {filteredSections?.map((sec) => {
                const len = sec.km_end - sec.km_start;
                return (
                  <tr key={sec.id} className="hover:bg-white/[0.04] transition">
                    <td className="px-4 py-3 font-bold text-cyan-300">{sec.id}</td>
                    <td className="px-4 py-3 font-sans font-medium text-slate-100">{sec.name}</td>
                    <td className="px-4 py-3 text-slate-400">{sec.corridor_id}</td>
                    <td className="px-4 py-3 text-slate-300">
                      KM {sec.km_start.toFixed(1)} → KM {sec.km_end.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-white font-bold">{len.toFixed(1)} km</td>
                    <td className="px-4 py-3 text-slate-400">#{sec.order_index}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Train Slots Table View */}
      {activeTab === "trains" && (
        <div className="glass-panel rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-slate-300">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Slot ID</th>
                <th className="px-4 py-3.5 font-semibold">Train Number</th>
                <th className="px-4 py-3.5 font-semibold">Section</th>
                <th className="px-4 py-3.5 font-semibold">Corridor</th>
                <th className="px-4 py-3.5 font-semibold">Start Minute</th>
                <th className="px-4 py-3.5 font-semibold">End Minute</th>
                <th className="px-4 py-3.5 font-semibold">Duration</th>
                <th className="px-4 py-3.5 font-semibold">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] font-mono">
              {filteredTrains?.map((train) => (
                <tr key={train.id} className="hover:bg-white/[0.04] transition">
                  <td className="px-4 py-3 font-bold text-cyan-300">{train.id}</td>
                  <td className="px-4 py-3 font-bold text-amber-300">{train.train_no}</td>
                  <td className="px-4 py-3 text-slate-300">{train.section_id}</td>
                  <td className="px-4 py-3 text-slate-400">{train.corridor_id}</td>
                  <td className="px-4 py-3 text-slate-300">
                    Day {Math.floor(train.start_min / 1440) + 1} ({train.start_min % 1440}m)
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    Day {Math.floor(train.end_min / 1440) + 1} ({train.end_min % 1440}m)
                  </td>
                  <td className="px-4 py-3 text-slate-100">
                    {train.end_min - train.start_min} min
                  </td>
                  <td className="px-4 py-3 text-emerald-300 font-bold">P{train.priority}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Maintenance Windows View */}
      {activeTab === "windows" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {windows?.map((win) => (
            <div key={win.id} className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-cyan-300">{win.id}</span>
                {win.is_night_window && (
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-300 border border-indigo-400/30">
                    Night Window
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-300">
                <span className="text-slate-400">Section: </span>
                <span className="font-mono font-medium text-white">{win.section_id}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-slate-400 pt-2 border-t border-white/[0.08]">
                <span>Start: {win.start_min}m</span>
                <span>End: {win.end_min}m</span>
                <span className="text-emerald-300 font-bold">{win.duration_min} min</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
