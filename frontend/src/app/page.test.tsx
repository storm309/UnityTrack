import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import HomePage from "./page";
import { Providers } from "./providers";
import * as apiClient from "@/lib/api-client";

// Mock the API client functions
vi.mock("@/lib/api-client", () => ({
  getHealth: vi.fn(),
  getCorridors: vi.fn(),
  getTasks: vi.fn(),
  getCandidateBundles: vi.fn(),
  getPlans: vi.fn(),
  getScenarios: vi.fn(),
  getCorridorLiveState: vi.fn(),
  getTrains: vi.fn(),
  getPlan: vi.fn(),
  getPlanExplanations: vi.fn(),
  triggerSeed: vi.fn(),
}));

describe("HomePage Component", () => {
  it("renders loading state initially and then shows health status", async () => {
    vi.mocked(apiClient.getHealth).mockResolvedValueOnce({
      status: "ok",
      environment: "test",
      version: "0.1.0",
      database: "healthy",
    });
    vi.mocked(apiClient.getCorridors).mockResolvedValue([]);
    vi.mocked(apiClient.getTasks).mockResolvedValue([]);
    vi.mocked(apiClient.getCandidateBundles).mockResolvedValue({
      total_candidates: 0,
      cross_departmental_count: 0,
      total_potential_savings_min: 0,
      candidates: [],
    });
    vi.mocked(apiClient.getPlans).mockResolvedValue({ total_plans: 0, plans: [] });
    vi.mocked(apiClient.getScenarios).mockResolvedValue([]);
    vi.mocked(apiClient.getCorridorLiveState).mockResolvedValue({
      corridor_id: "CORR-01",
      corridor_name: "Northern Corridor",
      minute: 1665,
      horizon_minutes: 10080,
      plan_id: null,
      plan_name: null,
      total_length_km: 440,
      sections: [],
      active_trains: [],
      active_blocks: [],
      next_active_block_minute: null,
      network_pulse: {
        on_schedule_pct: 100,
        headway_compatibility_pct: 100,
        active_track_capacity_pct: 0,
        active_trains_count: 0,
        active_blocks_count: 0,
        upcoming_blocks_count: 0,
        compatible_trains_count: 0,
        caution_trains_count: 0,
        conflict_trains_count: 0,
      },
      possession_savings_by_section: [],
      availability_trend: [],
    });

    render(
      <Providers>
        <HomePage />
      </Providers>
    );

    // Check title
    expect(screen.getByText("UnityTrack")).toBeInTheDocument();
    expect(screen.getByText("Section 0")).toBeInTheDocument();

    // Check departments are rendered
    expect(screen.getByText("Engineering (ENG)")).toBeInTheDocument();
    expect(screen.getByText("Traction (TRD)")).toBeInTheDocument();
    expect(screen.getByText("Signal & Telecom (SNT)")).toBeInTheDocument();

    // Wait for health data to display
    await waitFor(() => {
      expect(screen.getByText("healthy")).toBeInTheDocument();
      expect(screen.getByText("test")).toBeInTheDocument();
      expect(screen.getByText("v0.1.0")).toBeInTheDocument();
    });
  });

  it("renders error state when backend is unreachable", async () => {
    vi.mocked(apiClient.getHealth).mockRejectedValueOnce(
      new Error("Network Error: Connection refused")
    );
    vi.mocked(apiClient.getCorridors).mockResolvedValue([]);
    vi.mocked(apiClient.getTasks).mockResolvedValue([]);
    vi.mocked(apiClient.getCandidateBundles).mockResolvedValue({
      total_candidates: 0,
      cross_departmental_count: 0,
      total_potential_savings_min: 0,
      candidates: [],
    });
    vi.mocked(apiClient.getPlans).mockResolvedValue({ total_plans: 0, plans: [] });
    vi.mocked(apiClient.getScenarios).mockResolvedValue([]);
    vi.mocked(apiClient.getCorridorLiveState).mockResolvedValue({
      corridor_id: "CORR-01",
      corridor_name: "Northern Corridor",
      minute: 1665,
      horizon_minutes: 10080,
      plan_id: null,
      plan_name: null,
      total_length_km: 440,
      sections: [],
      active_trains: [],
      active_blocks: [],
      next_active_block_minute: null,
      network_pulse: {
        on_schedule_pct: 100,
        headway_compatibility_pct: 100,
        active_track_capacity_pct: 0,
        active_trains_count: 0,
        active_blocks_count: 0,
        upcoming_blocks_count: 0,
        compatible_trains_count: 0,
        caution_trains_count: 0,
        conflict_trains_count: 0,
      },
      possession_savings_by_section: [],
      availability_trend: [],
    });

    render(
      <Providers>
        <HomePage />
      </Providers>
    );

    await waitFor(() => {
      expect(
        screen.getByText("Backend Unreachable or Health Check Failed")
      ).toBeInTheDocument();
      expect(
        screen.getByText("Network Error: Connection refused")
      ).toBeInTheDocument();
    });
  });
});
