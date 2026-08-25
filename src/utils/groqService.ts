/**
 * Dedicated Groq Service Module - Nexus Plex
 * Ultra-low latency LPU AI Model Inference Engine
 * Supports Llama 3.3 70B, Llama 3.1 8B, and Mixtral 8x7B with real-time SSE streaming.
 */

import { getStoredApiKeys } from "./apiKeyStore";
import { getEffectiveSystemPrompt } from "./systemPrompt";
import { showError } from "./toast";

export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

export interface GroqMessage {
  sender: "user" | "ai" | "assistant" | "system" | string;
  text: string;
  files?: Array<{ name: string; type: string; dataUrl: string; textContent?: string }>;
}

export interface GroqStreamOptions {
  messages: GroqMessage[];
  model?: string;
  systemInstruction?: string;
  userEmail?: string;
  onChunk: (chunkText: string) => void;
  onComplete: () => void;
  onError: (errorMsg: string) => void;
  signal?: AbortSignal;
}

/**
 * Resolves the active Groq API Key securely from user storage or environment
 */
export function getSafeGroqApiKey(userEmail?: string): string {
  const userKeys = getStoredApiKeys(userEmail);
  return (
    userKeys.groq?.trim() ||
    localStorage.getItem("groq_api_key")?.trim() ||
    localStorage.getItem("groq_key")?.trim() ||
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_GROQ_API_KEY) ||
    ""
  );
}

/**
 * Maps raw model names to official Groq model IDs
 */
export function resolveGroqModelSlug(modelId?: string): string {
  if (!modelId) return DEFAULT_GROQ_MODEL;
  const clean = modelId.replace(/^groq\//i, "").trim();

  const lower = clean.toLowerCase();
  if (lower.includes("llama-3.3-70b") || lower.includes("70b-versatile")) return "llama-3.3-70b-versatile";
  if (lower.includes("llama-3.1-8b") || lower.includes("8b-instant")) return "llama-3.1-8b-instant";
  if (lower.includes("mixtral") || lower.includes("8x7b")) return "mixtral-8x7b-32768";
  if (lower.includes("deepseek-r1")) return "deepseek-r1-distill-llama-70b";
  if (lower.includes("gemma2")) return "gemma2-9b-it";

  return clean;
}

/**
 * Primary Real-Time Streaming Handler for Groq Models
 * Uses direct OpenAI-compatible fetch with SSE streaming & server fallback.
 */
export async function streamGroqChat({
  messages,
  model = DEFAULT_GROQ_MODEL,
  systemInstruction,
  userEmail,
  onChunk,
  onComplete,
  onError,
  signal,
}: GroqStreamOptions): Promise<void> {
  const groqKey = getSafeGroqApiKey(userEmail);
  const groqModel = resolveGroqModelSlug(model);

  // Friendly error and toast if key is missing
  if (!groqKey) {
    const errorNotice = "🔑 Groq API Key Required: Please add your Groq API key (gsk_...) in Settings > API Credentials to use Groq models.";
    showError(errorNotice);
    onError("Groq API key not found. Please enter your Groq API key (gsk_...) in Settings to continue.");
    return;
  }

  const sysPrompt = getEffectiveSystemPrompt(systemInstruction);

  // Format OpenAI-compatible messages array
  const formattedMessages: Array<{ role: string; content: any }> = [
    { role: "system", content: sysPrompt },
    ...messages.map((m) => {
      let content: any = m.text || "";
      if (m.files && Array.isArray(m.files) && m.files.length > 0) {
        const imageFiles = m.files.filter((f) => f.dataUrl && f.dataUrl.includes(";base64,"));
        if (imageFiles.length > 0) {
          content = [
            { type: "text", text: m.text || "" },
            ...imageFiles.map((f) => ({
              type: "image_url",
              image_url: { url: f.dataUrl },
            })),
          ];
        }
      }
      return {
        role: m.sender === "user" ? "user" : "assistant",
        content,
      };
    }),
  ];

  let hasEmittedChunk = false;

  // TIER 1: Direct client-side streaming to Groq API
  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: groqModel,
        messages: formattedMessages,
        temperature: 0.7,
        max_tokens: 4096,
        stream: true,
      }),
      signal,
    });

    if (!response.ok) {
      let errDetail = "";
      try {
        const json = await response.json();
        errDetail = json?.error?.message || json?.message || JSON.stringify(json);
      } catch {
        errDetail = await response.text().catch(() => "");
      }

      if (response.status === 401 || response.status === 403) {
        showError("Groq Authentication Failed: Invalid API key. Please check your Groq API key in Settings.");
        onError(`Groq Authentication Failed (HTTP ${response.status}): ${errDetail || "Invalid API key"}`);
        return;
      }

      if (response.status === 429) {
        showError("Groq Rate Limit Reached: Please wait a moment before sending another message.");
        onError(`Groq Rate Limit Exceeded (HTTP 429): ${errDetail || "Too many requests"}`);
        return;
      }

      throw new Error(`Groq HTTP ${response.status}: ${errDetail || response.statusText}`);
    }

    if (response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;

          const dataStr = trimmed.replace(/^data:\s*/, "");
          if (dataStr === "[DONE]") {
            onComplete();
            return;
          }

          try {
            const parsed = JSON.parse(dataStr);
            const deltaContent = parsed?.choices?.[0]?.delta?.content;
            if (deltaContent) {
              hasEmittedChunk = true;
              onChunk(deltaContent);
            }
          } catch {
            // Non-JSON line or keepalive ping
          }
        }
      }

      if (hasEmittedChunk) {
        onComplete();
        return;
      }
    }
  } catch (directErr: any) {
    if (directErr?.name === "AbortError") {
      onComplete();
      return;
    }
    console.warn("[Groq Service] Direct client stream failed, attempting server proxy fallback:", directErr);
  }

  // TIER 2: Server-Side /api/chat Proxy Streaming Fallback
  try {
    const userKeys = getStoredApiKeys(userEmail);
    userKeys.groq = groqKey;

    const sResponse = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: messages.map((m) => ({
          sender: m.sender === "user" ? "user" : "ai",
          text: m.text || "",
          files: m.files,
        })),
        model: `groq/${groqModel}`,
        systemInstruction,
        userKeys,
      }),
      signal,
    });

    if (sResponse.ok && sResponse.body) {
      const reader = sResponse.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const dataStr = trimmed.replace(/^data:\s*/, "");
          if (dataStr === "[DONE]") {
            onComplete();
            return;
          }

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.error) {
              showError(`Groq Error: ${parsed.error}`);
              onError(parsed.error);
              return;
            }
            if (parsed.text) {
              hasEmittedChunk = true;
              onChunk(parsed.text);
            }
          } catch {
            if (dataStr) {
              hasEmittedChunk = true;
              onChunk(dataStr);
            }
          }
        }
      }

      if (hasEmittedChunk) {
        onComplete();
        return;
      }
    }
  } catch (srvErr: any) {
    if (srvErr?.name === "AbortError") {
      onComplete();
      return;
    }
    console.error("[Groq Service] Server stream proxy failed:", srvErr);
    showError(`Groq Streaming Error: ${srvErr.message || "Failed to communicate with Groq API"}`);
    onError(`Groq connection error: ${srvErr.message || "Please check your network connection and Groq API key."}`);
  }
}

/**
 * Synchronous non-streaming call to Groq API
 */
export async function callGroqApi({
  messages,
  model = DEFAULT_GROQ_MODEL,
  systemInstruction,
  apiKey,
  userEmail,
  signal,
}: {
  messages: GroqMessage[];
  model?: string;
  systemInstruction?: string;
  apiKey?: string;
  userEmail?: string;
  signal?: AbortSignal;
}): Promise<string> {
  const resolvedKey = apiKey?.trim() || getSafeGroqApiKey(userEmail);
  const groqModel = resolveGroqModelSlug(model);

  if (!resolvedKey) {
    throw new Error("Groq API key required. Please enter your Groq API key in Settings.");
  }

  const sysPrompt = getEffectiveSystemPrompt(systemInstruction);
  const formattedMessages = [
    { role: "system", content: sysPrompt },
    ...messages.map((m) => ({
      role: m.sender === "user" ? "user" : "assistant",
      content: m.text || "",
    })),
  ];

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resolvedKey}`,
    },
    body: JSON.stringify({
      model: groqModel,
      messages: formattedMessages,
      temperature: 0.7,
      max_tokens: 2048,
    }),
    signal,
  });

  if (!response.ok) {
    const err = await response.text().catch(() => "");
    throw new Error(`Groq HTTP ${response.status}: ${err.slice(0, 150)}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response received from Groq");
  return text.trim();
}
