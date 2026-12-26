import Link from "next/link";
import { site } from "@/lib/site";

const footerLink = "text-sm text-white/70 transition-colors hover:text-white";

export default function Footer() {
  return (
    <footer className="mt-20 bg-ink text-white">
      <div className="container-x grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <img
            src="/svg/logo-footer.svg"
            alt="FirmExpo"
            width={260}
            height={58}
            className="h-auto w-[230px]"
          />
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Industrial sourcing, quoted by dealers. Select the heavy materials and equipment you
            need, send one inquiry, and receive quotes from up to {20} matching dealers.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-soft">
            No online checkout · Dealers quote you
          </p>
        </div>

        <div>
          <h3 className="font-laila text-sm font-bold uppercase tracking-[0.14em] text-white/90">
            Marketplace
          </h3>
          <ul className="mt-4 flex flex-col gap-2.5">
            <li><Link href="/products" className={footerLink}>All products</Link></li>
            <li><Link href="/categories" className={footerLink}>Categories</Link></li>
            <li><Link href="/dealers" className={footerLink}>Dealer directory</Link></li>
            <li><Link href="/basket" className={footerLink}>Inquiry list</Link></li>
            <li><Link href="/how-it-works" className={footerLink}>How it works</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-laila text-sm font-bold uppercase tracking-[0.14em] text-white/90">
            Accounts
          </h3>
          <ul className="mt-4 flex flex-col gap-2.5">
            <li><Link href="/account" className={footerLink}>Buyer account</Link></li>
            <li><Link href="/dealer" className={footerLink}>Dealer portal</Link></li>
            <li><Link href="/register?tab=dealer" className={footerLink}>Claim your dealership</Link></li>
            <li><Link href="/admin" className={footerLink}>Admin</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-laila text-sm font-bold uppercase tracking-[0.14em] text-white/90">
            FirmExpo
          </h3>
          <ul className="mt-4 flex flex-col gap-2.5">
            <li>
              <a href={site.parentUrl} className={footerLink} target="_blank" rel="noopener noreferrer">
                firmexpo.com
              </a>
            </li>
            <li><a href={`mailto:${site.email}`} className={footerLink}>{site.email}</a></li>
            <li><a href={`mailto:${site.communityEmail}`} className={footerLink}>{site.communityEmail}</a></li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-white/50">
            Dealer listings are synchronised from the FirmExpo business directory.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-start justify-between gap-2 py-5 text-xs text-white/50 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {site.name} · An inquiry platform by {site.parentName}. All rights reserved.</p>
          <p>Heavy materials &amp; industrial equipment · Quoted by verified dealers</p>
        </div>
      </div>
    </footer>
  );
}
