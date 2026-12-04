import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, PageHeader, Panel } from "@/components/app/page";
import { ErrorState } from "@/components/app/states";
import { BrandMark } from "@/components/app/brand";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Settings } from "@/lib/types";

type Form = Omit<Settings, "defaultDueDays" | "loyaltyPointsPerHundred"> & { defaultDueDays: string; loyaltyPointsPerHundred: string };

export default function SettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => api.get<Settings>("/settings") });
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (q.data)
      setForm({
        ...q.data,
        tagline: q.data.tagline ?? "", address: q.data.address ?? "", phone: q.data.phone ?? "", email: q.data.email ?? "",
        gstin: q.data.gstin ?? "", stateCode: q.data.stateCode ?? "", invoiceFooter: q.data.invoiceFooter ?? "",
        defaultDueDays: String(q.data.defaultDueDays), loyaltyPointsPerHundred: String(q.data.loyaltyPointsPerHundred),
      });
  }, [q.data]);

  const save = useMutation({
    mutationFn: () =>
      api.put<Settings>("/settings", {
        storeName: form!.storeName, tagline: form!.tagline, address: form!.address, phone: form!.phone, email: form!.email,
        gstin: form!.gstin?.toUpperCase(), stateCode: form!.stateCode, invoicePrefix: form!.invoicePrefix.toUpperCase(),
        defaultDueDays: Number(form!.defaultDueDays) || 0, invoiceFooter: form!.invoiceFooter,
        loyaltyPointsPerHundred: Number(form!.loyaltyPointsPerHundred) || 0,
      }),
    onSuccess: (s) => { toast.success("Settings saved"); qc.setQueryData(["settings"], s); setError(""); },
    onError: (e) => setError((e as Error).message),
  });

  if (q.isError) return <Panel><ErrorState error={q.error} onRetry={q.refetch} /></Panel>;
  if (!form) return <Skeleton className="h-[600px] rounded-xl" />;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <PageHeader
        title="Settings"
        description="Store details printed on every invoice."
        actions={isAdmin ? <Button type="submit" disabled={save.isPending}><Save /> {save.isPending ? "Saving…" : "Save changes"}</Button> : (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Lock className="size-4" /> Only the admin can change these</span>
        )}
      />
      {error && <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        <fieldset disabled={!isAdmin} className="space-y-6">
          <Panel className="p-5">
            <h3 className="mb-4 font-heading text-lg font-semibold">Store</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Store name"><Input value={form.storeName} onChange={set("storeName")} required /></Field>
              <Field label="Tagline"><Input value={form.tagline} onChange={set("tagline")} /></Field>
              <Field label="Address" className="sm:col-span-2"><Textarea value={form.address} onChange={set("address")} rows={2} /></Field>
              <Field label="Phone"><Input value={form.phone} onChange={set("phone")} /></Field>
              <Field label="Email"><Input type="email" value={form.email} onChange={set("email")} /></Field>
            </div>
          </Panel>
          <Panel className="p-5">
            <h3 className="mb-4 font-heading text-lg font-semibold">Tax and billing</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="GSTIN"><Input value={form.gstin} onChange={set("gstin")} maxLength={15} className="uppercase" /></Field>
              <Field label="State code" hint="33 is Tamil Nadu"><Input value={form.stateCode} onChange={set("stateCode")} maxLength={2} /></Field>
              <Field label="Invoice prefix" hint="Numbers look like PREFIX-YYMM-0001"><Input value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} maxLength={6} /></Field>
              <Field label="Payment due in (days)"><Input value={form.defaultDueDays} onChange={(e) => setForm({ ...form, defaultDueDays: e.target.value.replace(/\D/g, "") })} inputMode="numeric" /></Field>
              <Field label="Loyalty points per ₹100"><Input value={form.loyaltyPointsPerHundred} onChange={(e) => setForm({ ...form, loyaltyPointsPerHundred: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" /></Field>
              <Field label="Invoice footer" className="sm:col-span-2"><Textarea value={form.invoiceFooter} onChange={set("invoiceFooter")} rows={3} /></Field>
            </div>
          </Panel>
        </fieldset>
        <div className="xl:sticky xl:top-20 xl:h-fit">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Invoice header preview</div>
          <div className="rounded-xl border bg-white p-6 text-[#2a1a1f] shadow-sm">
            <div className="flex gap-3">
              <BrandMark className="size-12" />
              <div className="min-w-0">
                <div className="font-heading text-xl font-semibold text-[#7A1E3A]">{form.storeName || "Store name"}</div>
                {form.tagline && <div className="text-xs italic text-[#8a6d2f]">{form.tagline}</div>}
                <div className="mt-1 whitespace-pre-line text-xs text-[#5b4a4f]">{form.address}</div>
                <div className="text-xs text-[#5b4a4f]">{[form.phone, form.email].filter(Boolean).join(" · ")}</div>
                <div className="mt-1 text-xs font-medium">GSTIN: {form.gstin || "—"} · State code {form.stateCode || "—"}</div>
              </div>
            </div>
            <div className="my-4 h-1 bg-[repeating-linear-gradient(90deg,#C9A24B_0_10px,transparent_10px_14px,#C9A24B_14px_16px,transparent_16px_22px)] opacity-80" />
            <div className="flex justify-between text-xs">
              <span className="font-heading text-base font-semibold tracking-[0.15em] text-[#7A1E3A]">TAX INVOICE</span>
              <span className="font-medium">{form.invoicePrefix || "INV"}-{new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(2, 7).replace("-", "")}-0001</span>
            </div>
            {form.invoiceFooter && <p className="mt-4 border-t pt-3 text-[11px] text-[#7b6a6f]">{form.invoiceFooter}</p>}
          </div>
        </div>
      </div>
    </form>
  );
}
