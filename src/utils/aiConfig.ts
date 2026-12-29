export type AiProvider = 'none' | 'openai' | 'gemini';

export interface LocalAiConfig {
  provider: AiProvider;
  apiKey: string;
  model: string;
}

const AI_CONFIG_KEY = 'golden_deer_ai_config_v1';

export const DEFAULT_AI_CONFIG: LocalAiConfig = {
  provider: 'none',
  apiKey: '',
  model: '',
};

export function loadLocalAiConfig(): LocalAiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LocalAiConfig>;
    const provider: AiProvider =
      parsed.provider === 'openai' || parsed.provider === 'gemini' ? parsed.provider : 'none';
    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model: typeof parsed.model === 'string' ? parsed.model.trim() : '',
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveLocalAiConfig(cfg: LocalAiConfig): void {
  try {
    localStorage.setItem(
      AI_CONFIG_KEY,
      JSON.stringify({
        provider: cfg.provider,
        apiKey: cfg.apiKey.trim(),
        model: cfg.model.trim(),
      }),
    );
  } catch {
    // ignore storage errors
  }
}

export function hasActiveAiKey(cfg: LocalAiConfig): boolean {
  return cfg.provider !== 'none' && cfg.apiKey.trim().length > 8;
}
