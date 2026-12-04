import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ReceiptText, Shirt, User } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { api, type Paged } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { NAV } from "@/lib/nav";
import { money } from "@/lib/format";
import type { Customer, Invoice, Product } from "@/lib/types";
import { useDebounced } from "@/hooks/use-debounced";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 250);
  const navigate = useNavigate();
  const { can } = useAuth();

  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const enabled = open && term.length >= 2;
  const customers = useQuery({
    queryKey: ["palette", "customers", term],
    queryFn: () => api.get<Paged<Customer>>("/customers", { q: term, limit: 5 }),
    enabled,
  });
  const products = useQuery({
    queryKey: ["palette", "products", term],
    queryFn: () => api.get<Paged<Product>>("/products", { q: term, limit: 5 }),
    enabled,
  });
  const invoices = useQuery({
    queryKey: ["palette", "invoices", term],
    queryFn: () => api.get<Paged<Invoice>>("/invoices", { q: term, limit: 5 }),
    enabled,
  });

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  return (
    <CommandDialog className="sm:max-w-xl" open={open} onOpenChange={onOpenChange} title="Search" description="Jump to a page or find a customer, product or invoice">
      <CommandInput value={q} onValueChange={setQ} placeholder="Search pages, customers, products, invoices…" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>{term.length < 2 ? "Type at least 2 characters to search records." : "No matches."}</CommandEmpty>
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.roles || can(...i.roles));
          if (!items.length) return null;
          return (
            <CommandGroup key={g.group} heading={g.group}>
              {items.map((i) => (
                <CommandItem key={i.to} value={`page ${i.label}`} onSelect={() => go(i.to)}>
                  <i.icon /> {i.label}
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}
        {enabled && (
          <>
            <CommandSeparator />
            {!!customers.data?.data.length && (
              <CommandGroup heading="Customers">
                {customers.data.data.map((c) => (
                  <CommandItem key={c.id} value={`customer ${c.name} ${c.mobile} ${c.id}`} onSelect={() => go(`/customers/${c.id}`)}>
                    <User /> {c.name}
                    <span className="ml-auto shrink-0 pl-3 text-xs text-muted-foreground">{c.mobile}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!!products.data?.data.length && (
              <CommandGroup heading="Products">
                {products.data.data.map((p) => (
                  <CommandItem key={p.id} value={`product ${p.name} ${p.sku} ${p.id}`} onSelect={() => go(`/products?q=${encodeURIComponent(p.sku)}`)}>
                    <Shirt /> {p.name}
                    <span className="ml-auto shrink-0 pl-3 text-xs text-muted-foreground">{p.sku}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!!invoices.data?.data.length && (
              <CommandGroup heading="Invoices">
                {invoices.data.data.map((i) => (
                  <CommandItem key={i.id} value={`invoice ${i.invoiceNumber} ${i.customer?.name} ${i.id}`} onSelect={() => go(`/invoices/${i.id}`)}>
                    <ReceiptText /> {i.invoiceNumber}
                    <span className="truncate text-muted-foreground">· {i.customer?.name}</span>
                    <span className="num ml-auto shrink-0 pl-3 text-xs text-muted-foreground">{money(i.grandTotal)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
