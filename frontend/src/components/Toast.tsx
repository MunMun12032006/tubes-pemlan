"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

const STYLES = {
  success: "border-[#34D399]/40 bg-[#0C1F19] text-[#A7F3D0]",
  error: "border-[#FF4655]/50 bg-[#22090D] text-[#FF858F]",
};

interface ToastProps {
  message: string | null;
  type: keyof typeof STYLES;
  onClose: (value: null) => void;
  duration?: number;
}

export function Toast({ message, type, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => onClose(null), duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`pointer-events-auto flex items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-lg ${STYLES[type]}`}
    >
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={() => onClose(null)}
        aria-label="Tutup notifikasi"
        className="shrink-0 opacity-70 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
