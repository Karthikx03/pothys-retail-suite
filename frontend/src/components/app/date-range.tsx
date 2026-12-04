import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export function DateRange({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (r: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Input type="date" value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value, to })} className="h-9 w-[150px] bg-card" aria-label="From date" />
      <span className="text-sm text-muted-foreground">to</span>
      <Input type="date" value={to} min={from || undefined} onChange={(e) => onChange({ from, to: e.target.value })} className="h-9 w-[150px] bg-card" aria-label="To date" />
      {(from || to) && (
        <Button variant="ghost" size="icon-sm" onClick={() => onChange({ from: "", to: "" })} aria-label="Clear dates">
          <X />
        </Button>
      )}
    </div>
  );
}
