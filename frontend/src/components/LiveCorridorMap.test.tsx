import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { LiveCorridorMap } from "./LiveCorridorMap";
import { Providers } from "@/app/providers";
import * as apiClient from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  getCorridorLiveState: vi.fn(),
  getTrains: vi.fn(),
  getPlan: vi.fn(),
  getPlanExplanations: vi.fn(),
}));

const MOCK_RUSH_STATE: apiClient.CorridorLiveStateResponse = {
  corridor_id: "CORR-01",
  corridor_name: "Northern Corridor (New Delhi - Kanpur Central)",
  minute: 1665,
  horizon_minutes: 10080,
  plan_id: "PLAN-001",
  plan_name: "Master Corridor Plan",
  total_length_km: 440.0,
  sections: [
    { id: "SEC-01", name: "New Delhi - Ghaziabad", km_start: 0, km_end: 25.6, order_index: 0 },
    { id: "SEC-02", name: "Ghaziabad - Aligarh", km_start: 25.6, km_end: 131.0, order_index: 1 },
  ],
  active_trains: [
    {
      slot_id: "TS-01",
      train_no: "12004-Shatabdi-D1",
      train_name: "12004 Shatabdi",
      train_class: "Shatabdi Exp",
      priority: 1,
      direction: "UP",
      section_id: "SEC-02",
      section_name: "Ghaziabad - Aligarh",
      km_position: 78.3,
      route_progress_pct: 17.8,
      slot_start_min: 1650,
      slot_end_min: 1680,
      next_block_id: "BLK-02",
      next_block_start_min: 1695,
      next_block_end_min: 1785,
      headway_clearance_min: 15,
      compatibility_status: "COMPATIBLE",
      compatibility_reason: "Headway clearance 15m before BLK-02; all checks passed",
      efficiency_score: 100,
    },
    {
      slot_id: "TS-02",
      train_no: "22436-VandeBharat-D1",
      train_name: "22436 VandeBharat",
      train_class: "Vande Bharat",
      priority: 1,
      direction: "DOWN",
      section_id: "SEC-01",
      section_name: "New Delhi - Ghaziabad",
      km_position: 0.0,
      route_progress_pct: 100.0,
      slot_start_min: 1655,
      slot_end_min: 1675,
      next_block_id: "BLK-01",
      next_block_start_min: 1683,
      next_block_end_min: 1775,
      headway_clearance_min: 8,
      compatibility_status: "CAUTION",
      compatibility_reason: "Tight headway clearance (8m < 15m) before BLK-01",
      efficiency_score: 77.6,
    },
  ],
  active_blocks: [
    {
      id: "BLK-01",
      section_id: "SEC-01",
      section_name: "New Delhi - Ghaziabad",
      direction: "DOWN",
      km_start: 0,
      km_end: 25.6,
      start_min: 1650,
      end_min: 1770,
      duration_min: 120,
      is_active_now: true,
      starts_in_min: 0,
      departments: ["ENGINEERING", "TRACTION"],
      department_tag: "BUNDLED",
      is_cross_departmental: true,
      task_ids: ["TASK-005"],
      requires_power_off: true,
      requires_track_block: true,
      requires_snt_disconnection: false,
      safety_compatible: true,
      compatibility_badge: "CAUTION",
      reason: "25 kV OHE power isolation active",
    },
  ],
  next_active_block_minute: 1800,
  network_pulse: {
    on_schedule_pct: 100.0,
    headway_compatibility_pct: 50.0,
    active_track_capacity_pct: 18.8,
    active_trains_count: 2,
    active_blocks_count: 1,
    upcoming_blocks_count: 0,
    compatible_trains_count: 1,
    caution_trains_count: 1,
    conflict_trains_count: 0,
  },
  possession_savings_by_section: [
    {
      section_id: "SEC-01",
      section_name: "New Delhi - Ghaziabad",
      siloed_minutes: 210,
      bundled_minutes: 120,
      saved_minutes: 90,
    },
  ],
  availability_trend: [
    { label: "00:00", minute_start: 0, availability_pct: 94.0 },
    { label: "08:00", minute_start: 480, availability_pct: 100.0 },
  ],
};

describe("LiveCorridorMap Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.getCorridorLiveState).mockResolvedValue(MOCK_RUSH_STATE);
    vi.mocked(apiClient.getTrains).mockResolvedValue([]);
    vi.mocked(apiClient.getPlanExplanations).mockResolvedValue({
      plan_id: "PLAN-001",
      plan_name: "Master Corridor Plan",
      created_at: "2026-10-19T00:00:00Z",
      is_llm_polished: false,
      recommendation: {
        headline: "90 minutes saved",
        summary: "Bundled blocks reduced possessions",
        baseline_blocks: 3,
        optimized_blocks: 2,
        blocks_saved: 1,
        block_reduction_pct: 30,
        baseline_disruption_min: 210,
        optimized_disruption_min: 120,
        disruption_savings_min: 90,
        disruption_savings_pct: 30,
        cross_departmental_blocks: 1,
        delayed_tasks_count: 0,
        key_tradeoffs: [],
        detailed_bullets: [],
      },
      bundle_explanations: [],
      priority_explanations: [],
      delay_explanations: [],
      numerical_facts: { tasks_scheduled: 1 },
    });
  });

  it("renders dual-track live map, Network Pulse, KPI stack, and Manifest Table with Trains | Active Blocks toggle", async () => {
    render(
      <Providers>
        <LiveCorridorMap corridorId="CORR-01" />
      </Providers>
    );

    await waitFor(() => {
      expect(screen.getByText("12004 Shatabdi")).toBeInTheDocument();
      expect(screen.getByText("22436 VandeBharat")).toBeInTheDocument();
    });

    // Completed 100% train renders Arrived label
    expect(screen.getByText("Arrived")).toBeInTheDocument();

    // Floating Network Pulse + Rebalanced KPI Cards
    expect(screen.getByText("Network Pulse")).toBeInTheDocument();
    expect(screen.getByText("Block Efficiency & Possession Savings")).toBeInTheDocument();
    expect(screen.getByText("90m saved vs. siloed baseline")).toBeInTheDocument();
    expect(screen.getByText("Corridor Track Availability")).toBeInTheDocument();

    // Switch Manifest Table to Active Blocks view
    fireEvent.click(screen.getByRole("button", { name: /Active Blocks/i }));
    await waitFor(() => {
      expect(screen.getByText("BLK-01")).toBeInTheDocument();
      expect(screen.getByText("25kV OHE OFF")).toBeInTheDocument();
    });

    // Switch to Day 1 and jump to Peak Rush (08:00 = minute 480)
    fireEvent.click(screen.getByRole("button", { name: "D1" }));
    fireEvent.click(screen.getByRole("button", { name: "Peak Rush (08:00)" }));
    await waitFor(() => {
      expect(apiClient.getCorridorLiveState).toHaveBeenCalledWith("CORR-01", {
        minute: 480,
        planId: undefined,
      });
    });
  });
});
