import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const automations = await prisma.automation.findMany({
    select: { name: true, active: true, listener: { select: { listener: true, prompt: true, commentReply: true } } },
  });
  console.log(JSON.stringify(automations, null, 2));
}

main().finally(() => prisma.$disconnect());
