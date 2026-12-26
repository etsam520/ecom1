import type { Metadata } from "next";
import Link from "next/link";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Page not found",
  robots: NOINDEX_ROBOTS,
};

export default function NotFound() {
  return (
    <div className="container-x flex flex-col items-center py-24 text-center">
      <span className="kicker">Error 404</span>
      <h1 className="display mt-3 text-[clamp(32px,4.4vw,56px)]">This page is not on the shop floor</h1>
      <p className="lead mt-4 max-w-xl">
        The page you were looking for may have moved, or the product or dealer is no longer listed.
        Try the product catalog or the dealer directory.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Back to home</Link>
        <Link href="/products" className="btn btn-outline">Browse products</Link>
        <Link href="/dealers" className="btn btn-outline">Dealer directory</Link>
      </div>
    </div>
  );
}
