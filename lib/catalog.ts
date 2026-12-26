export type CatalogCategory = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  tags: string[];
  art: ArtKey;
};

export type ArtKey =
  | "cnc"
  | "automation"
  | "servo"
  | "plc"
  | "obsolete"
  | "hydraulics"
  | "machinery"
  | "steel"
  | "handling"
  | "electrical"
  | "bearings"
  | "safety";

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    slug: "cnc-spares",
    name: "CNC Spares",
    tagline: "Spindles, drives, boards & machine parts",
    description:
      "Replacement and spare parts for CNC machining centres, lathes and routers — from spindle motors and amplifiers to control boards and tool changers.",
    tags: ["cnc", "cnc spares", "cnc machine spare parts", "spindles", "cnc router parts"],
    art: "cnc",
  },
  {
    slug: "industrial-automation-parts",
    name: "Industrial Automation Parts",
    tagline: "Robotics, sensors & factory automation",
    description:
      "Automation components for modern production lines: robot arms and parts, sensors, vision systems, drives, HMIs and fieldbus hardware.",
    tags: ["automation", "industrial automation", "industrial automation parts", "robotics", "factory automation"],
    art: "automation",
  },
  {
    slug: "servo-drives-motors",
    name: "Servo Drives & Motors",
    tagline: "Precision motion for machines",
    description:
      "AC servo drives, brushless motors, encoders and motion controllers for CNC, packaging and robotics applications.",
    tags: ["servo", "servo drives", "servo motors", "drives", "motion control", "cnc spares"],
    art: "servo",
  },
  {
    slug: "plc-controls",
    name: "PLC & Controls",
    tagline: "PLCs, HMIs, I/O & industrial computing",
    description:
      "Programmable logic controllers, I/O modules, operator panels and industrial PCs from leading automation brands.",
    tags: ["plc", "plc and controls", "controls", "hmi", "io modules", "industrial automation parts", "cnc spares"],
    art: "plc",
  },
  {
    slug: "obsolete-components",
    name: "Obsolete Components",
    tagline: "Hard-to-find legacy parts kept alive",
    description:
      "Discontinued and obsolete automation components sourced from surplus stock so older machines keep running.",
    tags: ["obsolete", "obsolete components", "legacy parts", "surplus", "cnc spares", "industrial automation parts"],
    art: "obsolete",
  },
  {
    slug: "hydraulics-pneumatics",
    name: "Hydraulics & Pneumatics",
    tagline: "Cylinders, pumps, valves & compressors",
    description:
      "Hydraulic power units, pumps, valves, hoses, pneumatic cylinders, FRL units and air compressors for heavy-duty plants.",
    tags: ["hydraulics", "pneumatics", "hydraulic", "pneumatic", "cylinders", "valves", "pumps", "compressors"],
    art: "hydraulics",
  },
  {
    slug: "heavy-machinery-equipment",
    name: "Heavy Machinery & Equipment",
    tagline: "Machine tools, presses & earthmoving",
    description:
      "Industrial machines and heavy equipment for manufacturing, construction and processing plants, supplied to specification.",
    tags: ["heavy machinery", "heavy equipment", "industrial equipment", "construction equipment", "machine tools", "press brake", "excavator"],
    art: "machinery",
  },
  {
    slug: "steel-structural-materials",
    name: "Steel & Structural Materials",
    tagline: "Plates, beams, pipes & alloys",
    description:
      "Heavy materials in mill quantities: carbon and alloy steel plates, structural beams, seamless pipes, stainless sheet and non-ferrous metals.",
    tags: ["steel", "structural steel", "heavy materials", "raw materials", "plates", "beams", "pipes", "metals", "alloys"],
    art: "steel",
  },
  {
    slug: "material-handling-logistics",
    name: "Material Handling & Logistics",
    tagline: "Conveyors, forklifts, cranes & racking",
    description:
      "Move, lift and store material with conveyors, forklifts, overhead cranes, hoists and warehouse racking systems.",
    tags: ["material handling", "logistics", "conveyors", "forklift", "crane", "hoist", "warehouse", "racking"],
    art: "handling",
  },
  {
    slug: "electrical-power-equipment",
    name: "Electrical & Power Equipment",
    tagline: "Switchgear, transformers & panels",
    description:
      "Power distribution and control equipment for industrial facilities: transformers, MCC panels, breakers, busbars and UPS systems.",
    tags: ["electrical", "power equipment", "switchgear", "transformer", "panels", "breakers", "electrical and power equipment"],
    art: "electrical",
  },
  {
    slug: "bearings-tools-wear-parts",
    name: "Bearings, Tools & Wear Parts",
    tagline: "Bearings, cutting tools & consumables",
    description:
      "Precision bearings, cutting tools, inserts, abrasives and wear-resistant parts that keep production equipment running.",
    tags: ["bearings", "tools", "cutting tools", "wear parts", "bearings tools and wear parts", "inserts", "abrasives"],
    art: "bearings",
  },
  {
    slug: "safety-industrial-supplies",
    name: "Safety & Industrial Supplies",
    tagline: "PPE, MRO & plant essentials",
    description:
      "Personal protective equipment, site safety systems and MRO supplies for factories, workshops and construction sites.",
    tags: ["safety", "ppe", "industrial supplies", "safety and industrial supplies", "mro", "gloves", "helmets"],
    art: "safety",
  },
];

export const CATEGORY_BY_SLUG: Record<string, CatalogCategory> = Object.fromEntries(
  CATALOG_CATEGORIES.map((category) => [category.slug, category]),
);

export const CATEGORY_BY_NORMALIZED_NAME: Record<string, CatalogCategory> = Object.fromEntries(
  CATALOG_CATEGORIES.flatMap((category) => [
    [normalizeTerm(category.name), category],
    [normalizeTerm(category.slug), category],
  ]),
);

export function findCategory(value: string | null | undefined): CatalogCategory | null {
  if (!value) return null;
  return (
    CATEGORY_BY_SLUG[value] ??
    CATEGORY_BY_NORMALIZED_NAME[normalizeTerm(value)] ??
    null
  );
}

export function categoryArt(slug: string): ArtKey {
  return CATEGORY_BY_SLUG[slug]?.art ?? "machinery";
}

export function normalizeTerm(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function singularize(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

export function termTokens(value: string): Set<string> {
  return new Set(
    normalizeTerm(value)
      .split(" ")
      .filter(Boolean)
      .map(singularize),
  );
}

export const INQUIRY_STATUS_LABELS: Record<string, string> = {
  OPEN: "Collecting quotes",
  AWARDED: "Deal agreed",
  CANCELLED: "Cancelled",
  CLOSED: "Closed",
};

export const RECIPIENT_STATUS_LABELS: Record<string, string> = {
  NOTIFIED: "Notified",
  VIEWED: "Viewed",
  QUOTED: "Quote submitted",
  DECLINED: "Declined",
  AWARDED: "Awarded",
  NOT_SELECTED: "Not selected",
};

export const QUOTE_STATUS_LABELS: Record<string, string> = {
  SUBMITTED: "Quote submitted",
  ACCEPTED: "Accepted — deal agreed",
  REJECTED: "Not selected",
  WITHDRAWN: "Withdrawn",
};

export const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "AED",
  "CNY",
  "SAR",
  "AUD",
  "CAD",
  "JPY",
  "SGD",
  "ZAR",
] as const;

export const QUOTE_CONDITIONS = [
  { value: "NEW", label: "Brand new" },
  { value: "REFURBISHED", label: "Refurbished" },
  { value: "USED", label: "Used / tested" },
  { value: "SURPLUS", label: "New surplus" },
  { value: "MADE_TO_ORDER", label: "Made to order" },
] as const;

export const QUOTE_AVAILABILITY_OPTIONS = [
  "In stock",
  "Limited stock",
  "Made to order",
  "Ships in 1-2 weeks",
  "Ships in 3-4 weeks",
  "Ships in 6-8 weeks",
  "On request",
] as const;

export const DELIVERY_TERMS = [
  "EXW",
  "FOB",
  "CIF",
  "CIP",
  "DAP",
  "DDP",
  "Other",
] as const;

export const PAYMENT_TERMS_SUGGESTIONS = [
  "100% advance T/T",
  "30% advance, 70% before dispatch",
  "Net 30 after delivery",
  "Letter of credit (L/C at sight)",
  "Escrow / milestone payments",
] as const;

export const SUPPLY_REGION_LABELS: Record<string, string> = {
  africa: "Africa",
  asia: "Asia",
  europe: "Europe",
  middle_east: "Middle East",
  north_america: "North America",
  central_america_caribbean: "Central America & Caribbean",
  south_america: "South America",
  oceania: "Oceania",
};

export const DEALER_VISIBILITY_FIELDS = [
  "companyName",
  "supplyRange",
  "logoUrl",
  "coverImageUrl",
  "description",
  "brands",
  "categories",
  "highlights",
  "contactName",
  "contactRole",
  "email",
  "phone",
  "website",
  "address",
] as const;

export type DealerVisibilityField = (typeof DEALER_VISIBILITY_FIELDS)[number];
export type DealerVisibility = Record<DealerVisibilityField, boolean>;

export function normalizeVisibility(value: unknown): DealerVisibility {
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  const visibility = {} as DealerVisibility;
  for (const field of DEALER_VISIBILITY_FIELDS) {
    visibility[field] =
      record && typeof record[field] === "boolean" ? (record[field] as boolean) : true;
  }
  return visibility;
}

export const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Germany",
  "France",
  "Italy",
  "Spain",
  "Netherlands",
  "Poland",
  "Turkey",
  "United Arab Emirates",
  "Saudi Arabia",
  "Qatar",
  "Oman",
  "Kuwait",
  "India",
  "China",
  "Japan",
  "South Korea",
  "Singapore",
  "Malaysia",
  "Indonesia",
  "Vietnam",
  "Thailand",
  "Australia",
  "New Zealand",
  "Canada",
  "Mexico",
  "Brazil",
  "Argentina",
  "Chile",
  "South Africa",
  "Nigeria",
  "Kenya",
  "Egypt",
  "Morocco",
  "Other",
] as const;
