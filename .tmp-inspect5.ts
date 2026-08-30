import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const conversations = await prisma.conversation.findMany({
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  console.log(`CONVERSATIONS count=${conversations.length}`);
  for (const c of conversations)
    console.log("CONV", JSON.stringify({ id: c.id, igsid: c.instagramScopedId, status: c.status, messages: c.messages.map((m) => `${m.sender}: ${m.content}`) }));

  const listeners = await prisma.listener.findMany();
  for (const l of listeners) console.log("LISTENER", JSON.stringify({ automationId: l.automationId, dmCount: l.dmCount, commentCount: l.commentCount }));
}

main().finally(() => prisma.$disconnect());
