import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

async function main() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const models = [process.env.GEMINI_MODEL ?? "gemini-3.6-flash", "gemini-2.5-flash", "gemini-2.0-flash"];

  for (const model of models) {
    try {
      const res = await ai.models.generateContent({ model, contents: "Say hi", config: { maxOutputTokens: 10 } });
      console.log(`OK ${model} ->`, res.text?.slice(0, 40));
    } catch (e) {
      console.log(`FAIL ${model} ->`, e instanceof Error ? e.message.slice(0, 250) : String(e));
    }
  }
}

main();
