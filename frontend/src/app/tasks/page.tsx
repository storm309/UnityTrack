"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getTasks, getSections, createTask, deleteTask, TaskCreate } from "@/lib/api-client";
import {
  DEPARTMENTS,
  Department,
  getDepartmentBadgeClasses,
  getDepartmentLabel,
  getDepartmentShortLabel,
} from "@/lib/departments";
import { PageHeader } from "@/components/PageHeader";
import { EmptyDbPrompt } from "@/components/EmptyDbPrompt";
import { useToast } from "@/components/ToastProvider";
import {
  Wrench,
  Zap,
  Shield,
  Plus,
  Search,
  Filter,
  Trash2,
  Clock,
  Users,
  X,
} from "lucide-react";

export default function TasksPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [departmentFilter, setDepartmentFilter] = useState<string>("");
  const [sectionFilter, setSectionFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<TaskCreate>>({
    id: "",
    title: "",
    department: "ENGINEERING",
    section_id: "SEC-01",
    asset_type: "Rails",
    duration_min: 120,
    earliest_start: 0,
    deadline: 1440,
    criticality: 3,
    defect_severity: 3,
    traffic_impact: 0.5,
    crew_needed: 2,
    requires_power_off: false,
    requires_track_block: true,
    requires_snt_disconnection: false,
    direction: "UP",
    last_done_date: "2026-10-01",
    due_date: "2026-11-15",
  });

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["tasks", departmentFilter, sectionFilter],
    queryFn: () =>
      getTasks({
        department: departmentFilter || undefined,
        sectionId: sectionFilter || undefined,
      }),
  });

  const { data: sections } = useQuery({
    queryKey: ["sections"],
    queryFn: () => getSections(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: TaskCreate) => createTask(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setIsModalOpen(false);
      setFormError(null);
      showToast({
        type: "success",
        title: "Maintenance Task Created",
        message: `${created.id} (${getDepartmentShortLabel(created.department)}) added to ${created.section_id}.`,
      });
      setFormData({
        id: "",
        title: "",
        department: "ENGINEERING",
        section_id: "SEC-01",
        asset_type: "Rails",
        duration_min: 120,
        earliest_start: 0,
        deadline: 1440,
        criticality: 3,
        defect_severity: 3,
        traffic_impact: 0.5,
        crew_needed: 2,
        requires_power_off: false,
        requires_track_block: true,
        requires_snt_disconnection: false,
        direction: "UP",
        last_done_date: "2026-10-01",
        due_date: "2026-11-15",
      });
    },
    onError: (err: Error) => {
      setFormError(err.message);
      showToast({
        type: "error",
        title: "Task Creation Failed",
        message: err.message,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      showToast({
        type: "info",
        title: "Task Deleted",
        message: `Removed task ${id} from register.`,
      });
    },
    onError: (err: Error) => {
      showToast({
        type: "error",
        title: "Delete Task Failed",
        message: err.message,
      });
    },
  });

  const filteredTasks = tasks?.filter((t) => {
    return (
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.asset_type.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.section_id || !formData.due_date) {
      setFormError("Please fill all required fields");
      return;
    }
    const payload: TaskCreate = {
      ...(formData as TaskCreate),
      id: formData.id?.trim() ? formData.id.trim() : undefined,
      last_done_date: formData.last_done_date?.trim() || "2026-10-01",
    };
    createMutation.mutate(payload);
  };

  const getDeptBadge = (dept: string) => {
    const classes = getDepartmentBadgeClasses(dept);
    const label = getDepartmentLabel(dept);
    const Icon =
      dept === "ENGINEERING" ? Wrench : dept === "SNT" ? Shield : Zap;
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${classes}`}
      >
        <Icon className="h-3 w-3" />
        {label}
      </span>
    );
  };

  const showEmptyDbPrompt =
    !isLoading && !departmentFilter && !sectionFilter && tasks !== undefined && tasks.length === 0;

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <PageHeader
        title="Unified Maintenance Tasks"
        badge="Section 1"
        description="Unified cross-departmental register of Engineering track works, TRD power maintenance, and S&T signaling jobs"
        actions={
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] px-4 py-2 text-xs font-semibold text-white shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create Task</span>
          </button>
        }
      />

      {showEmptyDbPrompt && (
        <EmptyDbPrompt
          title="No Maintenance Tasks Found"
          description="Your task register is currently empty. Seed CORR-01 to load 50 cross-departmental tasks."
        />
      )}

      {/* Filter Bar */}
      <div className="warm-panel rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
            <Filter className="h-3.5 w-3.5" />
            <span>Filter:</span>
          </div>

          <div className="flex items-center space-x-1">
            {(["", ...DEPARTMENTS] as const).map((dept) => (
              <button
                key={dept}
                onClick={() => setDepartmentFilter(dept)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  departmentFilter === dept
                    ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] font-semibold"
                    : "bg-[#FFFBF5] text-[#57534E] hover:text-[#1C1917] border border-[#E7E5E4]"
                }`}
              >
                {dept === "" ? "All Departments" : getDepartmentShortLabel(dept)}
              </button>
            ))}
          </div>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="warm-input rounded-xl px-3 py-1.5 text-xs"
          >
            <option value="">All Sections</option>
            {sections?.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.id} ({sec.name})
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#57534E]" />
          <input
            type="text"
            placeholder="Search task title, ID or asset..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="warm-input w-full md:w-64 rounded-xl pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Tasks Table */}
      <div className="warm-panel rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E7E5E4] bg-[#FFFBF5] text-[#44403C]">
            <tr>
              <th className="px-4 py-3.5 font-semibold">Task ID</th>
              <th className="px-4 py-3.5 font-semibold">Department</th>
              <th className="px-4 py-3.5 font-semibold">Task Description</th>
              <th className="px-4 py-3.5 font-semibold">Section</th>
              <th className="px-4 py-3.5 font-semibold">Duration</th>
              <th className="px-4 py-3.5 font-semibold">Criticality</th>
              <th className="px-4 py-3.5 font-semibold">Severity</th>
              <th className="px-4 py-3.5 font-semibold">Block Type</th>
              <th className="px-4 py-3.5 font-semibold">Crew</th>
              <th className="px-4 py-3.5 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E5E4]">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-[#57534E]">
                  Loading tasks...
                </td>
              </tr>
            ) : filteredTasks && filteredTasks.length > 0 ? (
              filteredTasks.map((t) => (
                <tr key={t.id} className="hover:bg-[#FFF7ED]/50 transition">
                  <td className="px-4 py-3 font-mono font-bold text-[#047857]">{t.id}</td>
                  <td className="px-4 py-3">{getDeptBadge(t.department)}</td>
                  <td className="px-4 py-3 font-medium text-[#1C1917] max-w-xs truncate" title={t.title}>
                    {t.title}
                    <div className="text-[10px] text-[#57534E] font-mono">
                      Asset: {t.asset_type} · {t.direction || "UP"} Line
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#44403C]">{t.section_id}</td>
                  <td className="px-4 py-3 font-mono text-[#44403C]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-[#57534E]" />
                      {t.duration_min}m
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block font-mono font-bold ${
                        t.criticality >= 4
                          ? "text-[#B91C1C]"
                          : t.criticality === 3
                          ? "text-[#C2410C]"
                          : "text-[#047857]"
                      }`}
                    >
                      {t.criticality}/5
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-[#44403C]">
                    {t.defect_severity}/5
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {t.requires_track_block && (
                        <span className="rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] text-[#C2410C] border border-[#FED7AA]">
                          Line Block
                        </span>
                      )}
                      {t.requires_power_off && (
                        <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] text-[#B91C1C] border border-[#FECACA]">
                          Power Off
                        </span>
                      )}
                      {!t.requires_track_block && !t.requires_power_off && (
                        <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] text-[#047857] border border-[#A7F3D0]">
                          Non-Intrusive
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#44403C]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3 text-[#57534E]" />
                      {t.crew_needed}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => deleteMutation.mutate(t.id)}
                      disabled={deleteMutation.isPending}
                      className="text-[#57534E] hover:text-[#B91C1C] transition"
                      title="Delete Task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-[#57534E]">
                  No tasks found matching filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Task Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 backdrop-blur-[2px] p-4">
          <div className="warm-modal w-full max-w-lg rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
              <h2 className="text-base font-bold text-[#1C1917]">Create Maintenance Task</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#B91C1C]">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Task ID (optional)</label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={formData.id || ""}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    className="warm-input w-full rounded-xl p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Department</label>
                  <select
                    value={formData.department}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        department: e.target.value as Department,
                      })
                    }
                    className="warm-input w-full rounded-xl p-2.5"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {getDepartmentLabel(dept)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#44403C] font-medium mb-1">
                  Task Title / Description
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. [ENG] Rail Weld Defect Ultrasonic Repair"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="warm-input w-full rounded-xl p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Section ID</label>
                  <select
                    value={formData.section_id}
                    onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                    className="warm-input w-full rounded-xl p-2.5"
                  >
                    {sections?.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} ({s.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Asset Type</label>
                  <input
                    type="text"
                    value={formData.asset_type}
                    onChange={(e) => setFormData({ ...formData, asset_type: e.target.value })}
                    className="warm-input w-full rounded-xl p-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Duration (min)</label>
                  <input
                    type="number"
                    min={15}
                    max={480}
                    value={formData.duration_min}
                    onChange={(e) =>
                      setFormData({ ...formData, duration_min: Number(e.target.value) })
                    }
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Criticality (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={formData.criticality}
                    onChange={(e) =>
                      setFormData({ ...formData, criticality: Number(e.target.value) })
                    }
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Severity (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={formData.defect_severity}
                    onChange={(e) =>
                      setFormData({ ...formData, defect_severity: Number(e.target.value) })
                    }
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Last Done Date</label>
                  <input
                    type="date"
                    value={formData.last_done_date || ""}
                    onChange={(e) => setFormData({ ...formData, last_done_date: e.target.value })}
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={formData.due_date || ""}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                    className="warm-input w-full rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#44403C] font-medium mb-1">Track Line</label>
                  <select
                    value={formData.direction || "UP"}
                    onChange={(e) =>
                      setFormData({ ...formData, direction: e.target.value as "UP" | "DOWN" })
                    }
                    className="warm-input w-full rounded-xl p-2.5"
                  >
                    <option value="UP">UP Line</option>
                    <option value="DOWN">DOWN Line</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="flex items-center space-x-2 rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-3 cursor-pointer hover:border-[#FED7AA]">
                  <input
                    type="checkbox"
                    checked={formData.requires_track_block}
                    onChange={(e) =>
                      setFormData({ ...formData, requires_track_block: e.target.checked })
                    }
                    className="rounded border-[#E7E5E4] text-[#059669] focus:ring-0"
                  />
                  <span className="text-[#1C1917]">Track Block</span>
                </label>

                <label className="flex items-center space-x-2 rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-3 cursor-pointer hover:border-[#FED7AA]">
                  <input
                    type="checkbox"
                    checked={formData.requires_power_off}
                    onChange={(e) =>
                      setFormData({ ...formData, requires_power_off: e.target.checked })
                    }
                    className="rounded border-[#E7E5E4] text-[#EA580C] focus:ring-0"
                  />
                  <span className="text-[#1C1917]">TRD Power Off</span>
                </label>

                <label className="flex items-center space-x-2 rounded-xl border border-[#E7E5E4] bg-[#FFFBF5] p-3 cursor-pointer hover:border-[#FED7AA]">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.requires_snt_disconnection)}
                    onChange={(e) =>
                      setFormData({ ...formData, requires_snt_disconnection: e.target.checked })
                    }
                    className="rounded border-[#E7E5E4] text-[#059669] focus:ring-0"
                  />
                  <span className="text-[#1C1917]">S&amp;T Disconn.</span>
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#E7E5E4]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-4 py-2 text-[#44403C] hover:bg-[#FFFBF5] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="rounded-xl bg-[#059669] hover:bg-[#047857] px-5 py-2 font-semibold text-white disabled:opacity-50 transition"
                >
                  {createMutation.isPending ? "Creating..." : "Save Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
