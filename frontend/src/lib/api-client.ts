import { components } from "./api-types";

export type HealthResponse = components["schemas"]["HealthResponse"];
export type CorridorResponse = components["schemas"]["CorridorResponse"];
export type CorridorDetailResponse = components["schemas"]["CorridorDetailResponse"];
export type SectionResponse = components["schemas"]["SectionResponse"];
export type TaskResponse = components["schemas"]["TaskResponse"];
export type TaskCreate = components["schemas"]["TaskCreate"];
export type TaskUpdate = components["schemas"]["TaskUpdate"];
export type TrainSlotResponse = components["schemas"]["TrainSlotResponse"];
export type BlockWindowResponse = components["schemas"]["BlockWindowResponse"];
export type ResourceResponse = components["schemas"]["ResourceResponse"];
export type SeedResponse = components["schemas"]["SeedResponse"];
export type PriorityListResponse = components["schemas"]["PriorityListResponse"];
export type PriorityItemResponse = components["schemas"]["PriorityItemResponse"];
export type PriorityWeightsInput = components["schemas"]["PriorityWeightsInput"];
export type FactorContributionsSchema = components["schemas"]["FactorContributionsSchema"];
export type CandidateBundlesListResponse = components["schemas"]["CandidateBundlesListResponse"];
export type BundleCandidateSchema = components["schemas"]["BundleCandidateSchema"];
export type PairwiseCompatibilityResponse = components["schemas"]["PairwiseCompatibilityResponse"];
export type PlanResponse = components["schemas"]["PlanResponse"];
export type PlanListResponse = components["schemas"]["PlanListResponse"];
export type PlanGenerateRequest = components["schemas"]["PlanGenerateRequest"];
export type PlannedBlockResponse = components["schemas"]["PlannedBlockResponse"];
export type PlannedTaskResponse = components["schemas"]["PlannedTaskResponse"];
export type ComparisonMetricsResponse = components["schemas"]["ComparisonMetricsResponse"];
export type ScenarioRunRequest = components["schemas"]["ScenarioRunRequest"];
export type ScenarioDetailResponse = components["schemas"]["ScenarioDetailResponse"];
export type ScenarioCompareRequest = components["schemas"]["ScenarioCompareRequest"];
export type ScenarioComparisonResponse = components["schemas"]["ScenarioComparisonResponse"];
export type ScenarioSummaryResponse = components["schemas"]["ScenarioSummaryResponse"];
export type ScenarioParameters = components["schemas"]["ScenarioParameters"];
export type PlanExplanationsResponse = components["schemas"]["PlanExplanationsResponse"];
export type PlanRecommendationExplanation = components["schemas"]["PlanRecommendationExplanation"];
export type BundleExplanation = components["schemas"]["BundleExplanation"];
export type PriorityExplanation = components["schemas"]["PriorityExplanation"];
export type DelayExplanation = components["schemas"]["DelayExplanation"];
export type FactorExplanation = components["schemas"]["FactorExplanation"];

export interface ConfigDefaultsResponse {
  priority_weights: {
    criticality: number;
    defect_severity: number;
    overdue_ratio: number;
    traffic_impact: number;
  };
  horizon_days_options: number[];
  default_horizon_days: number;
  coordination_dilation_factor: number;
  max_spatial_proximity_km: number;
  max_deadline_alignment_hours: number;
}

export type LiveCompatibilityStatus = "COMPATIBLE" | "CAUTION" | "CONFLICT";

export interface LiveSectionSummary {
  id: string;
  name: string;
  km_start: number;
  km_end: number;
  order_index: number;
}

export interface LiveActiveTrain {
  slot_id: string;
  train_no: string;
  train_name: string;
  train_class: string;
  priority: number;
  direction: "UP" | "DOWN";
  section_id: string;
  section_name: string;
  km_position: number;
  route_progress_pct: number;
  slot_start_min: number;
  slot_end_min: number;
  next_block_id: string | null;
  next_block_start_min: number | null;
  next_block_end_min: number | null;
  headway_clearance_min: number | null;
  compatibility_status: LiveCompatibilityStatus;
  compatibility_reason: string;
  efficiency_score: number;
}

export interface LiveActiveBlock {
  id: string;
  section_id: string;
  section_name: string;
  direction: "UP" | "DOWN";
  km_start: number;
  km_end: number;
  start_min: number;
  end_min: number;
  duration_min: number;
  is_active_now: boolean;
  starts_in_min: number;
  departments: string[];
  department_tag: string;
  is_cross_departmental: boolean;
  task_ids: string[];
  requires_power_off: boolean;
  requires_track_block: boolean;
  requires_snt_disconnection: boolean;
  safety_compatible: boolean;
  compatibility_badge: LiveCompatibilityStatus;
  reason: string;
}

export interface NetworkPulseMetrics {
  on_schedule_pct: number;
  headway_compatibility_pct: number;
  active_track_capacity_pct: number;
  active_trains_count: number;
  active_blocks_count: number;
  upcoming_blocks_count: number;
  compatible_trains_count: number;
  caution_trains_count: number;
  conflict_trains_count: number;
}

export interface SectionPossessionSavings {
  section_id: string;
  section_name: string;
  siloed_minutes: number;
  bundled_minutes: number;
  saved_minutes: number;
}

export interface AvailabilityTrendPoint {
  label: string;
  minute_start: number;
  availability_pct: number;
}

export interface CorridorLiveStateResponse {
  corridor_id: string;
  corridor_name: string;
  minute: number;
  horizon_minutes: number;
  plan_id: string | null;
  plan_name: string | null;
  total_length_km: number;
  sections: LiveSectionSummary[];
  active_trains: LiveActiveTrain[];
  active_blocks: LiveActiveBlock[];
  next_active_block_minute: number | null;
  network_pulse: NetworkPulseMetrics;
  possession_savings_by_section: SectionPossessionSavings[];
  availability_trend: AvailabilityTrendPoint[];
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`API Error [${response.status}] ${url}: ${errorBody}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export async function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

export async function getConfigDefaults(): Promise<ConfigDefaultsResponse> {
  return request<ConfigDefaultsResponse>("/api/config/defaults");
}

export async function getCorridors(): Promise<CorridorResponse[]> {
  return request<CorridorResponse[]>("/api/corridors");
}

export async function getCorridor(id: string): Promise<CorridorDetailResponse> {
  return request<CorridorDetailResponse>(`/api/corridors/${id}`);
}

export async function getCorridorLiveState(
  corridorId: string,
  params?: { minute?: number; planId?: string }
): Promise<CorridorLiveStateResponse> {
  const searchParams = new URLSearchParams();
  if (params?.minute !== undefined) {
    searchParams.append("minute", String(params.minute));
  }
  if (params?.planId) {
    searchParams.append("plan_id", params.planId);
  }
  const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return request<CorridorLiveStateResponse>(
    `/api/corridors/${encodeURIComponent(corridorId)}/live-state${query}`
  );
}

export async function getSections(corridorId?: string): Promise<SectionResponse[]> {
  const query = corridorId ? `?corridor_id=${encodeURIComponent(corridorId)}` : "";
  return request<SectionResponse[]>(`/api/sections${query}`);
}

export async function getTasks(params?: {
  department?: string;
  sectionId?: string;
  status?: string;
}): Promise<TaskResponse[]> {
  const searchParams = new URLSearchParams();
  if (params?.department) searchParams.append("department", params.department);
  if (params?.sectionId) searchParams.append("section_id", params.sectionId);
  if (params?.status) searchParams.append("status", params.status);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return request<TaskResponse[]>(`/api/tasks${query}`);
}

export async function getTask(id: string): Promise<TaskResponse> {
  return request<TaskResponse>(`/api/tasks/${id}`);
}

export async function createTask(task: TaskCreate): Promise<TaskResponse> {
  return request<TaskResponse>("/api/tasks", {
    method: "POST",
    body: JSON.stringify(task),
  });
}

export async function updateTask(id: string, updates: TaskUpdate): Promise<TaskResponse> {
  return request<TaskResponse>(`/api/tasks/${id}`, {
    method: "PUT",
    body: JSON.stringify(updates),
  });
}

export async function deleteTask(id: string): Promise<void> {
  await request<void>(`/api/tasks/${id}`, {
    method: "DELETE",
  });
}

export async function getTrains(params?: {
  corridorId?: string;
  sectionId?: string;
}): Promise<TrainSlotResponse[]> {
  const searchParams = new URLSearchParams();
  if (params?.corridorId) searchParams.append("corridor_id", params.corridorId);
  if (params?.sectionId) searchParams.append("section_id", params.sectionId);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return request<TrainSlotResponse[]>(`/api/trains${query}`);
}

export async function getWindows(params?: {
  sectionId?: string;
  isNightWindow?: boolean;
}): Promise<BlockWindowResponse[]> {
  const searchParams = new URLSearchParams();
  if (params?.sectionId) searchParams.append("section_id", params.sectionId);
  if (params?.isNightWindow !== undefined) {
    searchParams.append("is_night_window", String(params.isNightWindow));
  }
  const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return request<BlockWindowResponse[]>(`/api/windows${query}`);
}

export async function getResources(department?: string): Promise<ResourceResponse[]> {
  const query = department ? `?department=${encodeURIComponent(department)}` : "";
  return request<ResourceResponse[]>(`/api/resources${query}`);
}

export async function triggerSeed(
  seed: number = 42,
  reset: boolean = true,
  horizonDays: 7 | 14 | 30 = 7
): Promise<SeedResponse> {
  return request<SeedResponse>("/api/seed", {
    method: "POST",
    body: JSON.stringify({ seed, reset, horizon_days: horizonDays }),
  });
}

export async function getPriorityRanking(params?: {
  weightCriticality?: number;
  weightSeverity?: number;
  weightOverdue?: number;
  weightTraffic?: number;
  department?: string;
  sectionId?: string;
  priorityBand?: string;
}): Promise<PriorityListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.weightCriticality !== undefined) {
    searchParams.append("weight_criticality", String(params.weightCriticality));
  }
  if (params?.weightSeverity !== undefined) {
    searchParams.append("weight_severity", String(params.weightSeverity));
  }
  if (params?.weightOverdue !== undefined) {
    searchParams.append("weight_overdue", String(params.weightOverdue));
  }
  if (params?.weightTraffic !== undefined) {
    searchParams.append("weight_traffic", String(params.weightTraffic));
  }
  if (params?.department) {
    searchParams.append("department", params.department);
  }
  if (params?.sectionId) {
    searchParams.append("section_id", params.sectionId);
  }
  if (params?.priorityBand) {
    searchParams.append("priority_band", params.priorityBand);
  }
  const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return request<PriorityListResponse>(`/api/priority${query}`);
}

export async function getCandidateBundles(params?: {
  corridorId?: string;
  sectionId?: string;
  department?: string;
  crossDepartmentOnly?: boolean;
  maxBundleSize?: number;
  allowAdjacentSections?: boolean;
}): Promise<CandidateBundlesListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.corridorId) searchParams.append("corridor_id", params.corridorId);
  if (params?.sectionId) searchParams.append("section_id", params.sectionId);
  if (params?.department) searchParams.append("department", params.department);
  if (params?.crossDepartmentOnly !== undefined) {
    searchParams.append("cross_department_only", String(params.crossDepartmentOnly));
  }
  if (params?.maxBundleSize !== undefined) {
    searchParams.append("max_bundle_size", String(params.maxBundleSize));
  }
  if (params?.allowAdjacentSections !== undefined) {
    searchParams.append("allow_adjacent_sections", String(params.allowAdjacentSections));
  }
  const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return request<CandidateBundlesListResponse>(`/api/bundles/candidates${query}`);
}

export async function checkTasksCompatibility(params: {
  taskAId: string;
  taskBId: string;
  allowAdjacentSections?: boolean;
}): Promise<PairwiseCompatibilityResponse> {
  const searchParams = new URLSearchParams();
  searchParams.append("task_a_id", params.taskAId);
  searchParams.append("task_b_id", params.taskBId);
  if (params.allowAdjacentSections !== undefined) {
    searchParams.append("allow_adjacent_sections", String(params.allowAdjacentSections));
  }
  return request<PairwiseCompatibilityResponse>(`/api/bundles/check?${searchParams.toString()}`);
}

export async function generatePlan(requestPayload: PlanGenerateRequest): Promise<PlanResponse> {
  return request<PlanResponse>("/api/plans/generate", {
    method: "POST",
    body: JSON.stringify(requestPayload),
  });
}

export async function getPlan(id: string): Promise<PlanResponse> {
  return request<PlanResponse>(`/api/plans/${id}`);
}

export async function getPlanExplanations(
  id: string
): Promise<PlanExplanationsResponse> {
  return request<PlanExplanationsResponse>(`/api/plans/${id}/explanations`);
}

export async function getPlans(): Promise<PlanListResponse> {
  return request<PlanListResponse>("/api/plans");
}

export async function runScenario(
  payload: ScenarioRunRequest
): Promise<ScenarioDetailResponse> {
  return request<ScenarioDetailResponse>("/api/scenarios/run", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function compareScenarios(
  payload: ScenarioCompareRequest
): Promise<ScenarioComparisonResponse> {
  return request<ScenarioComparisonResponse>("/api/scenarios/compare", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getScenarios(): Promise<ScenarioSummaryResponse[]> {
  return request<ScenarioSummaryResponse[]>("/api/scenarios");
}

export async function getScenario(id: string): Promise<ScenarioDetailResponse> {
  return request<ScenarioDetailResponse>(`/api/scenarios/${id}`);
}

export async function deleteScenario(id: string): Promise<void> {
  await request<void>(`/api/scenarios/${id}`, {
    method: "DELETE",
  });
}