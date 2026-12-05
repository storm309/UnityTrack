"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCorridors, getHealth, getSections, triggerSeed } from "@/lib/api-client";
import { useToast } from "@/components/ToastProvider";
import {
  Train,
  Activity,
  Layers,
  Wrench,
  Sliders,
  Calendar,
  GitBranch,
  RefreshCw,
  Database,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  Clock,
} from "lucide-react";

const navItems = [
  { href: "/", label: "Live Dashboard", icon: Activity },
  { href: "/corridors", label: "Corridors & Map", icon: Train },
  { href: "/tasks", label: "Task Register", icon: Wrench },
  { href: "/priority", label: "Priority Engine", icon: Sliders },
  { href: "/bundles", label: "Task Bundling", icon: Layers },
  { href: "/plans", label: "CP-SAT Plans", icon: Calendar },
  { href: "/scenarios", label: "What-If Scenarios", icon: GitBranch },
  { href: "/replan", label: "Emergency Replan", icon: AlertTriangle },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { showToast, horizonDays, setHorizonDays, activeCorridorId, setActiveCorridorId } =
    useToast();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seedModalOpen, setSeedModalOpen] = useState(false);

  const { data: health, isLoading: healthLoading } = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    refetchInterval: 15000,
  });

  const { data: corridors } = useQuery({
    queryKey: ["corridors"],
    queryFn: getCorridors,
  });

  const { data: sections } = useQuery({
    queryKey: ["sections", activeCorridorId],
    queryFn: () => getSections(activeCorridorId),
  });

  const totalKm =
    sections && sections.length > 0
      ? Math.round(sections.reduce((acc, s) => acc + (s.km_end - s.km_start), 0))
      : 440;
  const sectionCount = sections && sections.length > 0 ? sections.length : 8;

  const seedMutation = useMutation({
    mutationFn: () => triggerSeed(42, true, horizonDays),
    onSuccess: (data) => {
      queryClient.invalidateQueries();
      setSeedModalOpen(false);
      const r = data.records || {};
      showToast({
        type: "success",
        title: "CORR-01 Database Re-Seeded",
        message: `Initialized ${r.sections ?? 8} sections, ${r.tasks ?? 50} tasks, and ${r.train_slots ?? 0} train slots (${horizonDays}D horizon).`,
      });
    },
    onError: (err: Error) => {
      setSeedModalOpen(false);
      showToast({
        type: "error",
        title: "Database Seed Failed",
        message: err.message,
      });
    },
  });

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-4">
      <div className="space-y-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 px-1 group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#10B981] to-[#F97316] text-white shadow-sm">
            <Train className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-base tracking-tight text-[#1C1917]">
                UnityTrack
              </span>
              <span className="rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-bold text-[#C2410C] border border-[#FED7AA]">
                SIH26027
              </span>
            </div>
            <p className="text-[11px] text-[#047857] font-medium">
              Indian Railways Ops
            </p>
          </div>
        </Link>

        {/* Module Navigation */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
            Operations Modules
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const rawPath = pathname || "/";
              const normalizedPath =
                rawPath === "/" ? "/" : rawPath.replace(/\/+$/, "");
              const isActive =
                item.href === "/"
                  ? normalizedPath === "/"
                  : normalizedPath === item.href ||
                    normalizedPath.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-r-xl px-3 py-2.5 text-xs font-medium transition ${
                    isActive
                      ? "bg-[#ECFDF5] text-[#047857] border-l-4 border-[#10B981] font-semibold shadow-xs"
                      : "text-[#44403C] hover:bg-[#FFF7ED] hover:text-[#C2410C] border-l-4 border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#10B981]" : "text-[#57534E]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Division Summary Card */}
      <div className="mt-6 rounded-xl border border-[#D1FAE5] bg-[#FFFFFF] p-3 text-xs space-y-1.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1C1917]">Division Control</span>
          <span className="h-2 w-2 rounded-full bg-[#10B981]" />
        </div>
        <p className="text-[11px] text-[#57534E]">NDLS → CNB · {totalKm} km</p>
        <p className="text-[11px] font-mono text-[#047857]">
          CP-SAT Deterministic Engine
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FFFBF5] text-[#1C1917]">
      {/* Desktop Persistent Sidebar (240px) */}
      <aside className="hidden lg:block w-[240px] shrink-0 bg-[#F3FAF6] border-r border-[#D1FAE5] sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C1917]/35 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[240px] max-w-[80vw] h-full bg-[#F3FAF6] border-r border-[#D1FAE5] shadow-2xl overflow-y-auto">
            <div className="flex justify-end p-2">
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#ECFDF5] hover:text-[#1C1917]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Operations Header Bar */}
        <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur border-b border-[#E7E5E4] px-4 sm:px-6 py-3">
          <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3">
            {/* Mobile Hamburger + Corridor Selector */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-2 text-[#44403C] hover:border-[#FED7AA] hover:text-[#C2410C] transition"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] px-3 py-1.5 text-xs">
                <Train className="h-3.5 w-3.5 text-[#F97316] shrink-0" />
                <select
                  aria-label="Active Corridor"
                  value={activeCorridorId}
                  onChange={(e) => setActiveCorridorId(e.target.value)}
                  className="bg-transparent font-semibold text-[#1C1917] focus:outline-none cursor-pointer"
                >
                  {corridors && corridors.length > 0 ? (
                    corridors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id}: NDLS → CNB · {totalKm} km · {sectionCount} Sections
                      </option>
                    ))
                  ) : (
                    <option value="CORR-01">
                      CORR-01: NDLS → CNB · {totalKm} km · {sectionCount} Sections
                    </option>
                  )}
                </select>
              </div>
            </div>

            {/* Right Controls: Horizon Quick Badge, Health Pill, Guarded Seed DB */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {/* Horizon Quick Switcher */}
              <div
                className="inline-flex items-center gap-1 rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-1"
                title="Planning Horizon"
              >
                <Clock className="h-3.5 w-3.5 text-[#57534E] ml-1.5 mr-0.5" />
                {([7, 14, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setHorizonDays(days)}
                    className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                      horizonDays === days
                        ? "bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]"
                        : "text-[#57534E] hover:text-[#1C1917]"
                    }`}
                  >
                    {days}D
                  </button>
                ))}
              </div>

              {/* Live API & DB Health Pill */}
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-3 py-1.5">
                {healthLoading ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#57534E]" />
                    <span className="font-mono text-[11px] text-[#57534E]">Checking API</span>
                  </>
                ) : health?.status === "ok" ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                    <span className="font-mono text-[11px] font-semibold text-[#047857]">
                      API Online · DB {health.database}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-[#EF4444]" />
                    <span className="font-mono text-[11px] font-semibold text-[#B91C1C]">
                      API Offline
                    </span>
                  </>
                )}
              </div>

              {/* Guarded Seed DB Button */}
              <button
                type="button"
                onClick={() => setSeedModalOpen(true)}
                disabled={seedMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] hover:bg-[#FFEDD5] px-3 py-1.5 font-semibold text-[#C2410C] disabled:opacity-50 transition"
              >
                <Database
                  className={`h-3.5 w-3.5 text-[#F97316] ${
                    seedMutation.isPending ? "animate-spin" : ""
                  }`}
                />
                <span>{seedMutation.isPending ? "Seeding..." : "Seed DB"}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Route Content */}
        <div className="flex-1 relative z-0">{children}</div>
      </div>

      {/* Guarded Seed DB Confirmation Modal */}
      {seedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 backdrop-blur-[2px] p-4">
          <div className="warm-modal w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] flex items-center justify-center shrink-0">
                  <Database className="h-5 w-5 text-[#F97316]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1C1917]">
                    Reset &amp; re-seed CORR-01 data?
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    This replaces existing plans, tasks, and scenarios with deterministic{" "}
                    <span className="font-mono font-semibold text-[#C2410C]">{horizonDays}-day</span>{" "}
                    CORR-01 data (8 sections, 50 tasks, UP/DOWN trains).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSeedModalOpen(false)}
                className="text-[#57534E] hover:text-[#1C1917]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E7E5E4] text-xs">
              <button
                type="button"
                onClick={() => setSeedModalOpen(false)}
                className="rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-4 py-2 font-medium text-[#44403C] hover:bg-[#FFFBF5] transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => seedMutation.mutate()}
                disabled={seedMutation.isPending}
                className="rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-4 py-2 font-semibold text-white disabled:opacity-50 transition"
              >
                {seedMutation.isPending ? "Re-seeding..." : "Confirm Re-Seed"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
