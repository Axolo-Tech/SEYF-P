"use client";

/* Ilustración animada del ahorro: la caja fuerte con dial de cada bóveda.
   SVG + keyframes CSS (app-v2.css): sin JS por frame y respetan
   prefers-reduced-motion. Son decorativas: aria-hidden. */
import React from "react";

/** Caja fuerte con dial que gira despacio; `color` = color del activo. */
export function VaultDial({ color = "#8B5CF6", size = 48, spin = true }: { color?: string; size?: number; spin?: boolean }) {
  return (
    <span className="vault-dial" style={{ width: size, height: size, "--vc": color } as React.CSSProperties} aria-hidden>
      <svg viewBox="0 0 48 48" width={size} height={size}>
        <rect x="3" y="3" width="42" height="42" rx="12" strokeWidth="1.5" style={{ fill: "color-mix(in srgb, var(--vc) 22%, #120f20)", stroke: "color-mix(in srgb, var(--vc) 55%, transparent)" }} />
        {/* bisagras */}
        <rect x="6.5" y="13" width="3" height="6" rx="1.5" opacity=".7" style={{ fill: "var(--vc)" }} />
        <rect x="6.5" y="29" width="3" height="6" rx="1.5" opacity=".7" style={{ fill: "var(--vc)" }} />
        <circle cx="25" cy="24" r="13" fill="none" strokeWidth="2" opacity=".55" style={{ stroke: "var(--vc)" }} />
        <g className={spin ? "vd-wheel" : undefined}>
          <circle cx="25" cy="24" r="8.5" strokeWidth="2" style={{ fill: "color-mix(in srgb, var(--vc) 35%, #120f20)", stroke: "var(--vc)" }} />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <rect key={a} x="24.2" y="13.5" width="1.6" height="4" rx=".8" transform={`rotate(${a} 25 24)`} style={{ fill: "var(--vc)" }} />
          ))}
          <path d="M25 18.5v11M19.5 24h11" strokeWidth="2.2" strokeLinecap="round" style={{ stroke: "var(--vc)" }} />
        </g>
        <circle cx="25" cy="24" r="2.2" fill="#fff" />
      </svg>
    </span>
  );
}
