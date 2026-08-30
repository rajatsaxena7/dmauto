import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const integrations = await prisma.integration.findMany();
  for (const i of integrations)
    console.log("INTEGRATION", JSON.stringify({ name: i.name, instagramId: i.instagramId, tokenSet: !!i.token, expiresAt: i.expiresAt }));

  const automations = await prisma.automation.findMany({ include: { keywords: true, listener: true } });
  for (const a of automations)
    console.log(
      "AUTOMATION",
      JSON.stringify({
        id: a.id,
        name: a.name,
        active: a.active,
        keywords: a.keywords.map((k) => k.word),
        listener: a.listener?.listener,
        commentReply: a.listener?.commentReply,
        dmCount: a.listener?.dmCount,
        commentCount: a.listener?.commentCount,
      })
    );

  const conversations = await prisma.conversation.findMany({ include: { messages: true } });
  for (const c of conversations)
    console.log(
      "CONVERSATION",
      JSON.stringify({ id: c.id, igsid: c.instagramScopedId, messages: c.messages.map((m) => `${m.sender}: ${m.content}`) })
    );
  if (conversations.length === 0) console.log("NO CONVERSATIONS");
}

main().finally(() => prisma.$disconnect());
