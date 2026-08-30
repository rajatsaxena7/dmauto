import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const userId = "c337fab8-4142-4f0b-a4d1-721678c67ecd";
  const products = await prisma.product.findMany({ where: { userId, active: true }, select: { title: true, priceCents: true, currency: true, inStock: true }, take: 50 });
  for (const p of products) console.log("PRODUCT", JSON.stringify(p));
  console.log("COUNT", products.length);
}

main().finally(() => prisma.$disconnect());
