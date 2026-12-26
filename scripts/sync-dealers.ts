import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { syncDealers } from "../lib/sync";

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await syncDealers({ triggeredBy: "cli" });
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.status === "SUCCESS" ? 0 : 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
