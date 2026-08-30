import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const integrations = await prisma.integration.findMany();
  for (const i of integrations)
    console.log("INTEGRATION", JSON.stringify({
      name: i.name,
      shopDomain: i.shopDomain,
      instagramId: i.instagramId,
      hasToken: !!i.token,
      hasRefreshToken: !!i.refreshToken,
      expiresAt: i.expiresAt,
    }));

  const products = await prisma.product.findMany({ select: { title: true, source: true, active: true, priceCents: true } });
  console.log(`PRODUCTS count=${products.length}`, products.map((p) => p.title).slice(0, 10));

  const automations = await prisma.automation.findMany({
    select: { name: true, active: true, listener: { select: { listener: true, prompt: true, commentReply: true } } },
  });
  for (const a of automations) console.log("AUTOMATION", JSON.stringify(a));
}

main().finally(() => prisma.$disconnect());
