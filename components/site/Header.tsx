"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/app/actions/auth";
import { useBasket } from "@/components/providers/BasketProvider";
import type { SessionUser } from "@/lib/auth";

const NAV_LINKS = [
  { href: "/products", label: "Products" },
  { href: "/categories", label: "Categories" },
  { href: "/dealers", label: "Dealers" },
  { href: "/how-it-works", label: "How it works" },
];

const ROLE_LINKS: Record<string, { href: string; label: string }> = {
  BUYER: { href: "/account", label: "My inquiries" },
  DEALER: { href: "/dealer", label: "Dealer portal" },
  ADMIN: { href: "/admin", label: "Admin" },
};

function BasketIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

export default function Header({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const { count } = useBasket();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const roleLink = user ? ROLE_LINKS[user.role] ?? ROLE_LINKS.BUYER : null;
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-50 border-b border-rule/80 bg-paper/90 backdrop-blur-md">
      <div className="container-x flex h-[70px] items-center justify-between gap-4">
        <div className="flex items-center gap-7">
          <Link href="/" className="flex items-center gap-2" aria-label="FirmExpo Ecom home">
            <img src="/svg/logo.svg" alt="FirmExpo" width={84} height={47} className="h-[42px] w-auto" />
            <span className="rounded-md bg-ink px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-white">
              Ecom
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(link.href)
                    ? "bg-[#fff1e3] text-brand-deep"
                    : "text-ink/80 hover:bg-mist hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/basket"
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
              isActive("/basket")
                ? "border-brand bg-[#fff1e3] text-brand-deep"
                : "border-rule-strong bg-white text-ink hover:border-ink"
            }`}
            aria-label={`Inquiry list, ${count} item${count === 1 ? "" : "s"}`}
          >
            <BasketIcon />
            <span>Inquiry list</span>
            <span
              className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                count > 0 ? "bg-brand text-white" : "bg-mist text-ink-soft"
              }`}
            >
              {count}
            </span>
          </Link>

          {user && roleLink ? (
            <>
              <Link
                href={roleLink.href}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive(roleLink.href.split("/").slice(0, 2).join("/"))
                    ? "bg-[#fff1e3] text-brand-deep"
                    : "text-ink hover:bg-mist"
                }`}
              >
                {roleLink.label}
              </Link>
              <form action={logoutAction}>
                <button type="submit" className="btn btn-ghost btn-sm">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Post an inquiry
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rule-strong bg-white text-ink lg:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label="Toggle navigation menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? (
              <>
                <path d="M6 6l12 12" />
                <path d="M18 6 6 18" />
              </>
            ) : (
              <>
                <path d="M4 7h16" />
                <path d="M4 12h16" />
                <path d="M4 17h16" />
              </>
            )}
          </svg>
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-rule bg-paper lg:hidden">
          <div className="container-x flex flex-col gap-1 py-4">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                  isActive(link.href) ? "bg-[#fff1e3] text-brand-deep" : "text-ink hover:bg-mist"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/basket"
              className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-ink hover:bg-mist"
            >
              <span className="inline-flex items-center gap-2">
                <BasketIcon /> Inquiry list
              </span>
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                  count > 0 ? "bg-brand text-white" : "bg-mist text-ink-soft"
                }`}
              >
                {count}
              </span>
            </Link>
            <div className="mt-3 flex flex-col gap-2 border-t border-rule pt-3">
              {user && roleLink ? (
                <>
                  <Link href={roleLink.href} className="btn btn-dark w-full">
                    {roleLink.label}
                  </Link>
                  <p className="text-center text-xs text-ink-soft">
                    Signed in as {user.name} · {user.email}
                  </p>
                  <form action={logoutAction}>
                    <button type="submit" className="btn btn-outline w-full">
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn btn-outline w-full">
                    Sign in
                  </Link>
                  <Link href="/register" className="btn btn-primary w-full">
                    Post an inquiry
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
