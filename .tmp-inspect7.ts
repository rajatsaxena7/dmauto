import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const msgs = await prisma.message.findMany({ orderBy: { createdAt: "asc" } });
  for (const m of msgs)
    console.log("MSG", JSON.stringify({ sender: m.sender, content: m.content?.slice(0, 50), at: m.createdAt.toISOString() }));
  const convos = await prisma.conversation.findMany({ select: { id: true, createdAt: true } });
  for (const c of convos) console.log("CONVO_T", JSON.stringify(c));
}

main().finally(() => prisma.$disconnect());
