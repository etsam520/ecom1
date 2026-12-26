"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { loginAction } from "@/app/actions/auth";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

type DemoAccount = { label: string; email: string; password: string; note: string };

export default function LoginForm({
  next,
  showDemo,
  demoAccounts,
}: {
  next: string;
  showDemo: boolean;
  demoAccounts: DemoAccount[];
}) {
  const [state, formAction] = useActionState(loginAction, IDLE_ACTION_STATE);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
      <div className="card card-pad">
        <h1 className="display text-[clamp(26px,3vw,36px)]">Welcome back</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Sign in to manage your inquiries, submit dealer quotes or administer the marketplace.
        </p>

        {state.error && (
          <div className="alert alert-error mt-5" role="alert">
            {state.error}
          </div>
        )}

        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label className="label" htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              className="input"
            />
          </div>
          <SubmitButton className="btn btn-primary btn-lg w-full" pendingText="Signing in…">
            Sign in
          </SubmitButton>
        </form>

        <div className="mt-6 flex flex-col gap-2 border-t border-rule pt-5 text-sm text-ink-soft">
          <p>
            New buyer?{" "}
            <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link-ember">
              Create a buyer account
            </Link>
          </p>
          <p>
            Dealer listed with FirmExpo?{" "}
            <Link href="/register?tab=dealer" className="link-ember">
              Claim your dealership
            </Link>
          </p>
        </div>
      </div>

      <aside className="flex flex-col gap-5">
        <div className="card card-pad">
          <h2 className="text-lg font-semibold text-ink">Why sign in?</h2>
          <ul className="mt-3 flex flex-col gap-2.5 text-sm text-ink-soft">
            <li><strong className="text-ink">Buyers:</strong> send inquiries, compare dealer quotes, message dealers and leave reviews.</li>
            <li><strong className="text-ink">Dealers:</strong> receive matching RFQs, submit quotes and track wins.</li>
            <li><strong className="text-ink">Admins:</strong> manage dealers, Prime tier, products and sync.</li>
          </ul>
        </div>

        {showDemo && demoAccounts.length > 0 && (
          <div className="card card-pad border-dashed">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-deep">Demo accounts</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              Seeded for evaluation. Click one to fill the sign-in form.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                  className="flex flex-col gap-0.5 rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-left transition-colors hover:border-brand hover:bg-[#fff7ec]"
                >
                  <span className="text-[13px] font-semibold text-ink">{account.label}</span>
                  <span className="break-all text-xs text-ink-soft">{account.email}</span>
                  <span className="text-[11px] text-ink-soft">{account.note} · password: {account.password}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
