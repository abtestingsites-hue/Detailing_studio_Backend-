import { AIProvider } from './AIProvider';
import { LocalEngineProvider } from './LocalEngineProvider';
import { GeminiProvider } from './GeminiProvider';
import { OpenAIProvider } from './OpenAIProvider';

export * from './AIProvider';
export * from './LocalEngineProvider';
export * from './GeminiProvider';
export * from './OpenAIProvider';

export function getAIProvider(providerName?: string): AIProvider {
  const selected = (providerName || process.env.AI_PROVIDER || 'LOCAL_ENGINE').toUpperCase();

  if (selected === 'GEMINI' || selected === 'GOOGLE_GEMINI') {
    if (process.env.GEMINI_API_KEY) return new GeminiProvider();
  }

  if (selected === 'OPENAI') {
    if (process.env.OPENAI_API_KEY) return new OpenAIProvider();
  }

  // Default robust fallback: local deterministic engine
  return new LocalEngineProvider();
}

