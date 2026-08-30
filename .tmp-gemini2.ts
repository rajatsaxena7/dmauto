import "dotenv/config";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { generateReply } from "./lib/gemini";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const convo = await prisma.conversation.findUnique({
    where: { id: "fa149b53-e4fc-451d-beb7-eebcbf1b1505" },
    include: { messages: { orderBy: { createdAt: "asc" } }, user: { include: { integrations: true } } },
  });
  if (!convo) throw new Error("no convo");
  const history = convo.messages.map((m) => ({ sender: m.sender, content: m.content ?? "" }));
  const start = Date.now();
  try {
    const reply = await generateReply({
      userId: convo.userId,
      customerInstagramId: convo.instagramScopedId,
      listenerPrompt: "You are a helpful store assistant. Recommend products from the catalog, quote prices, and check stock. Be friendly and concise.",
      history,
    });
    console.log("REPLY OK in", (Date.now() - start) / 1000, "s:", JSON.stringify(reply));
  } catch (e) {
    console.log("REPLY FAIL in", (Date.now() - start) / 1000, "s:", e instanceof Error ? e.stack?.slice(0, 800) : String(e));
  }
}

main().finally(() => prisma.$disconnect());
