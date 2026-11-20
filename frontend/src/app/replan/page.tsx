"use client";

import { PageHeader } from "@/components/PageHeader";
import { EmergencyReplanningWizard } from "@/components/EmergencyReplanningWizard";

export default function ReplanPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <PageHeader
        title="Emergency Incident Replanning Wizard"
        badge="Section 8"
        description="Fast operational incident response (<5s): inject emergency tasks (broken rail, OHE wire parting, signal breakdown, monsoon waterlogging), enforce track blocks, and re-optimize corridor schedules with CP-SAT"
      />

      <EmergencyReplanningWizard isEmbedded />
    </main>
  );
}
