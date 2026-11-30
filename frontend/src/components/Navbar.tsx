"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getHealth, triggerSeed } from "@/lib/api-client";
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
} from "lucide-react";
import { useState } from "react";

const navItems = [
  { href: "/", label: "Dashboard", icon: Activity },
  { href: "/corridors", label: "Corridors", icon: Train },
  { href: "/tasks", label: "Tasks", icon: Wrench },
  { href: "/priority", label: "Priority", icon: Sliders },
  { href: "/bundles", label: "Bundling", icon: Layers },
  { href: "/plans", label: "Optimizer Plans", icon: Calendar },
  { href: "/scenarios", label: "What-If Scenarios", icon: GitBranch },
  { href: "/replan", label: "Emergency Replan", icon: AlertTriangle },
];

export function Navbar() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  const { data: health, isLoading: healthLoading } = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    refetchInterval: 15000,
  });

  const seedMutation = useMutation({
    mutationFn: () => triggerSeed(42, true),
    onSuccess: (data) => {
      queryClient.invalidateQueries();
      const count = Object.values(data.records || {}).reduce((a, b) => a + b, 0);
      setSeedNotice(`Database re-seeded! (${count} records initialized)`);
      setTimeout(() => setSeedNotice(null), 4000);
    },
    onError: (err: Error) => {
      setSeedNotice(`Seed failed: ${err.message}`);
      setTimeout(() => setSeedNotice(null), 4000);
    },
  });

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-slate-950/55 backdrop-blur-2xl shadow-[0_4px_30px_rgba(0,0,0,0.4)]">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center space-x-5">
          <Link href="/" className="flex items-center space-x-3 group shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/30 to-cyan-500/20 text-cyan-300 border border-white/15 shadow-[0_0_20px_rgba(56,189,248,0.2)] group-hover:shadow-[0_0_28px_rgba(56,189,248,0.35)] transition">
              <Train className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg tracking-tight text-white">UnityTrack</span>
                <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 border border-cyan-400/25 backdrop-blur-md">
                  IR-Decision
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Indian Railways Maintenance Intelligence
              </p>
            </div>
          </Link>

          {/* Navigation links */}
          <nav className="hidden xl:flex items-center space-x-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1 backdrop-blur-md">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center space-x-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-blue-500/25 to-cyan-500/20 text-cyan-200 border border-cyan-400/30 shadow-[0_0_16px_rgba(56,189,248,0.18)]"
                      : "text-slate-300 hover:bg-white/[0.06] hover:text-white border border-transparent"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Action Controls & Health Status */}
        <div className="flex items-center space-x-2.5">
          {seedNotice && (
            <span className="text-xs text-emerald-300 font-mono hidden md:inline rounded-full bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1 backdrop-blur-md">
              {seedNotice}
            </span>
          )}

          <button
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending}
            title="Seed Synthetic Database (50 tasks across 3 departments)"
            className="inline-flex items-center space-x-1.5 rounded-xl bg-white/[0.05] border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.1] hover:border-white/20 disabled:opacity-50 backdrop-blur-md transition"
          >
            <Database
              className={`h-3.5 w-3.5 text-amber-400 ${seedMutation.isPending ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">
              {seedMutation.isPending ? "Seeding..." : "Seed DB"}
            </span>
          </button>

          {/* Live Status indicator */}
          <div className="flex items-center space-x-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs backdrop-blur-md">
            {healthLoading ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-slate-400" />
            ) : health?.status === "ok" ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 hidden sm:block" />
                <span className="font-mono text-emerald-300 text-[11px] hidden sm:inline">
                  API Online
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                <span className="font-mono text-rose-300 text-[11px] hidden sm:inline">
                  API Offline
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tablet/Mobile nav bar */}
      <div className="flex xl:hidden overflow-x-auto border-t border-white/[0.06] px-3 py-2 space-x-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex shrink-0 items-center space-x-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                isActive
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                  : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon className="h-3 w-3" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </header>
  );
}
