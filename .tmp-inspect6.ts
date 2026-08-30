import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const automations = await prisma.automation.findMany({
    include: { keywords: true, listener: true },
  });
  for (const a of automations)
    console.log("AUTO", JSON.stringify({ name: a.name, active: a.active, keywords: a.keywords.map((k) => k.word), listener: a.listener?.listener }));
}

main().finally(() => prisma.$disconnect());
