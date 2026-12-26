import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { syncDealers } from "@/lib/sync";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function readSecret(request: NextRequest): string | null {
  const header = request.headers.get("x-sync-secret");
  if (header) return header;
  const authorization = request.headers.get("authorization");
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }
  const query = request.nextUrl.searchParams.get("secret");
  return query ? query : null;
}

async function authorize(request: NextRequest): Promise<{ allowed: boolean; via: string }> {
  const configuredSecret = process.env.SYNC_SECRET?.trim();
  if (configuredSecret) {
    const provided = readSecret(request);
    if (provided && safeEqual(provided, configuredSecret)) {
      return { allowed: true, via: "secret" };
    }
  }
  const user = await getSessionUser();
  if (user?.role === "ADMIN") {
    return { allowed: true, via: "admin" };
  }
  return { allowed: false, via: "none" };
}

export async function POST(request: NextRequest) {
  const auth = await authorize(request);
  if (!auth.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Unauthorized. Provide a valid x-sync-secret header (or admin session).",
      },
      { status: 401 },
    );
  }

  try {
    const result = await syncDealers({ triggeredBy: `api:${auth.via}` });
    return NextResponse.json(
      { ok: result.status === "SUCCESS", ...result },
      { status: result.status === "SUCCESS" ? 200 : 500 },
    );
  } catch (error) {
    console.error("Dealer sync API failed:", error);
    return NextResponse.json(
      { ok: false, status: "FAILED", error: "Dealer sync failed unexpectedly." },
      { status: 500 },
    );
  }
}
