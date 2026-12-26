import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { BUYER_STEPS, DEALER_STEPS, FAQS } from "@/lib/content";
import {
  breadcrumbLd,
  buildOpenGraph,
  buildTwitter,
  faqLd,
  howToLd,
  jsonLdGraph,
  ogImageUrl,
  webPageLd,
} from "@/lib/seo";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

const DESCRIPTION = `How ${site.name} works for buyers and dealers: select products, send one inquiry, up to ${MAX_INQUIRY_DEALERS} matching dealers quote, compare quotes, message dealers and agree a deal — with no online checkout.`;
const TITLE = "How it works";
const IMAGE = {
  url: ogImageUrl({
    kind: "page",
    title: `One inquiry in. Up to ${MAX_INQUIRY_DEALERS} dealer quotes out.`,
    subtitle: "Six steps from requirement to deal — no online checkout",
  }),
  alt: `How ${site.name} works — one inquiry, up to ${MAX_INQUIRY_DEALERS} dealer quotes`,
};

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/how-it-works" },
  openGraph: buildOpenGraph({
    title: `${TITLE} — one inquiry, up to ${MAX_INQUIRY_DEALERS} dealer quotes`,
    description: DESCRIPTION,
    path: "/how-it-works",
    image: IMAGE,
  }),
  twitter: buildTwitter({
    title: `${TITLE} — one inquiry, up to ${MAX_INQUIRY_DEALERS} dealer quotes`,
    description: DESCRIPTION,
    image: IMAGE,
  }),
};

export default function HowItWorksPage() {
  return (
    <div>
      <JsonLd
        data={jsonLdGraph(
          webPageLd({
            path: "/how-it-works",
            name: `${TITLE} — ${site.name}`,
            description: DESCRIPTION,
          }),
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: TITLE, path: "/how-it-works" },
          ]),
          faqLd("/how-it-works", FAQS),
          howToLd({
            path: "/how-it-works",
            name: "How to source industrial products with FirmExpo Ecom",
            description:
              `Send one request-for-quote inquiry with all the products you need and receive quotes from up to ${MAX_INQUIRY_DEALERS} matching dealers, then compare and agree a deal.`,
            steps: BUYER_STEPS.map((step, index) => ({
              id: `step-${index + 1}`,
              name: step.title,
              text: step.body,
            })),
          }),
        )}
      />
      <section className="hero-glow border-b border-rule">
        <div className="container-x py-12 sm:py-16">
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
            <Link href="/" className="hover:text-ink">Home</Link>
            <span aria-hidden="true">/</span>
            <span className="text-ink">How it works</span>
          </nav>
          <div className="max-w-3xl">
            <span className="kicker">Buying guide</span>
            <h1 className="display mt-3 text-[clamp(30px,3.8vw,48px)]">
              One inquiry in. Up to {MAX_INQUIRY_DEALERS} dealer quotes out.
            </h1>
            <p className="lead mt-4">
              FirmExpo Ecom is built for industrial sourcing. You never pay online — you describe
              what you need, matching dealers quote you, and you pick the best deal.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/products" className="btn btn-primary btn-lg">Browse products</Link>
              <Link href="/register?tab=dealer" className="btn btn-outline btn-lg">I&apos;m a dealer</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container-x py-14">
        <span className="kicker">For buyers</span>
        <h2 className="display mt-3 text-[clamp(26px,3vw,36px)]">From requirement to deal in six steps</h2>
        <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {BUYER_STEPS.map((step, index) => (
            <li key={step.title} id={`step-${index + 1}`} className="card flex scroll-mt-24 flex-col gap-2.5 p-6">
              <span className="font-laila text-3xl font-bold text-brand/35">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-lg font-semibold leading-snug text-ink">{step.title}</h3>
              <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-rule bg-mist/70 py-14">
        <div className="container-x">
          <span className="kicker">For dealers</span>
          <h2 className="display mt-3 text-[clamp(26px,3vw,36px)]">Receive RFQs that match what you supply</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {DEALER_STEPS.map((step, index) => (
              <div key={step.title} className="card flex flex-col gap-2.5 p-6">
                <span className="font-laila text-3xl font-bold text-brand/35">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="text-[17px] font-semibold leading-snug text-ink">{step.title}</h3>
                <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-x py-14">
        <span className="kicker">Questions</span>
        <h2 className="display mt-3 text-[clamp(26px,3vw,36px)]">Frequently asked</h2>
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          {FAQS.map((faq) => (
            <details key={faq.q} className="card group p-5 open:shadow-[0_18px_40px_-28px_rgba(23,34,46,0.35)]">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[15px] font-semibold text-ink">
                <span>{faq.q}</span>
                <span className="mt-0.5 shrink-0 text-brand transition-transform group-open:rotate-45" aria-hidden="true">
                  ＋
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{faq.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl bg-ink p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-xl font-semibold !text-white">Still have a question?</h2>
            <p className="mt-1 text-sm text-white/70">
              Write to us at{" "}
              <a href="mailto:info@firmexpo.com" className="text-brand-soft underline">info@firmexpo.com</a>{" "}
              or{" "}
              <a href="mailto:community@firmexpo.com" className="text-brand-soft underline">community@firmexpo.com</a>{" "}
              for dealer listing help.
            </p>
          </div>
          <Link href="/basket" className="btn btn-primary shrink-0">Start an inquiry</Link>
        </div>
      </section>
    </div>
  );
}
