"use client";

import React, { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, "id">) => void;
  horizonDays: 7 | 14 | 30;
  setHorizonDays: (days: 7 | 14 | 30) => void;
  activeCorridorId: string;
  setActiveCorridorId: (id: string) => void;
}

const noop = () => {};

const ToastContext = createContext<ToastContextValue>({
  showToast: noop,
  horizonDays: 7,
  setHorizonDays: noop,
  activeCorridorId: "CORR-01",
  setActiveCorridorId: noop,
});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [horizonDays, setHorizonDays] = useState<7 | 14 | 30>(7);
  const [activeCorridorId, setActiveCorridorId] = useState<string>("CORR-01");

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type, title, message }: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  return (
    <ToastContext.Provider
      value={{
        showToast,
        horizonDays,
        setHorizonDays,
        activeCorridorId,
        setActiveCorridorId,
      }}
    >
      {children}

      {/* Floating Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const styles =
            toast.type === "success"
              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
              : toast.type === "error"
              ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
              : "bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]";

          const Icon =
            toast.type === "success"
              ? CheckCircle2
              : toast.type === "error"
              ? AlertTriangle
              : Info;

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-2xl border p-3.5 shadow-lg flex items-start gap-2.5 ${styles}`}
            >
              <Icon className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 text-xs">
                <p className="font-bold text-[#1C1917]">{toast.title}</p>
                {toast.message && (
                  <p className="mt-0.5 leading-snug break-words">{toast.message}</p>
                )}
              </div>
              <button
                onClick={() => dismiss(toast.id)}
                className="text-[#57534E] hover:text-[#1C1917] transition"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
