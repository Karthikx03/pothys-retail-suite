import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { api, type Paged } from "@/lib/api";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useDebounced } from "@/hooks/use-debounced";

export function ProductPicker({ value, onChange, placeholder = "Choose product…" }: { value: Product | null; onChange: (p: Product) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 200);
  const list = useQuery({
    queryKey: ["products", "picker", term],
    queryFn: () => api.get<Paged<Product>>("/products", { q: term, limit: 10 }),
    enabled: open,
  });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
          <span className={value ? "truncate" : "truncate text-muted-foreground"}>{value ? `${value.name} · ${value.sku}` : placeholder}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[340px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Name, SKU or barcode…" />
          <CommandList>
            <CommandEmpty>{list.isLoading ? "Searching…" : "No product found."}</CommandEmpty>
            {!!list.data?.data.length && (
              <CommandGroup>
                {list.data.data.map((p) => (
                  <CommandItem key={p.id} value={p.id} onSelect={() => { onChange(p); setOpen(false); setQ(""); }}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.sku} · {money(p.price)}</div>
                    </div>
                    <span className="text-xs text-muted-foreground">{p.stock} in stock</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
