"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCorridors, getCorridor, getSections, getTrains, getWindows } from "@/lib/api-client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyDbPrompt } from "@/components/EmptyDbPrompt";
import { LiveCorridorMap } from "@/components/LiveCorridorMap";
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
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <PageHeader
        title="Corridors & Network Assets"
        badge="Section 1"
        description="Physical track topology, kilometer posts, UP/DOWN timetable train paths, and maintenance block windows"
      />

      {corridors !== undefined && corridors.length === 0 && (
        <EmptyDbPrompt
          title="No Corridors Found"
          description="Seed CORR-01 to inspect the 8 physical track sections, train slots, and maintenance windows."
        />
      )}

      {/* Corridor Selector Bar */}
      <div className="warm-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-[#57534E] uppercase tracking-wider">
          Active Corridor:
        </span>
        <div className="flex flex-wrap gap-2">
          {corridors?.map((corr) => (
            <button
              key={corr.id}
              onClick={() => setSelectedCorridorId(corr.id)}
              className={`inline-flex items-center space-x-2 rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCorridorId === corr.id
                  ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] font-semibold"
                  : "bg-[#FFFBF5] text-[#44403C] hover:bg-[#FFF7ED] border border-[#E7E5E4]"
              }`}
            >
              <Train className="h-3.5 w-3.5 text-[#10B981]" />
              <span>{corr.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Corridor Quick Stats */}
      {corridorDetail && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="warm-card rounded-2xl p-4">
            <span className="text-xs text-[#57534E]">Total Route Length</span>
            <div className="mt-1 text-2xl font-bold text-[#1C1917] font-mono">
              {totalLengthKm.toFixed(1)} km
            </div>
          </div>
          <div className="warm-card rounded-2xl p-4">
            <span className="text-xs text-[#57534E]">Track Sections</span>
            <div className="mt-1 text-2xl font-bold text-[#047857] font-mono">
              {corridorDetail.sections.length} blocks
            </div>
          </div>
          <div className="warm-card rounded-2xl p-4">
            <span className="text-xs text-[#57534E]">Timetable Trains</span>
            <div className="mt-1 text-2xl font-bold text-[#C2410C] font-mono">
              {trains?.length ?? 0} slots
            </div>
          </div>
          <div className="warm-card rounded-2xl p-4">
            <span className="text-xs text-[#57534E]">Maintenance Windows</span>
            <div className="mt-1 text-2xl font-bold text-[#047857] font-mono">
              {windows?.length ?? 0} windows
            </div>
          </div>
        </div>
      )}

      {/* Live Train Running Map & Compatibility Tracker (Full Operations View) */}
      <LiveCorridorMap corridorId={selectedCorridorId} />

      {/* Tab Controls & Search */}
      <div className="warm-panel rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab("sections")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "sections"
                ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                : "text-[#57534E] hover:text-[#1C1917] hover:bg-[#FFFBF5]"
            }`}
          >
            Track Sections ({sections?.length ?? 0})
          </button>
          <button
            onClick={() => setActiveTab("trains")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "trains"
                ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                : "text-[#57534E] hover:text-[#1C1917] hover:bg-[#FFFBF5]"
            }`}
          >
            Timetable Train Slots ({trains?.length ?? 0})
          </button>
          <button
            onClick={() => setActiveTab("windows")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "windows"
                ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                : "text-[#57534E] hover:text-[#1C1917] hover:bg-[#FFFBF5]"
            }`}
          >
            Block Windows ({windows?.length ?? 0})
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#57534E]" />
          <input
            type="text"
            placeholder="Search assets or train no..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="warm-input w-full sm:w-64 rounded-xl pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Sections Table View */}
      {activeTab === "sections" && (
        <div className="warm-panel rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E7E5E4] bg-[#FFFBF5] text-[#44403C]">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Section ID</th>
                <th className="px-4 py-3.5 font-semibold">Section Name</th>
                <th className="px-4 py-3.5 font-semibold">Corridor</th>
                <th className="px-4 py-3.5 font-semibold">KM Range</th>
                <th className="px-4 py-3.5 font-semibold">Length (km)</th>
                <th className="px-4 py-3.5 font-semibold">Sequence Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4] font-mono">
              {filteredSections?.map((sec) => {
                const len = sec.km_end - sec.km_start;
                return (
                  <tr key={sec.id} className="hover:bg-[#FFF7ED]/50 transition">
                    <td className="px-4 py-3 font-bold text-[#047857]">{sec.id}</td>
                    <td className="px-4 py-3 font-sans font-medium text-[#1C1917]">{sec.name}</td>
                    <td className="px-4 py-3 text-[#57534E]">{sec.corridor_id}</td>
                    <td className="px-4 py-3 text-[#44403C]">
                      KM {sec.km_start.toFixed(1)} → KM {sec.km_end.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-[#1C1917] font-bold">{len.toFixed(1)} km</td>
                    <td className="px-4 py-3 text-[#57534E]">#{sec.order_index}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Train Slots Table View */}
      {activeTab === "trains" && (
        <div className="warm-panel rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E7E5E4] bg-[#FFFBF5] text-[#44403C]">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Slot ID</th>
                <th className="px-4 py-3.5 font-semibold">Train Number</th>
                <th className="px-4 py-3.5 font-semibold">Line</th>
                <th className="px-4 py-3.5 font-semibold">Section</th>
                <th className="px-4 py-3.5 font-semibold">Start Minute</th>
                <th className="px-4 py-3.5 font-semibold">End Minute</th>
                <th className="px-4 py-3.5 font-semibold">Duration</th>
                <th className="px-4 py-3.5 font-semibold">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4] font-mono">
              {filteredTrains?.map((train) => (
                <tr key={train.id} className="hover:bg-[#FFF7ED]/50 transition">
                  <td className="px-4 py-3 font-bold text-[#047857]">{train.id}</td>
                  <td className="px-4 py-3 font-bold text-[#C2410C]">{train.train_no}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        (train.direction || "UP") === "UP"
                          ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                          : "bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]"
                      }`}
                    >
                      {train.direction || "UP"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#44403C]">{train.section_id}</td>
                  <td className="px-4 py-3 text-[#44403C]">
                    Day {Math.floor(train.start_min / 1440) + 1} ({train.start_min % 1440}m)
                  </td>
                  <td className="px-4 py-3 text-[#44403C]">
                    Day {Math.floor(train.end_min / 1440) + 1} ({train.end_min % 1440}m)
                  </td>
                  <td className="px-4 py-3 text-[#1C1917]">
                    {train.end_min - train.start_min} min
                  </td>
                  <td className="px-4 py-3 text-[#047857] font-bold">P{train.priority}</td>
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
            <div key={win.id} className="warm-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#047857]">{win.id}</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-semibold text-[#C2410C] border border-[#FED7AA]">
                    {win.direction || "UP"}
                  </span>
                  {win.is_night_window && (
                    <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-semibold text-[#047857] border border-[#A7F3D0]">
                      Night Window
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-[#57534E]">
                <span>Section: </span>
                <span className="font-mono font-semibold text-[#1C1917]">{win.section_id}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-[#57534E] pt-2 border-t border-[#E7E5E4]">
                <span>Start: {win.start_min}m</span>
                <span>End: {win.end_min}m</span>
                <span className="text-[#047857] font-bold">{win.duration_min} min</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
