/**
 * Fallback provider placeholder.
 *
 * Configure FALLBACK_PROVIDER in env to wire a second provider here.
 * The shape mirrors GeminiProvider so llm.ts can treat both uniformly.
 *
 * For now, this throws LLMUnavailableError when no fallback is configured,
 * which llm.ts converts into a friendly UI error.
 */

export interface FallbackProviderConfig {
  apiKey?: string;
  model?: string;
}

export class FallbackProvider {
  private readonly configured: boolean;

  constructor(config?: FallbackProviderConfig) {
    this.configured = Boolean(config?.apiKey);
  }

  async call({
    system,
    prompt,
    imageBase64,
  }: {
    system: string;
    prompt: string;
    imageBase64?: string;
  }): Promise<string> {
    if (!this.configured) {
      throw new Error("No fallback provider configured");
    }
    throw new Error("Fallback provider not implemented");
  }
}
