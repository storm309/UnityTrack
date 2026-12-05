"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { triggerSeed } from "@/lib/api-client";
import { useToast } from "@/components/ToastProvider";
import { Database, RefreshCw } from "lucide-react";

interface EmptyDbPromptProps {
  title: string;
  description: string;
}

export function EmptyDbPrompt({ title, description }: EmptyDbPromptProps) {
  const queryClient = useQueryClient();
  const { showToast, horizonDays } = useToast();

  const seedMutation = useMutation({
    mutationFn: () => triggerSeed(42, true, horizonDays),
    onSuccess: (data) => {
      queryClient.invalidateQueries();
      const r = data.records || {};
      showToast({
        type: "success",
        title: "CORR-01 Database Seeded",
        message: `Initialized ${r.sections ?? 8} sections, ${r.tasks ?? 50} tasks, and ${r.train_slots ?? 0} train slots.`,
      });
    },
    onError: (err: Error) => {
      showToast({
        type: "error",
        title: "Failed to Seed Database",
        message: err.message,
      });
    },
  });

  return (
    <div className="rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-[#FFEDD5] border border-[#FDBA74] text-[#C2410C] flex items-center justify-center shrink-0">
          <Database className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#1C1917]">{title}</h3>
          <p className="text-xs text-[#57534E] mt-1">{description}</p>
        </div>
      </div>

      <button
        onClick={() => seedMutation.mutate()}
        disabled={seedMutation.isPending}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition shrink-0"
      >
        {seedMutation.isPending ? (
          <>
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>Seeding CORR-01...</span>
          </>
        ) : (
          <>
            <Database className="h-3.5 w-3.5" />
            <span>Seed CORR-01 Now</span>
          </>
        )}
      </button>
    </div>
  );
}
