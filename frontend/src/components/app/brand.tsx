import { useId } from "react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  // Each mark needs its own gradient id: a shared id would resolve to a copy inside a hidden sidebar and render blank.
  const gid = `pg-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E7C98A" />
          <stop offset="1" stopColor="#B88A2E" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#7A1E3A" stroke={`url(#${gid})`} strokeWidth="1.5" />
      <path d="M20 7 L24 15 L20 13 L16 15 Z" fill={`url(#${gid})`} />
      <text x="20" y="31" textAnchor="middle" fontFamily="Playfair Display Variable, Georgia, serif" fontSize="17" fontWeight="700" fill={`url(#${gid})`}>
        P
      </text>
    </svg>
  );
}

export function Brand({ collapsed = false, light = false }: { collapsed?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark />
      {!collapsed && (
        <div className="leading-tight">
          <div className={cn("font-heading text-xl font-semibold tracking-wide", light ? "text-[#F6E7C1]" : "text-sidebar-foreground")}>
            Pothys
          </div>
          <div className="text-[10px] font-medium uppercase tracking-[0.28em] text-gold">Nagercoil</div>
        </div>
      )}
    </div>
  );
}
