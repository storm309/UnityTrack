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
  ShieldAlert,
} from "lucide-react";

export default function HomePage() {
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
  const trdTasksCount = tasks?.filter((t) => t.department === "TRD").length ?? 0;
  const sntTasksCount = tasks?.filter((t) => t.department === "SNT").length ?? 0;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/30 to-cyan-500/20 text-cyan-300 border border-white/15 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
            <Train className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
              UnityTrack
              <span className="text-xs font-semibold px-3 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 backdrop-blur-md">
                Section 0
              </span>
            </h1>
            <p className="text-sm text-slate-300/80 mt-0.5">
              Decision-Support Platform for Indian Railways Maintenance Planning
            </p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-sm font-medium text-slate-100 hover:bg-white/[0.12] disabled:opacity-50 backdrop-blur-md transition-all"
        >
          <RefreshCw className={`h-4 w-4 text-cyan-300 ${isFetching ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {/* System Health Card */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-400" />
            Backend Connection & Health Contract
          </h2>
          <div className="text-xs text-slate-400 font-mono rounded-lg bg-white/[0.04] px-2.5 py-1 border border-white/[0.08]">
            Endpoint: GET /health
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-3 py-6 text-slate-300">
            <RefreshCw className="h-5 w-5 animate-spin text-cyan-400" />
            <span>Checking backend API status via generated OpenAPI client...</span>
          </div>
        ) : error ? (
          <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 backdrop-blur-md p-4 text-rose-200 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Backend Unreachable or Health Check Failed</p>
              <p className="text-sm text-rose-200/80 mt-1">{(error as Error).message}</p>
              <p className="text-xs text-slate-300 mt-2">
                Verify backend service is running on <code>http://localhost:8000</code>.
              </p>
            </div>
          </div>
        ) : data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400">API Status</span>
              <div className="mt-2 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <span className="font-bold text-slate-100 uppercase text-sm tracking-wide">
                  {data.status}
                </span>
              </div>
            </div>

            <div className="glass-card rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400">Database</span>
              <div className="mt-2 flex items-center gap-2">
                {data.database === "healthy" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-400" />
                )}
                <span className="font-bold text-slate-100 capitalize text-sm">
                  {data.database}
                </span>
              </div>
            </div>

            <div className="glass-card rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400">Environment</span>
              <div className="mt-2 text-sm font-semibold text-slate-100">
                {data.environment}
              </div>
            </div>

            <div className="glass-card rounded-xl p-4">
              <span className="text-xs font-medium text-slate-400">API Version</span>
              <div className="mt-2 text-sm font-semibold text-cyan-300 font-mono">
                v{data.version}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Cross-Department Operational Metrics Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-300 text-xs">
            <span>Corridors Active</span>
            <div className="p-1.5 rounded-lg bg-blue-500/15 text-blue-300 border border-blue-400/20">
              <Train className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-white font-mono">
            {corridors?.length ?? 1}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">High-density routes configured</p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-300 text-xs">
            <span>Pending Tasks</span>
            <div className="p-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-400/20">
              <Wrench className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-white font-mono">{tasks?.length ?? 0}</div>
          <p className="mt-1 text-[11px] text-slate-400">
            ENG: {engTasksCount} | TRD: {trdTasksCount} | SNT: {sntTasksCount}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-300 text-xs">
            <span>Bundles Formed</span>
            <div className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-400/20">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-white font-mono">
            {bundles?.total_candidates ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Cross-department co-locations</p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-300 text-xs">
            <span>Optimizer Plans</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/20">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-white font-mono">
            {plans?.total_plans ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {scenarios?.length ?? 0} What-If scenarios
          </p>
        </div>
      </div>

      {/* Unified Platform Modules */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span>Operations & Intelligence Modules</span>
          <span className="text-xs font-normal text-slate-400">(Sections 1 – 8)</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link href="/corridors" className="group glass-card rounded-2xl p-5 block">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-300 border border-blue-400/25 group-hover:scale-105 transition">
                <Train className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-slate-400">Section 1</span>
            </div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-blue-300 transition">
              Corridors & Timetables
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Explore track sections, electrified lines, maintenance windows, and timetable train slots.
            </p>
          </Link>

          <Link href="/tasks" className="group glass-card rounded-2xl p-5 block">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-400/25 group-hover:scale-105 transition">
                <Wrench className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-slate-400">Section 1</span>
            </div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-amber-300 transition">
              Maintenance Task Register
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Unified cross-departmental task register for Engineering, TRD, and S&T maintenance items.
            </p>
          </Link>

          <Link href="/priority" className="group glass-card rounded-2xl p-5 block">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-300 border border-purple-400/25 group-hover:scale-105 transition">
                <Sliders className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-slate-400">Section 2</span>
            </div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-purple-300 transition">
              Priority Scoring Engine
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Interactive weight tuning for Criticality, Defect Severity, Overdue Ratio, and Traffic Impact.
            </p>
          </Link>

          <Link href="/bundles" className="group glass-card rounded-2xl p-5 block">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-400/25 group-hover:scale-105 transition">
                <Layers className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-slate-400">Section 3</span>
            </div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-indigo-300 transition">
              Task Bundling & Compatibility
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Cross-department bundling studio & interactive pairwise task compatibility testing matrix.
            </p>
          </Link>

          <Link href="/plans" className="group glass-card rounded-2xl p-5 block">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 group-hover:scale-105 transition">
                <Calendar className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-slate-400">Sections 4, 6 & 7</span>
            </div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-emerald-300 transition">
              Optimizer Plans, Gantt & AI Explain
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              CP-SAT schedules, corridor Time-Space Gantt timeline, and explainability rationale drawer.
            </p>
          </Link>

          <Link href="/scenarios" className="group glass-card rounded-2xl p-5 block">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/25 group-hover:scale-105 transition">
                <GitBranch className="h-5 w-5" />
              </div>
              <span className="text-xs font-mono text-slate-400">Section 5</span>
            </div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-cyan-300 transition">
              What-If Scenario Simulator
              <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Multi-scenario comparison matrix: adjust crew bottlenecks, traffic surges, and weather delays.
            </p>
          </Link>

          <Link href="/replan" className="group glass-card rounded-2xl p-5 block md:col-span-2 lg:col-span-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-400/25 group-hover:scale-105 transition">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-100 flex items-center gap-1.5 group-hover:text-rose-300 transition">
                    Emergency Incident Replanning Wizard
                    <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Fast (&lt;5s) incident response for broken rails, OHE wire breakdowns, signal failures &amp; monsoon washouts.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-rose-300/80 rounded-full bg-rose-500/10 border border-rose-400/25 px-3 py-1 self-start sm:self-center">
                Section 8
              </span>
            </div>
          </Link>
        </div>
      </div>

      {/* Railway Maintenance Departments Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-400/25">
              <Wrench className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-slate-100">Engineering (ENG)</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Track renewal, deep screening, tamping, weld repairs. Requires exclusive track block.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2.5">
            <div className="p-2 rounded-xl bg-sky-500/15 text-sky-300 border border-sky-400/25">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-slate-100">Traction (TRD)</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            OHE maintenance, contact wire replacement, insulator washing. Requires power block.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
              <Shield className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-slate-100">Signal &amp; Telecom (SNT)</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Point machines, track circuits, axle counters, signals. Frequently co-locatable with TRD.
          </p>
        </div>
      </div>

      {/* Footer info */}
      <div className="text-center text-xs text-slate-500 pb-4">
        UnityTrack Monorepo: FastAPI + CP-SAT Optimizer • Next.js App Router • Strict OpenAPI Contract
      </div>
    </main>
  );
}
