import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const automationId = "3c1a5ca6-a11f-4ad5-86a8-d773b06c6293";
  await prisma.keyword.deleteMany({ where: { automationId } });
  const created = await prisma.keyword.createMany({ data: [{ automationId, word: "snowboard" }, { automationId, word: "do you sell" }] });
  console.log("KEYWORDS_REPLACED", JSON.stringify({ created: created.count, automationId }));
  const rows = await prisma.keyword.findMany({ where: { automationId } });
  console.log("NOW", JSON.stringify(rows.map((k) => k.word)));
}

main().finally(() => prisma.$disconnect());
