export const DEPARTMENTS = ["ENGINEERING", "TRACTION", "SNT"] as const;

export type Department = (typeof DEPARTMENTS)[number];

const DEPARTMENT_LABELS: Record<Department, string> = {
  ENGINEERING: "P-Way (ENG)",
  TRACTION: "Traction (TRD)",
  SNT: "S&T",
};

const DEPARTMENT_SHORT_LABELS: Record<Department, string> = {
  ENGINEERING: "ENG",
  TRACTION: "TRD",
  SNT: "S&T",
};

const DEPARTMENT_BADGE_CLASSES: Record<Department, string> = {
  ENGINEERING: "bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]",
  TRACTION: "bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74]",
  SNT: "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]",
};

export function normalizeDepartment(dept: string): Department {
  const upper = dept.toUpperCase();
  if (upper === "TRD" || upper === "TRACTION") return "TRACTION";
  if (upper === "SNT" || upper === "S&T") return "SNT";
  return "ENGINEERING";
}

export function getDepartmentLabel(dept: string): string {
  return DEPARTMENT_LABELS[normalizeDepartment(dept)];
}

export function getDepartmentShortLabel(dept: string): string {
  return DEPARTMENT_SHORT_LABELS[normalizeDepartment(dept)];
}

export function getDepartmentBadgeClasses(dept: string): string {
  return DEPARTMENT_BADGE_CLASSES[normalizeDepartment(dept)];
}
