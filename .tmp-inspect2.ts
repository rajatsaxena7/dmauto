import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const integrations = await prisma.integration.findMany();
  for (const i of integrations)
    console.log("INTEGRATION", JSON.stringify({ name: i.name, shopDomain: i.shopDomain, instagramId: i.instagramId, hasToken: !!i.token, webhookSecret: !!i.webhookSecret }));

  const products = await prisma.product.findMany({ select: { id: true, title: true, source: true, externalId: true, active: true, inStock: true, priceCents: true } });
  console.log(`PRODUCTS count=${products.length}`);
  for (const p of products) console.log("PRODUCT", JSON.stringify(p));

  const orders = await prisma.order.findMany({ select: { id: true, status: true, totalCents: true, customerInstagramId: true } });
  console.log(`ORDERS count=${orders.length}`);
}

main().finally(() => prisma.$disconnect());
