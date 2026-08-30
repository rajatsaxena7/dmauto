import "server-only";
import { GoogleGenAI, Type, type Content, type Part, type FunctionDeclaration } from "@google/genai";
import { db } from "@/lib/prisma";
import type { MESSAGE_SENDER } from "@/lib/generated/prisma/enums";

let client: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";
const MAX_TOOL_ROUNDS = 5;

const searchCatalogDeclaration: FunctionDeclaration = {
  name: "search_catalog",
  description:
    "Search the business's product catalog by keyword to answer questions about products, prices, or availability.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: "Search text, e.g. a product name or keyword" },
    },
    required: ["query"],
  },
};

const lookupOrderDeclaration: FunctionDeclaration = {
  name: "lookup_order",
  description: "Look up this customer's order status by order id, or list their recent orders if no id is given.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      orderId: { type: Type.STRING, description: "The order id, if the customer provided one" },
    },
  },
};

const createOrderDeclaration: FunctionDeclaration = {
  name: "create_order",
  description:
    "Place a new order for this customer. Only call this AFTER the customer has explicitly confirmed the exact products, quantities, and total price in the conversation. Each item must reference a product found via search_catalog.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      items: {
        type: Type.ARRAY,
        description: "The products the customer confirmed they want to buy",
        items: {
          type: Type.OBJECT,
          properties: {
            productTitle: { type: Type.STRING, description: "Exact product title as returned by search_catalog" },
            quantity: { type: Type.NUMBER, description: "How many units, default 1" },
          },
          required: ["productTitle"],
        },
      },
      customerName: { type: Type.STRING, description: "The customer's name, if they shared it" },
      notes: { type: Type.STRING, description: "Delivery address or other details the customer shared" },
    },
    required: ["items"],
  },
};

async function searchCatalog(userId: string, query: string) {
  const products = await db.product.findMany({
    where: {
      userId,
      active: true,
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ],
    },
    take: 10,
  });

  return products.map((p) => ({
    title: p.title,
    priceCents: p.priceCents,
    currency: p.currency,
    inStock: p.inStock,
  }));
}

async function lookupOrder(userId: string, customerInstagramId: string, orderId?: string) {
  const orders = await db.order.findMany({
    where: { userId, customerInstagramId, ...(orderId ? { id: orderId } : {}) },
    orderBy: { createdAt: "desc" },
    take: orderId ? 1 : 5,
    include: { items: true },
  });

  return orders.map((o) => ({
    id: o.id,
    status: o.status,
    totalCents: o.totalCents,
    currency: o.currency,
    items: o.items.map((i) => ({ title: i.productTitle, quantity: i.quantity })),
  }));
}

interface CreateOrderItemInput {
  productTitle: string;
  quantity?: number;
}

async function createOrder(
  userId: string,
  customerInstagramId: string,
  input: { items: CreateOrderItemInput[]; customerName?: string; notes?: string }
) {
  if (!input.items?.length) return { error: "No items given — ask the customer what they'd like to order." };

  const resolvedItems: { productId: string; productTitle: string; unitPriceCents: number; quantity: number; currency: string }[] = [];

  for (const item of input.items) {
    const quantity = Math.max(1, Math.round(item.quantity ?? 1));
    const product = await db.product.findFirst({
      where: {
        userId,
        active: true,
        title: { equals: item.productTitle, mode: "insensitive" },
      },
    });

    if (!product) {
      return { error: `No product named "${item.productTitle}" found. Use search_catalog first and use the exact title.` };
    }
    if (!product.inStock) {
      return { error: `"${product.title}" is currently out of stock — let the customer know and suggest alternatives.` };
    }

    resolvedItems.push({
      productId: product.id,
      productTitle: product.title,
      unitPriceCents: product.priceCents,
      quantity,
      currency: product.currency,
    });
  }

  const totalCents = resolvedItems.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
  const currency = resolvedItems[0].currency;

  const conversation = await db.conversation.findUnique({
    where: { userId_instagramScopedId: { userId, instagramScopedId: customerInstagramId } },
  });

  const order = await db.order.create({
    data: {
      userId,
      conversationId: conversation?.id ?? null,
      customerName: input.customerName?.slice(0, 200) ?? null,
      customerInstagramId,
      totalCents,
      currency,
      notes: input.notes?.slice(0, 2000) ?? null,
      items: {
        create: resolvedItems.map((i) => ({
          productId: i.productId,
          productTitle: i.productTitle,
          unitPriceCents: i.unitPriceCents,
          quantity: i.quantity,
        })),
      },
    },
  });

  return {
    orderId: order.id,
    status: order.status,
    totalCents,
    currency,
    items: resolvedItems.map((i) => ({ title: i.productTitle, quantity: i.quantity })),
  };
}

export async function generateReply(args: {
  userId: string;
  customerInstagramId: string;
  listenerPrompt: string;
  history: { sender: MESSAGE_SENDER; content: string }[];
}): Promise<string> {
  const ai = getGeminiClient();

  const systemInstruction = `You are a helpful customer-service assistant replying to Instagram DMs on behalf of a business. Keep replies concise (2-3 sentences, DM-appropriate). Only state facts returned by the search_catalog/lookup_order/create_order tools — never invent prices, stock, or order status. If you can't help, say so plainly rather than guessing.

You can take orders directly in the DM:
1. Use search_catalog to find the exact product and price the customer wants.
2. Recap the items, quantities, and total, and ask the customer to confirm.
3. Only after they clearly confirm, call create_order, then tell them their order id and that the team will follow up.
Never call create_order without an explicit confirmation in the conversation.

Business-specific instructions from the account owner:
${args.listenerPrompt}`;

  const contents: Content[] = args.history.map((m) => ({
    role: m.sender === "CUSTOMER" ? "user" : "model",
    parts: [{ text: m.content }],
  }));

  const tools = [{ functionDeclarations: [searchCatalogDeclaration, lookupOrderDeclaration, createOrderDeclaration] }];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: { systemInstruction, tools },
    });

    const modelParts = response.candidates?.[0]?.content?.parts ?? [];
    const functionCallParts = modelParts.filter((p) => p.functionCall);
    if (functionCallParts.length === 0) {
      return response.text ?? "Sorry, I couldn't work out a reply — a team member will follow up shortly.";
    }

    contents.push({ role: "model", parts: functionCallParts });

    const responseParts: Part[] = [];
    for (const part of functionCallParts) {
      const call = part.functionCall!;
      let result: unknown;
      if (call.name === "search_catalog") {
        result = await searchCatalog(args.userId, String(call.args?.query ?? ""));
      } else if (call.name === "lookup_order") {
        result = await lookupOrder(args.userId, args.customerInstagramId, call.args?.orderId as string | undefined);
      } else if (call.name === "create_order") {
        result = await createOrder(args.userId, args.customerInstagramId, {
          items: (call.args?.items ?? []) as CreateOrderItemInput[],
          customerName: call.args?.customerName as string | undefined,
          notes: call.args?.notes as string | undefined,
        });
      } else {
        result = { error: `Unknown tool ${call.name}` };
      }
      responseParts.push({ functionResponse: { name: call.name, response: { result } } });
    }
    contents.push({ role: "user", parts: responseParts });
  }

  return "Sorry, I'm having trouble with that right now — a team member will follow up shortly.";
}
