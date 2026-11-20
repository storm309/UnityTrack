import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import ReplanPage from "./page";
import { Providers } from "../providers";
import * as apiClient from "@/lib/api-client";
import type { ScenarioDetailResponse } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  runScenario: vi.fn(),
  getSections: vi.fn(),
}));

const mockSections = [
  {
    id: "SEC-01",
    name: "Ghaziabad Junction",
    corridor_id: "CORR-01",
    km_start: 0,
    km_end: 18.5,
    order_index: 1,
  },
  {
    id: "SEC-02",
    name: "Maripat - Dadri",
    corridor_id: "CORR-01",
    km_start: 18.5,
    km_end: 40.5,
    order_index: 2,
  },
];

const mockScenarioResponse: ScenarioDetailResponse = {
  id: "SCEN-EMG01",
  name: "Emergency Replan: Broken Rail on SEC-02",
  description: "Rapid incident response replanning.",
  created_at: "2026-11-20T10:00:00",
  plan_id: "PLAN-EMG01",
  blocks_count: 43,
  params: {
    add_tasks: [],
    restrict_sections: [],
    deadline_overrides: {},
    capacity_overrides: {},
    add_train_slots: [],
    remove_train_slot_ids: [],
  },
  metrics: {
    status: "FEASIBLE",
    solve_time_seconds: 1.45,
    total_blocks: 43,
    total_disruption_minutes: 6540,
    cross_departmental_blocks: 6,
    tasks_scheduled: 51,
    total_tasks_count: 51,
    delayed_tasks: 2,
    high_priority_delays: 0,
    total_delay_minutes: 45,
    composite_penalty_score: 310.5,
    delayed_task_details: [
      {
        task_id: "TASK-042",
        department: "ENGINEERING",
        title: "Track Circuit Periodic Overhaul",
        priority_score: 54.0,
        deadline: 1440,
        finish_min: 1470,
        delay_minutes: 30,
        is_high_priority: false,
      },
      {
        task_id: "TASK-048",
        department: "SNT",
        title: "Axle Counter Terminal Check",
        priority_score: 48.0,
        deadline: 1440,
        finish_min: 1455,
        delay_minutes: 15,
        is_high_priority: false,
      },
    ],
  },
};

describe("ReplanPage Component (Section 8)", () => {
  it("renders incident presets and form inputs", async () => {
    vi.mocked(apiClient.getSections).mockResolvedValueOnce(mockSections);

    render(
      <Providers>
        <ReplanPage />
      </Providers>
    );

    expect(screen.getByText("Emergency Incident Replanning Wizard")).toBeInTheDocument();
    expect(screen.getByText("Broken Rail / Ultrasonic Flaw")).toBeInTheDocument();
    expect(screen.getByText("OHE Catenary Wire Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Signal Interlocking / Point Machine Failure")).toBeInTheDocument();
    expect(screen.getByText("Flash Flood / Monsoon Ballast Washout")).toBeInTheDocument();
    expect(screen.getByText("Re-Optimize Corridor (CP-SAT)")).toBeInTheDocument();
  });

  it("submits emergency replanning and displays differential comparison", async () => {
    vi.mocked(apiClient.getSections).mockResolvedValueOnce(mockSections);
    vi.mocked(apiClient.runScenario).mockResolvedValueOnce(mockScenarioResponse);

    render(
      <Providers>
        <ReplanPage />
      </Providers>
    );

    // Select OHE Breakdown preset
    fireEvent.click(screen.getByText("OHE Catenary Wire Breakdown"));

    // Click Re-Optimize Corridor
    const submitBtn = screen.getByText("Re-Optimize Corridor (CP-SAT)");
    fireEvent.click(submitBtn);

    // Verify differential results display
    await waitFor(() => {
      expect(screen.getByText("Emergency Replanning Complete & Validated")).toBeInTheDocument();
      expect(screen.getByText("2 tasks deferred")).toBeInTheDocument();
      expect(screen.getByText("+45 min delay")).toBeInTheDocument();
      expect(screen.getByText("0 (100% Safe)")).toBeInTheDocument();
      expect(screen.getByText("TASK-042")).toBeInTheDocument();
      expect(screen.getByText("TASK-048")).toBeInTheDocument();
    });

    // Verify api called with <5s timeout
    expect(apiClient.runScenario).toHaveBeenCalledWith(
      expect.objectContaining({
        time_limit_seconds: 5.0,
      })
    );
  });
});
