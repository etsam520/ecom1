import Link from "next/link";
import DealerAvatar from "@/components/DealerAvatar";
import Stars from "@/components/Stars";
import StatusPill from "@/components/StatusPill";
import { dealerCountry, type PublicDealer } from "@/lib/dealers";

export default function DealerCard({ dealer }: { dealer: PublicDealer }) {
  const country = dealer.address ? dealerCountry(dealer.address) : "";
  return (
    <article className="card group flex flex-col gap-3.5 p-5 transition-shadow duration-200 hover:shadow-[0_18px_40px_-24px_rgba(23,34,46,0.35)]">
      <div className="flex items-start gap-3">
        <DealerAvatar
          dealer={{ name: dealer.name, logoUrl: dealer.logoUrl }}
          className="h-14 w-14"
          textClassName="text-base"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {dealer.isPrime ? (
              <StatusPill status="PRIME" />
            ) : (
              <StatusPill status="STANDARD" />
            )}
            <Stars rating={dealer.ratingAvg} count={dealer.ratingCount} showValue size={13} />
          </div>
          <h3 className="mt-1.5 truncate text-[16px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand-deep">
            {dealer.name}
          </h3>
          <p className="text-xs text-ink-soft">
            {country || "Global supplier"}
            {dealer.supplyRange === "WORLDWIDE" ? " · Worldwide supply" : ""}
          </p>
        </div>
      </div>

      {dealer.description && (
        <p className="line-clamp-3 text-sm leading-relaxed text-ink-soft">{dealer.description}</p>
      )}

      {dealer.categories && dealer.categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {dealer.categories.slice(0, 3).map((category) => (
            <span
              key={category}
              className="badge badge-slate normal-case tracking-normal text-[11px]"
            >
              {category}
            </span>
          ))}
          {dealer.categories.length > 3 && (
            <span className="self-center text-xs text-ink-soft">
              +{dealer.categories.length - 3} more
            </span>
          )}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between border-t border-rule pt-3">
        <span className="text-xs text-ink-soft">
          {dealer.brands && dealer.brands.length > 0
            ? `${dealer.brands.length} brand line${dealer.brands.length === 1 ? "" : "s"}`
            : "Industrial supplier"}
        </span>
        <Link href={`/dealers/${dealer.id}`} className="link-ember text-sm">
          View profile →
        </Link>
      </div>
    </article>
  );
}
