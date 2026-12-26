import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const checkedAt = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [activeDealers, publishedProducts, openInquiries] = await Promise.all([
      prisma.dealer.count({ where: { isActive: true } }),
      prisma.product.count({ where: { status: "PUBLISHED" } }),
      prisma.inquiry.count({ where: { status: "OPEN" } }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        status: "healthy",
        service: "firmexpo-ecom",
        database: "connected",
        counts: { activeDealers, publishedProducts, openInquiries },
        checkedAt,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json(
      {
        ok: false,
        status: "unhealthy",
        service: "firmexpo-ecom",
        database: "unreachable",
        checkedAt,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
