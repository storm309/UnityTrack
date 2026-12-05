import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PlansPage from "./page";
import { Providers } from "../providers";
import * as apiClient from "@/lib/api-client";
import type { PlanResponse, PlanExplanationsResponse } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  getPlans: vi.fn(),
  getPlan: vi.fn(),
  generatePlan: vi.fn(),
  getCorridors: vi.fn(),
  getPlanExplanations: vi.fn(),
  getSections: vi.fn(),
  getTrains: vi.fn(),
}));

const mockPlanResponse: PlanResponse = {
  id: "PLAN-001",
  name: "Master 7-Day Plan",
  status: "OPTIMAL",
  created_at: "2026-11-02T10:00:00",
  metrics: {
    total_blocks: 42,
    total_disruption_minutes: 6495,
    tasks_scheduled: 50,
    delayed_tasks_count: 0,
    solve_time_seconds: 2.5,
    objective_value: 12000,
  },
  comparison: {
    baseline_blocks: 50,
    optimized_blocks: 42,
    block_reduction_count: 8,
    block_reduction_pct: 16.0,
    baseline_disruption_min: 8200,
    optimized_disruption_min: 6495,
    disruption_savings_min: 1705,
    disruption_savings_pct: 20.8,
  },
  validation: {
    is_valid: true,
    total_violations: 0,
    violations: [],
  },
  planned_blocks: [
    {
      id: "BLK-01",
      section_id: "SEC-01",
      section_name: "Ghaziabad Junction",
      start_min: 120,
      end_min: 300,
      duration_min: 180,
      task_ids: ["TASK-001"],
      departments: ["ENGINEERING"],
      is_cross_departmental: false,
      requires_track_block: true,
      requires_power_off: true,
      tasks: [
        {
          task_id: "TASK-001",
          title: "Track Tamping",
          department: "ENGINEERING",
          section_id: "SEC-01",
          start_min: 120,
          duration_min: 180,
          finish_min: 300,
          is_delayed: false,
          delay_minutes: 0,
          priority_score: 85.5,
        },
      ],
    },
  ],
} as unknown as PlanResponse;

const mockExplanationsResponse: PlanExplanationsResponse = {
  plan_id: "PLAN-001",
  plan_name: "Master 7-Day Plan",
  created_at: "2026-11-02T10:00:00",
  is_llm_polished: false,
  recommendation: {
    headline: "Optimal Multi-Departmental Schedule saves 8 line possession blocks",
    summary: "Schedule achieves 16.0% reduction in line possessions.",
    baseline_blocks: 50,
    optimized_blocks: 42,
    blocks_saved: 8,
    block_reduction_pct: 16.0,
    baseline_disruption_min: 8200,
    optimized_disruption_min: 6495,
    disruption_savings_min: 1705,
    disruption_savings_pct: 20.8,
    cross_departmental_blocks: 6,
    delayed_tasks_count: 0,
    key_tradeoffs: ["Bundle compatible tasks in Section SEC-01"],
    detailed_bullets: ["Zero safety violations confirmed"],
  },
  bundle_explanations: [
    {
      block_id: "BLK-01",
      section_id: "SEC-01",
      section_name: "Ghaziabad Junction",
      start_min: 120,
      end_min: 300,
      duration_min: 180,
      time_window_str: "02:00 to 05:00",
      departments: ["ENGINEERING", "TRD"],
      is_cross_departmental: true,
      task_ids: ["TASK-001", "TASK-002"],
      task_count: 2,
      sum_individual_durations: 300,
      disruption_savings_min: 120,
      power_off_required: true,
      track_block_required: true,
      justification: "Tasks co-located within common maintenance window.",
      safety_compatibility_notes: "Track possession and OHE power-off shared safely.",
    },
  ],
  priority_explanations: [
    {
      task_id: "TASK-001",
      title: "Track Tamping",
      department: "ENGINEERING",
      priority_score: 85.5,
      priority_band: "HIGH",
      criticality: 4,
      defect_severity: 5,
      due_date: "2026-11-05",
      traffic_impact: 0.8,
      top_contributing_factors: [
        {
          factor_name: "criticality",
          display_name: "Asset Criticality",
          weight_pct: 35.0,
          raw_value: 4.0,
          normalized_value: 0.8,
          points_contributed: 28.0,
          explanation: "High importance track asset",
        },
      ],
      summary: "Critical engineering renewal task.",
    },
  ],
  delay_explanations: [],
  numerical_facts: {
    total_blocks: 42,
    tasks_scheduled: 50,
  },
};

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

const mockTrains = [
  {
    id: "TS-0001",
    corridor_id: "CORR-01",
    section_id: "SEC-01",
    train_no: "12004-Shatabdi-D1",
    start_min: 360,
    end_min: 385,
    priority: 1,
    direction: "UP",
  },
];

describe("PlansPage Component", () => {
  it("renders optimizer plan schedule and baseline comparison", async () => {
    vi.mocked(apiClient.getPlans).mockResolvedValueOnce({
      total_plans: 1,
      plans: [
        {
          id: "PLAN-001",
          name: "Master 7-Day Plan",
          status: "OPTIMAL",
          created_at: "2026-11-02T10:00:00",
          total_blocks: 42,
          total_disruption_minutes: 6495,
          tasks_scheduled: 50,
          is_valid: true,
        },
      ],
    });

    vi.mocked(apiClient.getPlan).mockResolvedValueOnce(mockPlanResponse);
    vi.mocked(apiClient.getCorridors).mockResolvedValueOnce([
      { id: "CORR-01", name: "Northern Corridor" },
    ]);
    vi.mocked(apiClient.getSections).mockResolvedValueOnce(mockSections);
    vi.mocked(apiClient.getTrains).mockResolvedValueOnce(mockTrains);

    render(
      <Providers>
        <PlansPage />
      </Providers>
    );

    expect(screen.getByText("Constraint Optimizer Schedules")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("PLAN-001")).toBeInTheDocument();
      expect(screen.getByText("8 blocks")).toBeInTheDocument();
      expect(screen.getByText("1705 min")).toBeInTheDocument();
    });
  });

  it("renders Section 7 Gantt timeline with time ticks, sections, and block inspection", async () => {
    vi.mocked(apiClient.getPlans).mockResolvedValueOnce({
      total_plans: 1,
      plans: [
        {
          id: "PLAN-001",
          name: "Master 7-Day Plan",
          status: "OPTIMAL",
          created_at: "2026-11-02T10:00:00",
          total_blocks: 42,
          total_disruption_minutes: 6495,
          tasks_scheduled: 50,
          is_valid: true,
        },
      ],
    });

    vi.mocked(apiClient.getPlan).mockResolvedValueOnce(mockPlanResponse);
    vi.mocked(apiClient.getCorridors).mockResolvedValueOnce([
      { id: "CORR-01", name: "Northern Corridor" },
    ]);
    vi.mocked(apiClient.getSections).mockResolvedValueOnce(mockSections);
    vi.mocked(apiClient.getTrains).mockResolvedValueOnce(mockTrains);

    render(
      <Providers>
        <PlansPage />
      </Providers>
    );

    await waitFor(() => {
      expect(
        screen.getByText("Corridor Time-Space Gantt Diagram (Section 7)")
      ).toBeInTheDocument();
      expect(screen.getByText("Day 1")).toBeInTheDocument();
      expect(screen.getByText("00:00")).toBeInTheDocument();
      expect(screen.getByText("12:00")).toBeInTheDocument();
      expect(screen.getByText("24:00")).toBeInTheDocument();
    });

    // Verify maintenance block bar is rendered
    const blockButton = screen.getByTitle(/Click to inspect block BLK-01/i);
    expect(blockButton).toBeInTheDocument();

    // Click block to open Inspector Popover
    fireEvent.click(blockButton);

    await waitFor(() => {
      expect(screen.getByText("Assigned Maintenance Tasks (1)")).toBeInTheDocument();
      expect(screen.getByText("180 minutes")).toBeInTheDocument();
      expect(screen.getByText("Track Tamping")).toBeInTheDocument();
    });
  });

  it("opens Section 6 explanation drawer when Explain button is clicked", async () => {
    vi.mocked(apiClient.getPlans).mockResolvedValueOnce({
      total_plans: 1,
      plans: [
        {
          id: "PLAN-001",
          name: "Master 7-Day Plan",
          status: "OPTIMAL",
          created_at: "2026-11-02T10:00:00",
          total_blocks: 42,
          total_disruption_minutes: 6495,
          tasks_scheduled: 50,
          is_valid: true,
        },
      ],
    });

    vi.mocked(apiClient.getPlan).mockResolvedValueOnce(mockPlanResponse);
    vi.mocked(apiClient.getCorridors).mockResolvedValueOnce([
      { id: "CORR-01", name: "Northern Corridor" },
    ]);
    vi.mocked(apiClient.getSections).mockResolvedValueOnce(mockSections);
    vi.mocked(apiClient.getTrains).mockResolvedValueOnce(mockTrains);
    vi.mocked(apiClient.getPlanExplanations).mockResolvedValueOnce(mockExplanationsResponse);

    render(
      <Providers>
        <PlansPage />
      </Providers>
    );

    // Wait for the plan to load and the Explain button to appear
    await waitFor(() => {
      expect(screen.getByText("Explain This Plan")).toBeInTheDocument();
    });

    // Click "Explain This Plan"
    fireEvent.click(screen.getByText("Explain This Plan"));

    // Verify explanation drawer content
    await waitFor(() => {
      expect(screen.getByText("Plan Explainability & Rationale")).toBeInTheDocument();
      expect(
        screen.getByText("Optimal Multi-Departmental Schedule saves 8 line possession blocks")
      ).toBeInTheDocument();
      expect(screen.getByText("Deterministic & Traceable")).toBeInTheDocument();
    });
  });
});
