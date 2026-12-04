import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, UserCog, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Field, PageHeader, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { Pill, RoleBadge } from "@/components/app/badges";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { initials, relativeTime } from "@/lib/format";
import type { Role, User } from "@/lib/types";

const ROLE_HELP: Record<Role, string> = {
  cashier: "Billing, payments and customers",
  manager: "Plus stock, purchases, returns and reports",
  admin: "Everything, including staff and settings",
};

function StaffDialog({ open, onOpenChange, user }: { open: boolean; onOpenChange: (o: boolean) => void; user: User | null }) {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "", role: "cashier" as Role, isActive: true });
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(user ? { name: user.name, username: user.username, email: user.email ?? "", password: "", role: user.role, isActive: user.isActive } : { name: "", username: "", email: "", password: "", role: "cashier", isActive: true });
  }, [open, user]);
  const isSelf = user?.id === me?.id;
  const save = useMutation({
    mutationFn: () => {
      if (user) {
        const body: Record<string, unknown> = { name: form.name, email: form.email, role: form.role, isActive: form.isActive };
        if (form.password) body.password = form.password;
        return api.patch<User>(`/users/${user.id}`, body);
      }
      return api.post<User>("/users", { name: form.name, username: form.username, email: form.email, password: form.password, role: form.role });
    },
    onSuccess: (u) => { toast.success(user ? `${u.name} updated` : `${u.name} can now sign in`); qc.invalidateQueries({ queryKey: ["users"] }); onOpenChange(false); },
    onError: (e) => setError((e as Error).message),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form className="grid gap-4" onSubmit={(e) => {
          e.preventDefault();
          setError("");
          if ((!user || form.password) && form.password.length < 8) return setError("Password must be at least 8 characters.");
          save.mutate();
        }}>
          <DialogHeader>
            <DialogTitle>{user ? `Edit ${user.name}` : "Add staff member"}</DialogTitle>
            <DialogDescription>{user ? "Leave the password blank to keep the current one." : "They sign in with the username and password you set."}</DialogDescription>
          </DialogHeader>
          <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} /></Field>
          {!user && <Field label="Username"><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} required minLength={3} autoComplete="off" /></Field>}
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
          <Field label="Role" hint={ROLE_HELP[form.role]}>
            <Select value={form.role} onValueChange={(role) => setForm({ ...form, role: role as Role })} disabled={isSelf}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cashier">Cashier</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={user ? "New password (optional)" : "Password"}><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" /></Field>
          {user && !isSelf && (
            <label className="flex items-center gap-3 text-sm"><Switch checked={form.isActive} onCheckedChange={(isActive) => setForm({ ...form, isActive })} /> Can sign in</label>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : user ? "Save changes" : "Add staff"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function StaffPage() {
  const [editing, setEditing] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const list = useQuery({ queryKey: ["users"], queryFn: () => api.get<{ data: User[] }>("/users") });
  return (
    <>
      <PageHeader title="Staff" description="Who can sign in, and what they can do." actions={<Button onClick={() => { setEditing(null); setOpen(true); }}><UserPlus /> Add staff</Button>} />
      <Panel>
        {list.isError ? <ErrorState error={list.error} onRetry={list.refetch} /> : list.isLoading ? <TableSkeleton cols={4} rows={3} /> : !list.data?.data.length ? <EmptyState icon={UserCog} title="No staff" /> : (
          <Table>
            <TableHeader className="bg-muted/40"><TableRow><TableHead className="pl-5">Name</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>Last sign-in</TableHead><TableHead className="w-12 pr-5" /></TableRow></TableHeader>
            <TableBody>
              {list.data.data.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="pl-5">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9 border border-gold/40"><AvatarFallback className="bg-accent text-xs font-semibold text-primary">{initials(u.name)}</AvatarFallback></Avatar>
                      <div><div className="font-medium">{u.name}</div><div className="text-xs text-muted-foreground">@{u.username} · {u.email}</div></div>
                    </div>
                  </TableCell>
                  <TableCell><RoleBadge role={u.role} /></TableCell>
                  <TableCell>{u.isActive ? <Pill color="green">Active</Pill> : <Pill color="grey">Disabled</Pill>}</TableCell>
                  <TableCell className="text-muted-foreground">{u.lastLoginAt ? relativeTime(u.lastLoginAt) : "Never"}</TableCell>
                  <TableCell className="pr-5"><Button variant="ghost" size="icon-sm" onClick={() => { setEditing(u); setOpen(true); }} aria-label={`Edit ${u.name}`}><Pencil /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      <StaffDialog open={open} onOpenChange={setOpen} user={editing} />
    </>
  );
}
