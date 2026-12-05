"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  getHealth,
  getCorridors,
  getTasks,
  getCandidateBundles,
  getPlans,
  getScenarios,
} from "@/lib/api-client";
import { EmptyDbPrompt } from "@/components/EmptyDbPrompt";
import { LiveCorridorMap } from "@/components/LiveCorridorMap";
import { useToast } from "@/components/ToastProvider";
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Train,
  Shield,
  Wrench,
  Zap,
  ArrowRight,
  Layers,
  Sliders,
  Calendar,
  GitBranch,
} from "lucide-react";

export default function HomePage() {
  const { activeCorridorId } = useToast();
  const { data, error, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    refetchInterval: 10000,
  });

  const { data: corridors } = useQuery({
    queryKey: ["corridors"],
    queryFn: () => getCorridors(),
  });

  const { data: tasks } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => getTasks(),
  });

  const { data: bundles } = useQuery({
    queryKey: ["bundles"],
    queryFn: () => getCandidateBundles(),
  });

  const { data: plans } = useQuery({
    queryKey: ["plans"],
    queryFn: () => getPlans(),
  });

  const { data: scenarios } = useQuery({
    queryKey: ["scenarios"],
    queryFn: () => getScenarios(),
  });

  const engTasksCount = tasks?.filter((t) => t.department === "ENGINEERING").length ?? 0;
  const trdTasksCount = tasks?.filter((t) => t.department === "TRACTION").length ?? 0;
  const sntTasksCount = tasks?.filter((t) => t.department === "SNT").length ?? 0;

  const isDatabaseEmpty =
    (corridors !== undefined && corridors.length === 0) ||
    (tasks !== undefined && tasks.length === 0);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="warm-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-[#F97316]">
        <div className="flex items-center space-x-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
            <Train className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#1C1917] flex items-center gap-2.5">
              UnityTrack
              <span className="text-xs font-semibold px-3 py-0.5 rounded-full bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                Section 0
              </span>
            </h1>
            <p className="text-sm text-[#57534E] mt-0.5">
              Decision-Support Platform for Indian Railways Maintenance Planning
            </p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFFFF] border border-[#E7E5E4] text-sm font-medium text-[#1C1917] hover:border-[#FED7AA] hover:bg-[#FFF7ED] disabled:opacity-50 transition"
        >
          <RefreshCw className={`h-4 w-4 text-[#F97316] ${isFetching ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {/* Empty DB Prompt */}
      {isDatabaseEmpty && (
        <EmptyDbPrompt
          title="CORR-01 Database Not Seeded Yet"
          description="Initialize Northern Corridor (NDLS → CNB) sections, 50 departmental maintenance tasks, and UP/DOWN train timetable slots."
        />
      )}

      {/* System Health Card */}
      <div className="warm-panel rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#10B981]" />
            Backend Connection &amp; Health Contract
          </h2>
          <div className="text-xs text-[#57534E] font-mono bg-[#FFFBF5] px-2.5 py-1 rounded-lg border border-[#E7E5E4]">
            Endpoint: GET /health
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-3 py-6 text-[#57534E]">
            <RefreshCw className="h-5 w-5 animate-spin text-[#10B981]" />
            <span>Checking backend API status via generated OpenAPI client...</span>
          </div>
        ) : error ? (
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-[#B91C1C] flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#EF4444] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Backend Unreachable or Health Check Failed</p>
              <p className="text-sm mt-1">{(error as Error).message}</p>
              <p className="text-xs text-[#57534E] mt-2">
                Verify backend service is running on <code>http://localhost:8000</code>.
              </p>
            </div>
          </div>
        ) : data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5] p-4">
              <span className="text-xs font-medium text-[#047857]">API Status</span>
              <div className="mt-2 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
                <span className="font-bold text-[#1C1917] uppercase text-sm tracking-wide">
                  {data.status}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-4">
              <span className="text-xs font-medium text-[#57534E]">Database</span>
              <div className="mt-2 flex items-center gap-2">
                {data.database === "healthy" ? (
                  <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-[#F97316]" />
                )}
                <span className="font-bold text-[#1C1917] capitalize text-sm">
                  {data.database}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-4">
              <span className="text-xs font-medium text-[#57534E]">Environment</span>
              <div className="mt-2 text-sm font-semibold text-[#1C1917] capitalize">
                {data.environment}
              </div>
            </div>

            <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
              <span className="text-xs font-medium text-[#C2410C]">API Version</span>
              <div className="mt-2 text-sm font-semibold text-[#1C1917] font-mono">
                v{data.version}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Cross-Department Operational Metrics Summary (Sections 1-5) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="warm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#57534E] text-xs">
            <span>Corridors Active</span>
            <Train className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1C1917] font-mono">
            {corridors?.length ?? 1}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">High-density routes configured</p>
        </div>

        <div className="warm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#57534E] text-xs">
            <span>Pending Tasks</span>
            <Wrench className="h-4 w-4 text-[#F97316]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1C1917] font-mono">
            {tasks?.length ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E] font-mono">
            ENG: {engTasksCount} | TRD: {trdTasksCount} | SNT: {sntTasksCount}
          </p>
        </div>

        <div className="warm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#57534E] text-xs">
            <span>Bundles Formed</span>
            <Layers className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#047857] font-mono">
            {bundles?.total_candidates ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">Cross-department co-locations</p>
        </div>

        <div className="warm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#57534E] text-xs">
            <span>Optimizer Plans</span>
            <Calendar className="h-4 w-4 text-[#F97316]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#C2410C] font-mono">
            {plans?.total_plans ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">
            {scenarios?.length ?? 0} What-If scenarios
          </p>
        </div>
      </div>

      {/* Live Train Running Map & Compatibility Tracker (Command Overview) */}
      <LiveCorridorMap corridorId={activeCorridorId} compact />

      {/* Unified Platform Modules */}
      <div>
        <h2 className="text-lg font-semibold text-[#1C1917] mb-4">
          Operations &amp; Intelligence Modules
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link href="/corridors" className="group warm-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#047857] border border-[#D1FAE5]">
                <Train className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-[#57534E]">Section 1</span>
            </div>
            <h3 className="font-semibold text-[#1C1917] flex items-center gap-1.5 group-hover:text-[#047857] transition">
              Corridors &amp; Timetables
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
              Explore track sections, electrified lines, maintenance windows, and UP/DOWN train slots.
            </p>
          </Link>

          <Link href="/tasks" className="group warm-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                <Wrench className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-[#57534E]">Section 1</span>
            </div>
            <h3 className="font-semibold text-[#1C1917] flex items-center gap-1.5 group-hover:text-[#C2410C] transition">
              Maintenance Task Register
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
              Unified cross-departmental task register for Engineering, TRD, and S&amp;T maintenance items.
            </p>
          </Link>

          <Link href="/priority" className="group warm-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                <Sliders className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-[#57534E]">Section 2</span>
            </div>
            <h3 className="font-semibold text-[#1C1917] flex items-center gap-1.5 group-hover:text-[#C2410C] transition">
              Priority Scoring Engine
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
              Interactive weight tuning for Criticality, Defect Severity, Overdue Ratio, and Traffic Impact.
            </p>
          </Link>

          <Link href="/bundles" className="group warm-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#047857] border border-[#D1FAE5]">
                <Layers className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-[#57534E]">Section 3</span>
            </div>
            <h3 className="font-semibold text-[#1C1917] flex items-center gap-1.5 group-hover:text-[#047857] transition">
              Task Bundling &amp; Compatibility
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
              Cross-department bundling studio &amp; interactive pairwise task compatibility testing matrix.
            </p>
          </Link>

          <Link href="/plans" className="group warm-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#047857] border border-[#D1FAE5]">
                <Calendar className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-[#57534E]">Section 4</span>
            </div>
            <h3 className="font-semibold text-[#1C1917] flex items-center gap-1.5 group-hover:text-[#047857] transition">
              Constraint Optimizer Plans
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
              Google OR-Tools CP-SAT scheduling engine with scheduled block breakdown &amp; silo baseline deltas.
            </p>
          </Link>

          <Link href="/scenarios" className="group warm-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                <GitBranch className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-[#57534E]">Section 5</span>
            </div>
            <h3 className="font-semibold text-[#1C1917] flex items-center gap-1.5 group-hover:text-[#C2410C] transition">
              What-If Scenario Simulator
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
              Multi-scenario comparison matrix: adjust crew bottlenecks, traffic surges, and weather delays.
            </p>
          </Link>
        </div>
      </div>

      {/* Railway Maintenance Departments Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="warm-card rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-xl bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
              <Wrench className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-[#1C1917]">Engineering (ENG)</h3>
          </div>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Track renewal, deep screening, tamping, weld repairs. Requires exclusive track block.
          </p>
        </div>

        <div className="warm-card rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-xl bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74]">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-[#1C1917]">Traction (TRD)</h3>
          </div>
          <p className="text-xs text-[#57534E] leading-relaxed">
            OHE maintenance, contact wire replacement, insulator washing. Requires power block.
          </p>
        </div>

        <div className="warm-card rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-xl bg-[#ECFDF5] text-[#047857] border border-[#D1FAE5]">
              <Shield className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-[#1C1917]">Signal &amp; Telecom (SNT)</h3>
          </div>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Point machines, track circuits, axle counters, signals. Frequently co-locatable with TRD.
          </p>
        </div>
      </div>

      <div className="text-center text-xs text-[#57534E] pb-2">
        UnityTrack Monorepo: FastAPI + CP-SAT Optimizer • Next.js App Router • Strict OpenAPI Contract
      </div>
    </main>
  );
}
