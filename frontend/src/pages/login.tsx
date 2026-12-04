import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/page";
import { Brand } from "@/components/app/brand";
import { useAuth } from "@/lib/auth";

const DEMO = [
  { label: "Admin", identifier: "admin", password: "Admin@123", note: "Full access" },
  { label: "Manager", identifier: "meena", password: "Manager@123", note: "Stock, reports, returns" },
  { label: "Cashier", identifier: "ravi", password: "Cashier@123", note: "Billing counter" },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? "/";
  if (user) return <Navigate to={from} replace />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(identifier.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <div className="silk-panel relative hidden overflow-hidden p-12 text-[#F6E7C1] lg:flex lg:flex-col">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.13]" aria-hidden>
          <defs>
            <pattern id="paisley" width="88" height="88" patternUnits="userSpaceOnUse">
              <path d="M44 10c14 0 22 12 18 24-3 9-13 13-20 9-6-3-6-11 0-13 4-1 7 2 6 5" fill="none" stroke="#E7C98A" strokeWidth="1.2" />
              <circle cx="44" cy="62" r="3" fill="#E7C98A" />
              <path d="M10 80 L22 68 M66 80 L78 68" stroke="#E7C98A" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#paisley)" />
        </svg>
        <Brand light />
        <div className="relative mt-auto max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-gold">Retail Suite</p>
          <h1 className="mt-4 font-heading text-5xl font-semibold leading-[1.1]">Celebrate Shopping</h1>
          <p className="mt-5 text-base leading-relaxed text-[#F6E7C1]/80">
            Billing, GST invoices, stock and customer ledgers for the showroom floor — from the first saree of the morning to the
            day's closing report.
          </p>
          <div className="mt-10 flex gap-10 text-sm">
            <div>
              <div className="font-heading text-2xl text-gold">GST</div>
              <div className="text-[#F6E7C1]/70">CGST · SGST · IGST</div>
            </div>
            <div>
              <div className="font-heading text-2xl text-gold">POS</div>
              <div className="text-[#F6E7C1]/70">Barcode billing</div>
            </div>
            <div>
              <div className="font-heading text-2xl text-gold">Ledger</div>
              <div className="text-[#F6E7C1]/70">Dues & loyalty</div>
            </div>
          </div>
        </div>
        <div className="temple-border relative mt-12" />
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <div className="inline-flex rounded-xl bg-sidebar p-3">
              <Brand />
            </div>
          </div>
          <h2 className="font-heading text-3xl font-semibold">Welcome back</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Sign in to continue to the billing counter.</p>

          <form onSubmit={submit} className="mt-8 grid gap-4">
            <Field label="Username or email">
              <Input autoFocus autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="h-10" required />
            </Field>
            <Field label="Password">
              <div className="relative">
                <Input
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            {error && <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="mt-1 h-10" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <LogIn />} Sign in
            </Button>
          </form>

          <div className="mt-8 rounded-xl border border-dashed border-gold/50 bg-accent/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Demo accounts</p>
            <div className="mt-3 grid gap-1.5">
              {DEMO.map((d) => (
                <button
                  key={d.identifier}
                  type="button"
                  onClick={() => {
                    setIdentifier(d.identifier);
                    setPassword(d.password);
                    setError("");
                  }}
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-card"
                >
                  <span>
                    <span className="font-medium">{d.label}</span>
                    <span className="text-muted-foreground"> · {d.note}</span>
                  </span>
                  <code className="text-xs text-muted-foreground">{d.identifier}</code>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
