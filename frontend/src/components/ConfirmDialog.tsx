"use client";

import { useEffect } from "react";

export interface Confirmation {
  title: string;
  body: string;
  action: string;
  run: () => void;
}

export function ConfirmDialog({ value, onClose }: { value: Confirmation | null; onClose: () => void }) {
  useEffect(() => {
    if (!value) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [value, onClose]);

  if (!value) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-label={value.title} className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
      <div className="card w-full max-w-sm space-y-3">
        <h2 className="text-sm font-semibold text-[#F4F6F8]">{value.title}</h2>
        <p className="text-xs text-[#9A9FA8]">{value.body}</p>
        <div className="flex justify-end gap-2">
          <button type="button" autoFocus onClick={onClose} className="btn-secondary text-xs">Batal</button>
          <button type="button" onClick={() => { onClose(); value.run(); }} className="btn-crimson px-3 py-1.5 text-xs">{value.action}</button>
        </div>
      </div>
    </div>
  );
}
