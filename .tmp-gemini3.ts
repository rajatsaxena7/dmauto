import "dotenv/config";
import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import { PrismaClient } from "./lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const searchCatalogDeclaration: FunctionDeclaration = {
  name: "search_catalog",
  description: "Search the business's product catalog by keyword to answer questions about products, prices, or availability.",
  parameters: {
    type: Type.OBJECT,
    properties: { query: { type: Type.STRING, description: "Search text, e.g. a product name or keyword" } },
    required: ["query"],
  },
};
const tools = [{ functionDeclarations: [searchCatalogDeclaration] }];

async function searchCatalog(userId: string, query: string) {
  const products = await prisma.product.findMany({
    where: { userId, active: true, OR: [{ title: { contains: query, mode: "insensitive" } }, { description: { contains: query, mode: "insensitive" } }] },
    take: 10,
  });
  return products.map((p) => ({ title: p.title, priceCents: p.priceCents, currency: p.currency, inStock: p.inStock }));
}

async function main() {
  const convo = await prisma.conversation.findUnique({ where: { id: "fa149b53-e4fc-451d-beb7-eebcbf1b1505" }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!convo) throw new Error("no convo");
  console.log("USER_ID", convo.userId);

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const systemInstruction = `You are a helpful customer-service assistant replying to Instagram DMs on behalf of a business. Keep replies concise (2-3 sentences). Only state facts returned by the search_catalog tool. Business-specific instructions: You are a helpful store assistant. Recommend products from the catalog, quote prices, and check stock. Be friendly and concise.`;
  const contents = convo.messages.map((m) => ({ role: m.sender === "CUSTOMER" ? "user" : "model", parts: [{ text: m.content ?? "" }] }));

  for (let round = 0; round < 5; round++) {
    const response = await ai.models.generateContent({ model: MODEL, contents, config: { systemInstruction, tools } });
    const modelParts = response.candidates?.[0]?.content?.parts ?? [];
    console.log(`ROUND ${round} PARTS:`, JSON.stringify(modelParts.map((p) => Object.keys(p)).join(" | ")));
    console.log(`ROUND ${round} FULL:`, JSON.stringify(modelParts, (k, v) => (k === "thoughtSignature" ? v.slice(0, 20) + "..." : v)));
    const fcParts = modelParts.filter((p) => p.functionCall);
    if (fcParts.length === 0) {
      console.log("FINAL_TEXT:", JSON.stringify(response.text));
      return;
    }
    contents.push({ role: "model", parts: fcParts });
    const resultParts = [];
    for (const p of fcParts) {
      const call = p.functionCall!;
      const res = await searchCatalog(convo.userId, String(call.args?.query ?? ""));
      console.log(`QUERY "${call.args?.query}" -> ${res.length} results`);
      resultParts.push({ functionResponse: { name: call.name, response: { result: res } } });
    }
    contents.push({ role: "user", parts: resultParts });
  }
}

main().finally(() => prisma.$disconnect());
