import type { Metadata } from "next";
import { truncate } from "@/lib/format";
import { site } from "@/lib/site";

export const SITE_URL = site.url.replace(/\/$/, "");

export function absUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return normalized === "/" ? SITE_URL : `${SITE_URL}${normalized}`;
}

function isRenderableUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  return value.startsWith("/") || /^https?:\/\//i.test(value);
}

export type OgImage = {
  url: string;
  alt: string;
};

export type OgKind = "site" | "product" | "dealer" | "category" | "page";

export function ogImageUrl(params: { kind?: OgKind; title?: string; subtitle?: string } = {}): string {
  const search = new URLSearchParams();
  if (params.kind && params.kind !== "site") search.set("kind", params.kind);
  if (params.title) search.set("title", params.title.slice(0, 120));
  if (params.subtitle) search.set("subtitle", params.subtitle.slice(0, 150));
  const query = search.toString();
  return absUrl(query ? `/og?${query}` : "/og");
}

export function defaultOgImage(): OgImage {
  return { url: absUrl("/og"), alt: `${site.name} — ${site.tagline}` };
}

export function buildOpenGraph(input: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  image?: OgImage;
}): NonNullable<Metadata["openGraph"]> {
  const image = input.image ?? defaultOgImage();
  return {
    type: input.type ?? "website",
    siteName: site.name,
    locale: site.locale,
    url: absUrl(input.path),
    title: input.title,
    description: input.description,
    images: [{ url: image.url, width: 1200, height: 630, alt: image.alt }],
  };
}

export function buildTwitter(input: {
  title: string;
  description: string;
  image?: OgImage;
}): NonNullable<Metadata["twitter"]> {
  const image = input.image ?? defaultOgImage();
  return {
    card: "summary_large_image",
    title: input.title,
    description: input.description,
    images: [{ url: image.url, alt: image.alt }],
  };
}

export const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: { index: false, follow: false },
};

export const NOINDEX_FOLLOW_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: true,
};

export const INDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

export type Crumb = {
  name: string;
  path: string;
};

export function organizationLd(): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: site.name,
    alternateName: site.alternateName,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      "@id": `${SITE_URL}/#logo`,
      url: absUrl("/android-chrome-512x512.png"),
      width: 512,
      height: 512,
      caption: site.name,
    },
    image: { "@id": `${SITE_URL}/#logo` },
    description: site.description,
    email: site.email,
    parentOrganization: {
      "@type": "Organization",
      name: site.parentName,
      url: site.parentUrl,
    },
  };
}

export function websiteLd(): Record<string, unknown> {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: site.name,
    alternateName: site.alternateName,
    description: site.description,
    inLanguage: site.language,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/products?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function webPageLd(input: {
  path: string;
  name: string;
  description: string;
  type?: "WebPage" | "CollectionPage" | "ProfilePage" | "AboutPage" | "FAQPage";
}): Record<string, unknown> {
  const url = absUrl(input.path);
  return {
    "@type": input.type ?? "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: input.name,
    description: input.description,
    inLanguage: site.language,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
  };
}

export function breadcrumbLd(items: Crumb[]): Record<string, unknown> {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absUrl(item.path),
    })),
  };
}

export function itemListLd(input: {
  idPath: string;
  name: string;
  items: { name: string; path: string }[];
  totalItems?: number;
}): Record<string, unknown> {
  return {
    "@type": "ItemList",
    "@id": `${absUrl(input.idPath)}#itemlist`,
    name: input.name,
    numberOfItems: input.totalItems ?? input.items.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: input.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: absUrl(item.path),
    })),
  };
}

export type ProductLdInput = {
  name: string;
  slug: string;
  description: string;
  shortDescription?: string | null;
  brand?: string | null;
  categoryName: string;
  imageUrl?: string | null;
  specs?: [string, string][];
  tags?: string[];
  sku?: string;
};

export function productLd(input: ProductLdInput): Record<string, unknown> {
  const url = absUrl(`/products/${input.slug}`);
  const description = input.shortDescription?.trim() || truncate(input.description, 320);
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: input.name,
    description,
    url,
    ...(input.sku ? { sku: input.sku } : {}),
    ...(input.brand ? { brand: { "@type": "Brand", name: input.brand } } : {}),
    category: input.categoryName,
    ...(isRenderableUrl(input.imageUrl) ? { image: [absUrl(input.imageUrl)] } : {}),
    ...(input.specs && input.specs.length > 0
      ? {
          additionalProperty: input.specs.map(([name, value]) => ({
            "@type": "PropertyValue",
            name,
            value,
          })),
        }
      : {}),
    ...(input.tags && input.tags.length > 0 ? { keywords: input.tags.join(", ") } : {}),
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
  };
}

export type DealerLdInput = {
  id: string;
  name: string;
  description?: string | null;
  address?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  categories?: string[];
  brands?: string[];
  areaServed?: string | null;
  isPrime: boolean;
  ratingAvg: number;
  ratingCount: number;
};

export function dealerOrganizationLd(input: DealerLdInput): Record<string, unknown> {
  const url = absUrl(`/dealers/${input.id}`);
  const knowsAbout = [...(input.categories ?? []), ...(input.brands ?? [])].slice(0, 40);
  return {
    "@type": "Organization",
    "@id": `${url}#organization`,
    name: input.name,
    url,
    description: input.description
      ? truncate(input.description, 600)
      : `${input.name} is ${
          input.isPrime ? "a Prime Dealer" : "a listed industrial supplier"
        } on ${site.name}, quoting buyers on industrial products and equipment.`,
    ...(isRenderableUrl(input.logoUrl) ? { logo: absUrl(input.logoUrl) } : {}),
    ...(input.email ? { email: input.email } : {}),
    ...(input.phone ? { telephone: input.phone } : {}),
    ...(input.website ? { sameAs: [input.website] } : {}),
    ...(input.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: input.address,
            ...(input.country ? { addressCountry: input.country } : {}),
          },
        }
      : {}),
    ...(input.areaServed ? { areaServed: input.areaServed } : {}),
    ...(knowsAbout.length > 0 ? { knowsAbout } : {}),
    ...(input.ratingCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(input.ratingAvg.toFixed(2)),
            reviewCount: input.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

export function faqLd(path: string, faqs: { q: string; a: string }[]): Record<string, unknown> {
  return {
    "@type": "FAQPage",
    "@id": `${absUrl(path)}#faq`,
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
}

export function howToLd(input: {
  path: string;
  name: string;
  description: string;
  steps: { id?: string; name: string; text: string }[];
}): Record<string, unknown> {
  const url = absUrl(input.path);
  return {
    "@type": "HowTo",
    "@id": `${url}#howto`,
    name: input.name,
    description: input.description,
    step: input.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: step.text,
      ...(step.id ? { url: `${url}#${step.id}` } : {}),
    })),
  };
}

export function jsonLdGraph(...nodes: Record<string, unknown>[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": nodes.filter(Boolean),
  };
}
