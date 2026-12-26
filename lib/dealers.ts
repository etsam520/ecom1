import type { Dealer as PrismaDealer, DealerTier, DealerSource, SupplyRange } from "@prisma/client";
import {
  SUPPLY_REGION_LABELS,
  normalizeVisibility,
  type DealerVisibility,
} from "@/lib/catalog";
import { parseStringList } from "@/lib/format";

export type DealerLike = Pick<
  PrismaDealer,
  | "id"
  | "source"
  | "sourceId"
  | "name"
  | "companyName"
  | "contactName"
  | "contactRole"
  | "email"
  | "phone"
  | "website"
  | "address"
  | "description"
  | "brands"
  | "categories"
  | "highlights"
  | "logoUrl"
  | "coverImageUrl"
  | "supplyRange"
  | "supplyRegions"
  | "visibility"
  | "isActive"
  | "tier"
  | "ratingAvg"
  | "ratingCount"
  | "createdAt"
  | "updatedAt"
>;

export type PublicDealer = {
  id: string;
  source: DealerSource;
  isPrime: boolean;
  name: string;
  companyName?: string;
  contactName?: string;
  contactRole?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: string;
  description?: string;
  brands?: string[];
  categories?: string[];
  highlights?: string[];
  logoUrl?: string;
  coverImageUrl?: string;
  supplyRange?: SupplyRange;
  supplyRegions?: string[];
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
  updatedAt: string;
};

function isSafeUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function dealerVisibility(row: Pick<DealerLike, "visibility">): DealerVisibility {
  return normalizeVisibility(row.visibility);
}

export function toPublicDealer(row: DealerLike): PublicDealer {
  const visibility = dealerVisibility(row);
  const brands = parseStringList(row.brands);
  const categories = parseStringList(row.categories);
  const highlights = parseStringList(row.highlights);
  const supplyRegions = parseStringList(row.supplyRegions);

  const dealer: PublicDealer = {
    id: row.id,
    source: row.source,
    isPrime: row.tier === "PRIME",
    name: row.name,
    ratingAvg: row.ratingAvg,
    ratingCount: row.ratingCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };

  if (visibility.companyName && row.companyName) dealer.companyName = row.companyName;
  if (visibility.supplyRange) {
    dealer.supplyRange = row.supplyRange;
    if (row.supplyRange === "SELECTED_REGION" && supplyRegions.length) {
      dealer.supplyRegions = supplyRegions;
    }
  }
  if (visibility.contactName && row.contactName) dealer.contactName = row.contactName;
  if (visibility.contactRole && row.contactRole) dealer.contactRole = row.contactRole;
  if (visibility.email && row.email) dealer.email = row.email;
  if (visibility.phone && row.phone) dealer.phone = row.phone;
  if (visibility.website && row.website && isSafeUrl(row.website)) dealer.website = row.website;
  if (visibility.address && row.address) dealer.address = row.address;
  if (visibility.description && row.description) dealer.description = row.description;
  if (visibility.brands && brands.length) dealer.brands = brands;
  if (visibility.categories && categories.length) dealer.categories = categories;
  if (visibility.highlights && highlights.length) dealer.highlights = highlights;
  if (visibility.logoUrl && row.logoUrl && isSafeUrl(row.logoUrl)) dealer.logoUrl = row.logoUrl;
  if (visibility.coverImageUrl && row.coverImageUrl && isSafeUrl(row.coverImageUrl)) {
    dealer.coverImageUrl = row.coverImageUrl;
  }

  return dealer;
}

export function dealerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function supplyRegionLabel(region: string): string {
  return SUPPLY_REGION_LABELS[region] ?? region.replace(/_/g, " ");
}

export function tierLabel(tier: DealerTier): string {
  return tier === "PRIME" ? "Prime Dealer" : "Listed Dealer";
}

export function dealerCountry(address: string): string {
  const parts = address
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

export function isDealerProfileComplete(row: {
  logoUrl: string;
  description: string;
  email: string;
  categories: string[];
  brands: string[];
}): boolean {
  return Boolean(
    row.logoUrl &&
      row.description.length >= 80 &&
      row.email &&
      row.categories.length > 0 &&
      row.brands.length > 0,
  );
}
