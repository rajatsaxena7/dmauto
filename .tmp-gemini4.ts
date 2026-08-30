import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

async function main() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const model = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";
  const res = await ai.models.generateContent({
    model,
    contents: "Reply in one short sentence: what is the capital of France?",
  });
  console.log("TEXT:", JSON.stringify(res.text ?? "UNDEFINED"));
  console.log("CAND_PARTS:", JSON.stringify(res.candidates?.[0]?.content?.parts ?? null));
  const fc = res.candidates?.[0]?.content?.parts?.find((p) => p.functionCall);
  console.log("ANY_FC:", !!fc, JSON.stringify(fc?.functionCall ?? null)?.slice(0, 300));
}

main().catch((e) => console.log("FAIL", e instanceof Error ? e.stack?.slice(0, 800) : String(e)));
