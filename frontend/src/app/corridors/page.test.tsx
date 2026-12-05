import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import CorridorsPage from "./page";
import { Providers } from "../providers";
import * as apiClient from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  getCorridors: vi.fn(),
  getCorridor: vi.fn(),
  getSections: vi.fn(),
  getTrains: vi.fn(),
  getWindows: vi.fn(),
  getCorridorLiveState: vi.fn(),
  getPlan: vi.fn(),
  getPlanExplanations: vi.fn(),
  triggerSeed: vi.fn(),
}));

describe("CorridorsPage Component", () => {
  it("renders corridor title and assets correctly", async () => {
    vi.mocked(apiClient.getCorridors).mockResolvedValueOnce([
      { id: "CORR-01", name: "Northern Corridor" },
    ]);
    vi.mocked(apiClient.getCorridor).mockResolvedValueOnce({
      id: "CORR-01",
      name: "Northern Corridor",
      sections: [
        { id: "SEC-01", corridor_id: "CORR-01", name: "New Delhi - Ghaziabad", km_start: 0, km_end: 25, order_index: 1 },
      ],
    });
    vi.mocked(apiClient.getSections).mockResolvedValueOnce([
      { id: "SEC-01", corridor_id: "CORR-01", name: "New Delhi - Ghaziabad", km_start: 0, km_end: 25, order_index: 1 },
    ]);
    vi.mocked(apiClient.getTrains).mockResolvedValueOnce([
      { id: "TR-01", corridor_id: "CORR-01", section_id: "SEC-01", train_no: "12004", start_min: 360, end_min: 420, priority: 1, direction: "UP" },
    ]);
    vi.mocked(apiClient.getWindows).mockResolvedValueOnce([
      { id: "WIN-01", section_id: "SEC-01", start_min: 120, end_min: 300, duration_min: 180, is_night_window: true, direction: "UP" },
    ]);
    vi.mocked(apiClient.getCorridorLiveState).mockResolvedValue({
      corridor_id: "CORR-01",
      corridor_name: "Northern Corridor",
      minute: 1665,
      horizon_minutes: 10080,
      plan_id: null,
      plan_name: null,
      total_length_km: 25.0,
      sections: [
        { id: "SEC-01", name: "New Delhi - Ghaziabad", km_start: 0, km_end: 25, order_index: 1 },
      ],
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
        <CorridorsPage />
      </Providers>
    );

    expect(screen.getByText("Corridors & Network Assets")).toBeInTheDocument();
    expect(screen.getByText("Section 1")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Northern Corridor")).toBeInTheDocument();
      expect(screen.getAllByText("SEC-01").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("New Delhi - Ghaziabad")).toBeInTheDocument();
    });
  });
});

