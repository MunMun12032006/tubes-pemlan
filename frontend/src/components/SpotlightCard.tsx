"use client";

import React, { useRef, useState } from "react";

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  reticles?: boolean;
  spotlightColor?: string;
}

export function SpotlightCard({
  children,
  className = "",
  reticles = false,
  spotlightColor = "rgba(255, 255, 255, 0.11)",
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={`relative overflow-hidden rounded-xl border border-white/[0.14] backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-200 hover:border-white/[0.24] ${className}`}
      style={{
        background:
          "linear-gradient(145deg, rgba(255,255,255,0.08) 0%, rgba(16,20,28,0.52) 48%, rgba(9,11,16,0.68) 100%)",
        boxShadow:
          "inset 0 1px 0 0 rgba(255,255,255,0.22), inset 0 0 24px rgba(255,255,255,0.025), 0 18px 40px -14px rgba(0,0,0,0.65)",
      }}
    >
      {/* Pointer-tracking radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />

      {/* Tactical corner L-bracket reticles */}
      {reticles ? (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-white/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 h-2.5 w-2.5 border-r border-t border-white/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-white/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-white/30"
          />
        </>
      ) : null}

      <div className="relative z-10">{children}</div>
    </div>
  );
}
