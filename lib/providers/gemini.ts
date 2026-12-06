import { GoogleGenerativeAI } from "@google/generative-ai";

/**
 * Gemini provider adapter.
 * Only lib/llm.ts may call an AI provider; this module is the single
 * implementation for the Gemini backend. It never logs request bodies.
 */

export interface GeminiProviderConfig {
  apiKey: string;
  model: string;
}

export class GeminiProvider {
  private client: GoogleGenerativeAI;
  private modelName: string;

  constructor(config: GeminiProviderConfig) {
    this.client = new GoogleGenerativeAI(config.apiKey);
    this.modelName = config.model;
  }

  async call({
    system,
    prompt,
    imageBase64,
    structured = false,
  }: {
    system: string;
    prompt: string;
    imageBase64?: string;
    structured?: boolean;
  }): Promise<string> {
    const model = this.client.getGenerativeModel({
      model: this.modelName,
      ...(structured
        ? {
            generationConfig: {
              responseMimeType: "application/json",
            },
          }
        : {}),
    });

    const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
      { text: system + "\n\n" + prompt },
    ];

    if (imageBase64) {
      parts.push({
        inlineData: { data: imageBase64, mimeType: "image/jpeg" },
      });
    }

    const result = await model.generateContent(parts);
    const response = await result.response;
    return response.text();
  }
}
