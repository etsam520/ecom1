import mysql from "mysql2/promise";
import type { DealerSource, DealerTier, SupplyRange } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isDealerProfileComplete } from "@/lib/dealers";
import { parseStringList } from "@/lib/format";

export type SyncResult = {
  logId: string | null;
  status: "SUCCESS" | "FAILED";
  total: number;
  created: number;
  updated: number;
  deactivated: number;
  skipped: number;
  message: string;
  durationMs: number;
  ranAt: string;
};

type SourceDealerRow = {
  id: string;
  name: string;
  companyName: string | null;
  status: string | null;
  supplyRange: string | null;
  supplyRegions: unknown;
  contactName: string | null;
  contactRole: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  description: string | null;
  brands: unknown;
  categories: unknown;
  highlights: unknown;
  logoUrl: string | null;
  coverImageUrl: string | null;
  visibility: unknown;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  let source = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return null;
    }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  return source as Record<string, unknown>;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function sourceConnectionConfig() {
  const raw = process.env.SOURCE_DATABASE_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "mysql:" && url.protocol !== "mariadb:") return null;
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, "")),
      connectTimeout: 8000,
    };
  } catch {
    return null;
  }
}

export async function readSourceDealers(): Promise<SourceDealerRow[]> {
  const config = sourceConnectionConfig();
  if (!config) {
    throw new Error("SOURCE_DATABASE_URL is not configured or is not a valid MySQL URL.");
  }
  const connection = await mysql.createConnection(config);
  try {
    const [rows] = await connection.query(
      `SELECT id, name, companyName, status, supplyRange, supplyRegions,
              contactName, contactRole, email, phone, website, address,
              description, brands, categories, highlights, logoUrl, coverImageUrl,
              visibility, createdAt, updatedAt
         FROM dealers`,
    );
    return rows as SourceDealerRow[];
  } finally {
    await connection.end().catch(() => undefined);
  }
}

export async function syncDealers(options: { triggeredBy?: string } = {}): Promise<SyncResult> {
  const triggeredBy = (options.triggeredBy ?? "manual").slice(0, 40);
  const startedAt = new Date();
  const startedMs = startedAt.getTime();

  const fail = async (message: string): Promise<SyncResult> => {
    const durationMs = Date.now() - startedMs;
    let logId: string | null = null;
    try {
      const log = await prisma.syncLog.create({
        data: {
          startedAt,
          finishedAt: new Date(),
          status: "FAILED",
          message,
          triggeredBy,
        },
      });
      logId = log.id;
    } catch {
      logId = null;
    }
    return {
      logId,
      status: "FAILED",
      total: 0,
      created: 0,
      updated: 0,
      deactivated: 0,
      skipped: 0,
      message,
      durationMs,
      ranAt: startedAt.toISOString(),
    };
  };

  if (!process.env.SOURCE_DATABASE_URL) {
    return fail("SOURCE_DATABASE_URL is not configured; dealer sync skipped.");
  }

  let rows: SourceDealerRow[];
  try {
    rows = await readSourceDealers();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the firm-expo dealers table.";
    console.error("Dealer sync failed while reading source:", message);
    return fail(message);
  }

  let created = 0;
  let updated = 0;
  let deactivated = 0;
  let skipped = 0;
  const seenSourceIds: string[] = [];

  try {
    const existing = await prisma.dealer.findMany({
      where: { source: "FIRMEXPO" },
      select: { id: true, sourceId: true },
    });
    const existingBySourceId = new Map(
      existing.filter((d) => d.sourceId).map((d) => [d.sourceId as string, d.id]),
    );

    for (const row of rows) {
      const sourceId = clean(row.id, 191);
      const name = clean(row.name, 160);
      if (!sourceId || !name) {
        skipped += 1;
        continue;
      }
      seenSourceIds.push(sourceId);

      const companyName = clean(row.companyName, 220) || name;
      const brands = parseStringList(row.brands).slice(0, 60);
      const categories = parseStringList(row.categories).slice(0, 40);
      const highlights = parseStringList(row.highlights).slice(0, 24);
      const supplyRegions = parseStringList(row.supplyRegions).slice(0, 12);
      const visibility = asRecord(row.visibility);
      const status = clean(row.status, 20).toUpperCase() || "DRAFT";
      const isPublic = status === "PUBLIC";
      const supplyRange: SupplyRange =
        String(row.supplyRange).toUpperCase() === "SELECTED_REGION" ? "SELECTED_REGION" : "WORLDWIDE";
      const logoUrl = clean(row.logoUrl, 2048);
      const description = clean(row.description, 20000);
      const email = clean(row.email, 191).toLowerCase();

      const shared = {
        name,
        companyName,
        contactName: clean(row.contactName, 160),
        contactRole: clean(row.contactRole, 120),
        email,
        phone: clean(row.phone, 80),
        website: clean(row.website, 2048),
        address: clean(row.address, 500),
        description,
        brands,
        categories,
        highlights,
        logoUrl,
        coverImageUrl: clean(row.coverImageUrl, 2048),
        supplyRange,
        supplyRegions: supplyRange === "SELECTED_REGION" ? supplyRegions : [],
        visibility: (visibility ?? {}) as object,
        sourceStatus: status,
        isActive: isPublic,
        sourceCreatedAt: asDate(row.createdAt),
        sourceUpdatedAt: asDate(row.updatedAt),
        lastSyncedAt: new Date(),
      };

      if (existingBySourceId.has(sourceId)) {
        await prisma.dealer.update({
          where: { sourceId },
          data: shared,
        });
        updated += 1;
      } else {
        const prime = isDealerProfileComplete({ logoUrl, description, email, categories, brands });
        const tier: DealerTier = prime ? "PRIME" : "STANDARD";
        const source: DealerSource = "FIRMEXPO";
        await prisma.dealer.create({
          data: {
            ...shared,
            source,
            sourceId,
            tier,
            primeSince: prime ? new Date() : null,
          },
        });
        created += 1;
      }
    }

    const stale = await prisma.dealer.updateMany({
      where: {
        source: "FIRMEXPO",
        isActive: true,
        ...(seenSourceIds.length ? { sourceId: { notIn: seenSourceIds } } : {}),
      },
      data: { isActive: false, sourceStatus: "MISSING" },
    });
    deactivated = stale.count;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error while syncing dealers.";
    console.error("Dealer sync failed while writing ecom database:", error);
    return fail(message);
  }

  const durationMs = Date.now() - startedMs;
  const message = `Synced ${rows.length} source dealer${rows.length === 1 ? "" : "s"}: ${created} created, ${updated} updated, ${deactivated} deactivated, ${skipped} skipped.`;
  const log = await prisma.syncLog.create({
    data: {
      startedAt,
      finishedAt: new Date(),
      status: "SUCCESS",
      total: rows.length,
      created,
      updated,
      deactivated,
      skipped,
      message,
      triggeredBy,
    },
  });

  return {
    logId: log.id,
    status: "SUCCESS",
    total: rows.length,
    created,
    updated,
    deactivated,
    skipped,
    message,
    durationMs,
    ranAt: startedAt.toISOString(),
  };
}

let inFlightAutoSync: Promise<SyncResult> | null = null;

export async function ensureFreshDealerSync(): Promise<void> {
  const minutes = Number(process.env.AUTO_SYNC_MINUTES ?? 15);
  if (!Number.isFinite(minutes) || minutes <= 0 || !process.env.SOURCE_DATABASE_URL) return;

  try {
    const latest = await prisma.syncLog.findFirst({
      where: { status: "SUCCESS" },
      orderBy: { startedAt: "desc" },
      select: { startedAt: true },
    });
    const ageMs = latest ? Date.now() - latest.startedAt.getTime() : Infinity;
    if (ageMs < minutes * 60 * 1000) return;

    if (!inFlightAutoSync) {
      inFlightAutoSync = syncDealers({ triggeredBy: "auto" }).finally(() => {
        inFlightAutoSync = null;
      });
    }
    await inFlightAutoSync;
  } catch (error) {
    console.error("Auto dealer sync skipped:", error);
  }
}
