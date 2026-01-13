import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

export type AIProvider = "openai" | "gemini";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AIResponse {
  content: string;
  provider: AIProvider;
}

export async function generateChatResponse(
  messages: ChatMessage[],
  provider: AIProvider = "openai",
  options?: {
    maxTokens?: number;
    temperature?: number;
    systemPrompt?: string;
  }
): Promise<AIResponse> {
  const { maxTokens = 2048, temperature = 0.7, systemPrompt } = options || {};

  if (provider === "gemini") {
    const prompt = messages.map((m) => `${m.role}: ${m.content}`).join("\n");
    const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;

    const response = await gemini.models.generateContent({
      model: "gemini-2.5-flash",
      contents: fullPrompt,
    });

    return {
      content: response.text || "",
      provider: "gemini",
    };
  }

  const openaiMessages: OpenAI.ChatCompletionMessageParam[] = [];
  if (systemPrompt) {
    openaiMessages.push({ role: "system", content: systemPrompt });
  }
  openaiMessages.push(
    ...messages.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    }))
  );

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: openaiMessages,
    max_completion_tokens: maxTokens,
  });

  return {
    content: response.choices[0]?.message?.content || "",
    provider: "openai",
  };
}

export async function generateText(
  prompt: string,
  provider: AIProvider = "openai",
  options?: { maxTokens?: number; systemPrompt?: string }
): Promise<string> {
  const response = await generateChatResponse(
    [{ role: "user", content: prompt }],
    provider,
    options
  );
  return response.content;
}

export async function generateAdInsights(adData: {
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  cpc: number;
  roas: number;
}): Promise<string> {
  const prompt = `Analyze this Facebook ad performance and provide strategic insights:

Ad Name: ${adData.name}
Spend: $${adData.spend.toFixed(2)}
Impressions: ${adData.impressions.toLocaleString()}
Clicks: ${adData.clicks.toLocaleString()}
Conversions: ${adData.conversions}
CTR: ${(adData.ctr * 100).toFixed(2)}%
CPC: $${adData.cpc.toFixed(2)}
ROAS: ${adData.roas.toFixed(2)}x

Provide:
1. Performance assessment (1-2 sentences)
2. Key strengths
3. Areas for improvement
4. Recommended actions

Keep response concise and actionable.`;

  return generateText(prompt, "openai", {
    systemPrompt:
      "You are a Facebook Ads optimization expert. Provide data-driven insights.",
  });
}

export async function generateSupportResponse(
  userMessage: string,
  conversationHistory: ChatMessage[] = []
): Promise<string> {
  const systemPrompt = `You are a helpful customer support assistant for a vehicle marketplace platform. 
You help users with:
- Finding and searching for vehicles (RVs, boats, motorcycles, ATVs, autos, snowmobiles)
- Understanding vehicle listings and pricing
- Contacting dealers
- Account and saved search questions
- General platform navigation

Be friendly, concise, and helpful. If you don't know something specific about a listing, suggest the user contact the dealer directly.`;

  const messages: ChatMessage[] = [
    ...conversationHistory,
    { role: "user", content: userMessage },
  ];

  const response = await generateChatResponse(messages, "openai", {
    systemPrompt,
    maxTokens: 1024,
  });

  return response.content;
}
