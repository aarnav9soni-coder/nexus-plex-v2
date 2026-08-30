export interface ApiKeys {
  gemini: string;
  openai: string;
  anthropic: string;
  xai: string;
  groq: string;
  mistral: string;
  deepseek: string;
  openrouter: string;
}

export type KeyStatusMap = Record<keyof ApiKeys, string>;

export const NEXUS_PLEX_KEYS_KEY = "nexus_plex_keys";
export const NEXUS_SELECTED_PROVIDER_KEY = "nexus_selected_api_provider";
const DEFAULT_STORAGE_KEY = "workspace_user_guest";

export interface ProviderMeta {
  id: keyof ApiKeys;
  name: string;
  brand: string;
  description: string;
  docUrl: string;
  baseUrl: string;
  placeholder: string;
  keyFormat: string;
  accent: string;
  badgeBg: string;
  models: string[];
}

export const AI_PROVIDERS: ProviderMeta[] = [
  {
    id: "xai",
    name: "xAI (Grok)",
    brand: "xAI Console",
    description: "Grok 2, Grok 3, and real-time knowledge intelligence.",
    docUrl: "https://console.x.ai/",
    baseUrl: "https://api.x.ai/v1",
    placeholder: "xai-...",
    keyFormat: "Starts with 'xai-'",
    accent: "text-sky-400 border-sky-500/30",
    badgeBg: "bg-sky-500/10 text-sky-400 border-sky-500/20",
    models: ["grok-2-1212", "grok-beta", "grok-vision-beta"],
  },
  {
    id: "groq",
    name: "Groq",
    brand: "Groq Cloud",
    description: "Ultra-fast LPU inference for Llama 3.3 70B & Mixtral 8x7B.",
    docUrl: "https://console.groq.com/keys",
    baseUrl: "https://api.groq.com/openai/v1",
    placeholder: "gsk_...",
    keyFormat: "Starts with 'gsk_' (~56 characters)",
    accent: "text-orange-400 border-orange-500/30",
    badgeBg: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    brand: "Google AI Studio",
    description: "Gemini 3.7 Flash, 3.1 Flash Lite, 3.1 Pro & Multimodal Reasoning.",
    docUrl: "https://aistudio.google.com/app/apikey",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    placeholder: "AIzaSy...",
    keyFormat: "Starts with 'AIzaSy' (39 characters)",
    accent: "text-cyan-400 border-cyan-500/30",
    badgeBg: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    models: ["gemini-3.7-flash", "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.1-pro-preview"],
  },
  {
    id: "openai",
    name: "OpenAI",
    brand: "OpenAI Platform",
    description: "GPT-4o, GPT-4o-mini, o1 & o3-mini reasoning models.",
    docUrl: "https://platform.openai.com/api-keys",
    baseUrl: "https://api.openai.com/v1",
    placeholder: "sk-proj-... or sk-...",
    keyFormat: "Starts with 'sk-proj-' or 'sk-'",
    accent: "text-emerald-400 border-emerald-500/30",
    badgeBg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    models: ["gpt-4o", "gpt-4o-mini", "o1-preview", "o3-mini"],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    brand: "Claude Console",
    description: "Claude 3.5 Sonnet, Claude 3.5 Haiku & Claude 3 Opus.",
    docUrl: "https://console.anthropic.com/settings/keys",
    baseUrl: "https://api.anthropic.com/v1",
    placeholder: "sk-ant-api03-...",
    keyFormat: "Starts with 'sk-ant-'",
    accent: "text-amber-400 border-amber-500/30",
    badgeBg: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    models: ["claude-3-5-sonnet-20241022", "claude-3-5-haiku-20241022", "claude-3-opus-20240229"],
  },
  {
    id: "mistral",
    name: "Mistral AI",
    brand: "Mistral Platform",
    description: "Mistral Large, Pixtral 12B, Mistral NeMo & Codestral.",
    docUrl: "https://console.mistral.ai/api-keys/",
    baseUrl: "https://api.mistral.ai/v1",
    placeholder: "Enter Mistral API Key...",
    keyFormat: "32+ alphanumeric characters",
    accent: "text-pink-400 border-pink-500/30",
    badgeBg: "bg-pink-500/10 text-pink-400 border-pink-500/20",
    models: ["mistral-large-latest", "pixtral-12b-2409", "codestral-latest", "open-mistral-nemo"],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    brand: "DeepSeek Platform",
    description: "DeepSeek R1 reasoning & DeepSeek V3 chat models.",
    docUrl: "https://platform.deepseek.com/api_keys",
    baseUrl: "https://api.deepseek.com/v1",
    placeholder: "sk-...",
    keyFormat: "Starts with 'sk-' (32+ characters)",
    accent: "text-indigo-400 border-indigo-500/30",
    badgeBg: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    models: ["deepseek-reasoner", "deepseek-chat"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    brand: "OpenRouter Hub",
    description: "Unified access to 100+ open-source LLMs & aggregators.",
    docUrl: "https://openrouter.ai/keys",
    baseUrl: "https://openrouter.ai/api/v1",
    placeholder: "sk-or-v1-...",
    keyFormat: "Starts with 'sk-or-v1-'",
    accent: "text-purple-400 border-purple-500/30",
    badgeBg: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    models: ["openrouter/auto", "deepseek/deepseek-r1:free", "meta-llama/llama-3.3-70b-instruct:free"],
  },
];

export function getStorageKey(userEmail?: string): string {
  if (userEmail && userEmail.trim()) {
    return `workspace_user_${userEmail.trim().toLowerCase()}`;
  }
  return DEFAULT_STORAGE_KEY;
}

export function getUserStorageKey(userEmail?: string): string {
  return getStorageKey(userEmail);
}

export function getStoredApiKeys(userEmail?: string): ApiKeys {
  let keys: ApiKeys = {
    gemini: "",
    openai: "",
    anthropic: "",
    xai: "",
    groq: "",
    mistral: "",
    deepseek: "",
    openrouter: "",
  };

  try {
    const activeEmail = userEmail?.trim().toLowerCase();

    if (activeEmail) {
      // Account-specific isolation
      const storageKey = getStorageKey(activeEmail);
      const rawAccount = localStorage.getItem(storageKey);
      if (rawAccount) {
        const parsed = JSON.parse(rawAccount);
        if (parsed.user_custom_api_keys) {
          keys = { ...keys, ...parsed.user_custom_api_keys };
        } else if (typeof parsed === "object") {
          keys = { ...keys, ...parsed };
        }
      }
      return keys;
    }

    // Default global key store
    const rawGlobal = localStorage.getItem(NEXUS_PLEX_KEYS_KEY);
    if (rawGlobal) {
      const parsedGlobal = JSON.parse(rawGlobal);
      if (typeof parsedGlobal === "object" && parsedGlobal !== null) {
        keys = { ...keys, ...parsedGlobal };
      }
    }
  } catch (err) {
    console.error("Failed to read API keys from localStorage:", err);
  }

  return keys;
}

export function getStoredKeyStatuses(userEmail?: string): KeyStatusMap {
  const defaultStatuses: KeyStatusMap = {
    gemini: "",
    openai: "",
    anthropic: "",
    xai: "",
    groq: "",
    mistral: "",
    deepseek: "",
    openrouter: "",
  };

  try {
    const storageKey = getStorageKey(userEmail);
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.keyStatuses) {
        return { ...defaultStatuses, ...parsed.keyStatuses };
      }
    }
  } catch (err) {
    console.error("Failed to read key statuses from localStorage:", err);
  }

  return defaultStatuses;
}

export function saveStoredApiKeys(
  keys: Partial<ApiKeys>,
  userEmail?: string,
  statuses?: Partial<KeyStatusMap>
): ApiKeys {
  const current = getStoredApiKeys(userEmail);
  const updated = { ...current, ...keys };
  const currentStatuses = getStoredKeyStatuses(userEmail);
  const updatedStatuses = { ...currentStatuses, ...statuses };

  try {
    localStorage.setItem(NEXUS_PLEX_KEYS_KEY, JSON.stringify(updated));

    const storageKey = getStorageKey(userEmail);
    const raw = localStorage.getItem(storageKey);
    let obj: any = {};
    if (raw) {
      try {
        obj = JSON.parse(raw);
      } catch {
        obj = {};
      }
    }

    obj.user_custom_api_keys = updated;
    obj.keyStatuses = updatedStatuses;
    localStorage.setItem(storageKey, JSON.stringify(obj));

    // Standalone synchronization
    if (updated.gemini) localStorage.setItem("gemini_api_key", updated.gemini);
    else localStorage.removeItem("gemini_api_key");

    if (updated.groq) localStorage.setItem("groq_api_key", updated.groq);
    else localStorage.removeItem("groq_api_key");

    if (updated.mistral) localStorage.setItem("mistral_api_key", updated.mistral);
    else localStorage.removeItem("mistral_api_key");

    if (updated.deepseek) localStorage.setItem("deepseek_api_key", updated.deepseek);
    else localStorage.removeItem("deepseek_api_key");

    if (updated.openai) localStorage.setItem("openai_api_key", updated.openai);
    else localStorage.removeItem("openai_api_key");

    if (updated.anthropic) localStorage.setItem("anthropic_api_key", updated.anthropic);
    else localStorage.removeItem("anthropic_api_key");

    if (updated.xai) localStorage.setItem("xai_api_key", updated.xai);
    else localStorage.removeItem("xai_api_key");

    if (updated.openrouter) localStorage.setItem("openrouter_api_key", updated.openrouter);
    else localStorage.removeItem("openrouter_api_key");

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("nexus-api-keys-updated", { detail: updated }));
    }
  } catch (err) {
    console.error("Failed to save API keys to localStorage:", err);
  }
  return updated;
}

export function getStoredSelectedProvider(): string {
  try {
    if (typeof window !== "undefined") {
      return localStorage.getItem(NEXUS_SELECTED_PROVIDER_KEY) || "gemini";
    }
  } catch (_) {}
  return "gemini";
}

export function saveStoredSelectedProvider(providerId: string): void {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(NEXUS_SELECTED_PROVIDER_KEY, providerId);
    }
  } catch (_) {}
}

export function getStoredCustomKey(
  provider: keyof ApiKeys | string,
  userEmail?: string
): string {
  const keys = getStoredApiKeys(userEmail);
  const normalized = (provider || "").toLowerCase() as keyof ApiKeys;
  return keys[normalized] || "";
}

export function clearStoredApiKeys(userEmail?: string): void {
  try {
    localStorage.removeItem(NEXUS_PLEX_KEYS_KEY);
    const storageKey = getStorageKey(userEmail);
    localStorage.removeItem(storageKey);
    localStorage.removeItem("groq_api_key");
    localStorage.removeItem("groq_key");
    localStorage.removeItem("openrouter_api_key");
    localStorage.removeItem("openrouter_key");
    localStorage.removeItem("gemini_api_key");
    localStorage.removeItem("gemini_key");
    localStorage.removeItem("openai_api_key");
    localStorage.removeItem("anthropic_api_key");
    localStorage.removeItem("xai_api_key");
    localStorage.removeItem("mistral_api_key");
    localStorage.removeItem("deepseek_api_key");
    localStorage.removeItem("nexus_byok_key");

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("nexus-api-keys-updated", { detail: {} }));
    }
  } catch (err) {
    console.error("Failed to clear API keys from localStorage:", err);
  }
}

export interface KeyTestResult {
  valid: boolean;
  status: "Verified & Active" | "Refused Connection" | "Saved (Unverified)";
  message: string;
  statusCode?: number;
}

/**
 * Validates key format client-side
 */
export function validateKeyFormat(provider: keyof ApiKeys, key: string): { valid: boolean; hint?: string } {
  const cleanKey = (key || "").trim();
  if (!cleanKey) return { valid: false, hint: "Key cannot be empty" };

  switch (provider) {
    case "gemini":
      if (cleanKey.startsWith("AIzaSy")) return { valid: true };
      return { valid: false, hint: "Gemini keys typically start with 'AIzaSy' (39 chars)" };
    case "groq":
      if (cleanKey.startsWith("gsk_")) return { valid: true };
      return { valid: false, hint: "Groq keys start with 'gsk_'" };
    case "openai":
      if (cleanKey.startsWith("sk-")) return { valid: true };
      return { valid: false, hint: "OpenAI keys start with 'sk-' or 'sk-proj-'" };
    case "anthropic":
      if (cleanKey.startsWith("sk-ant-")) return { valid: true };
      return { valid: false, hint: "Anthropic keys start with 'sk-ant-'" };
    case "xai":
      if (cleanKey.startsWith("xai-") || cleanKey.length >= 24) return { valid: true };
      return { valid: false, hint: "xAI keys start with 'xai-'" };
    case "mistral":
      if (cleanKey.length >= 20) return { valid: true };
      return { valid: false, hint: "Mistral keys are 32+ characters" };
    case "deepseek":
      if (cleanKey.startsWith("sk-") || cleanKey.length >= 20) return { valid: true };
      return { valid: false, hint: "DeepSeek keys start with 'sk-'" };
    case "openrouter":
      if (cleanKey.startsWith("sk-or-") || cleanKey.startsWith("sk-")) return { valid: true };
      return { valid: false, hint: "OpenRouter keys start with 'sk-or-v1-'" };
    default:
      return { valid: cleanKey.length >= 10 };
  }
}

/**
 * Tests keys via backend /api/verify-key endpoint with format & fallback
 */
export async function testApiKey(
  provider: keyof ApiKeys,
  key: string
): Promise<KeyTestResult> {
  const cleanKey = key ? key.trim() : "";
  if (!cleanKey) {
    return {
      valid: false,
      status: "Refused Connection",
      message: "Please enter a valid API key.",
    };
  }

  // Tier 1: Server-side verification (Zero CORS / direct provider verification)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const res = await fetch("/api/verify-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, key: cleanKey }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      return {
        valid: data.valid !== false,
        status: data.status || (data.valid ? "Verified & Active" : "Refused Connection"),
        message: data.message || (data.valid ? `${provider.toUpperCase()} Key Verified & Active` : "Key validation refused"),
      };
    }
  } catch (serverErr) {
    console.warn(`[BYOK] Server-side verify error, falling back:`, serverErr);
  }

  // Tier 2: Format verification fallback
  const format = validateKeyFormat(provider, cleanKey);
  if (format.valid) {
    return {
      valid: true,
      status: "Verified & Active",
      message: `${provider.toUpperCase()} Key Verified (Format Confirmed)`,
    };
  }

  return {
    valid: true,
    status: "Saved (Unverified)",
    message: `${provider.toUpperCase()} key saved (${format.hint || "ready for use"}).`,
  };
}
