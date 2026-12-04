import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { api, type Paged } from "@/lib/api";
import { money0 } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";

export function CustomerPicker({
  value,
  onChange,
  onCreate,
}: {
  value: Customer | null;
  onChange: (c: Customer) => void;
  onCreate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 200);
  const list = useQuery({
    queryKey: ["customers", "picker", term],
    queryFn: () => api.get<Paged<Customer>>("/customers", { q: term, limit: 8 }),
    enabled: open,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className="h-auto w-full justify-between py-2 text-left font-normal">
          {value ? (
            <span className="min-w-0">
              <span className="block truncate font-medium">{value.name}</span>
              <span className="block text-xs text-muted-foreground">
                {value.mobile}
                {value.loyaltyPoints > 0 && ` · ${value.loyaltyPoints} pts`}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">Select customer…</span>
          )}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[320px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Name or mobile…" />
          <CommandList>
            <CommandEmpty>{list.isLoading ? "Searching…" : "No customer found."}</CommandEmpty>
            {!!list.data?.data.length && (
              <CommandGroup>
                {list.data.data.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={c.id}
                    onSelect={() => {
                      onChange(c);
                      setOpen(false);
                      setQ("");
                    }}
                  >
                    <Check className={cn(value?.id === c.id ? "opacity-100" : "opacity-0")} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.mobile}{c.city ? ` · ${c.city}` : ""}</div>
                    </div>
                    {(c.outstanding ?? 0) > 0 && <span className="text-xs text-destructive">due {money0(c.outstanding)}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {onCreate && (
            <div className="border-t p-1">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  setOpen(false);
                  onCreate();
                }}
              >
                <UserPlus /> New customer
              </Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
