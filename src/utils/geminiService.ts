/**
 * Gemini Service & Unified Model Gateway Module - Nexus Plex
 * Handles intelligent routing across Gemini, OpenRouter, and Zero-Config Fallbacks.
 */

import { getStoredApiKeys } from "./apiKeyStore";
import { getExecutionMode } from "./executionStore";
import { getApiModelId } from "./modelConfig";
import { streamOpenRouterChat } from "./openRouterClient";
import { streamGroqChat } from "./groqService";
import { getEffectiveSystemPrompt } from "./systemPrompt";

export interface GeminiStreamOptions {
  messages: Array<{
    sender: "user" | "ai" | "assistant" | "system" | string;
    text: string;
    files?: Array<{ name: string; type: string; dataUrl: string; textContent?: string }>;
  }>;
  model?: string;
  systemInstruction?: string;
  userEmail?: string;
  onChunk: (chunkText: string) => void;
  onComplete: () => void;
  onError: (errorMsg: string) => void;
  signal?: AbortSignal;
}

/**
 * Resolves API Key strictly from user's account storage
 */
export function getSafeGeminiApiKey(userEmail?: string): string {
  const userKeys = getStoredApiKeys(userEmail);
  return userKeys.gemini?.trim() || "";
}

/**
 * Core Streaming API Handler for Nexus Plex with Live Multi-Model Resilience
 */
export async function streamGeminiChat({
  messages,
  model = "gemini-3.7-flash",
  systemInstruction,
  userEmail,
  onChunk,
  onComplete,
  onError,
  signal,
}: GeminiStreamOptions): Promise<void> {
  const modelId = getApiModelId(model);
  const effectiveSystemInstruction = getEffectiveSystemPrompt(systemInstruction);

  // Check if this is a Groq model
  const isGroqModel =
    modelId.startsWith("groq/") ||
    modelId === "llama-3.3-70b-versatile" ||
    modelId === "llama-3.1-8b-instant" ||
    modelId === "mixtral-8x7b-32768";

  if (isGroqModel) {
    try {
      await streamGroqChat({
        messages,
        model: modelId,
        systemInstruction: effectiveSystemInstruction,
        userEmail,
        onChunk,
        onComplete,
        onError,
        signal,
      });
      return;
    } catch (groqErr: any) {
      console.warn("[Nexus Router] Groq stream error, falling back to server route:", groqErr);
    }
  }

  const isExternalModel =
    !modelId.startsWith("gemini") ||
    modelId.includes("gpt") ||
    modelId.includes("claude") ||
    modelId.includes("deepseek") ||
    modelId.includes("llama") ||
    modelId.includes("grok");

  // If this is an external model, directly utilize the OpenRouter / Pollinations zero-config streamer
  if (isExternalModel) {
    try {
      await streamOpenRouterChat({
        messages,
        model: modelId,
        systemInstruction: effectiveSystemInstruction,
        userEmail,
        onChunk,
        onComplete,
        onError,
        signal,
      });
      return;
    } catch (extErr: any) {
      console.warn("[Nexus Router] OpenRouter client stream error, falling back to server route:", extErr);
    }
  }

  // Network Console Diagnostics
  console.log("[Nexus Router] Sending payload to model:", modelId);

  let hasEmittedChunk = false;

  try {
    const userKeys = getStoredApiKeys(userEmail);

    const formattedMessages = messages.map((m) => ({
      sender: m.sender === "user" ? "user" : "ai",
      text: m.text || "",
      files: m.files,
    }));

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: formattedMessages,
        model: modelId,
        systemInstruction: effectiveSystemInstruction,
        userKeys,
        executionMode: getExecutionMode(),
      }),
      signal,
    });

    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return false;

        const dataStr = trimmed.replace(/^data:\s*/, "");
        if (dataStr === "[DONE]") {
          return true;
        }

        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.isFallbackFailure) {
            console.warn("[Nexus Router] Server default fallback key unavailable:", parsed.error);
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("nexus-fallback-key-failed", {
                  detail: {
                    provider: parsed.provider || "gemini",
                    error: parsed.error,
                    reason: parsed.reason,
                    messages,
                    model: modelId,
                    systemInstruction,
                    userEmail,
                  },
                })
              );
            }
            onError(parsed.error || "The default server key is currently unavailable or rate-limited. Please enter your personal API key to continue seamlessly.");
            return true;
          }
          if (parsed.isPersonalKeyFailure) {
            console.warn("[Nexus Router] User personal API key failure:", parsed.error);
            onError(parsed.error);
            return true;
          }
          if (parsed.error) {
            console.warn("[Nexus Router] Server stream error:", parsed.error);
            if (parsed.error.includes("default server key is currently unavailable") || parsed.error.includes("API key")) {
              if (typeof window !== "undefined") {
                window.dispatchEvent(
                  new CustomEvent("nexus-fallback-key-failed", {
                    detail: {
                      provider: "gemini",
                      error: parsed.error,
                      messages,
                      model: modelId,
                      systemInstruction,
                      userEmail,
                    },
                  })
                );
              }
              onError(parsed.error);
              return true;
            }
            // If general error, let zero-config failover attempt
            return false;
          }
          if (parsed.text) {
            hasEmittedChunk = true;
            onChunk(parsed.text);
          }
        } catch {
          if (dataStr && dataStr !== "[DONE]") {
            hasEmittedChunk = true;
            onChunk(dataStr);
          }
        }
        return false;
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";

        for (const line of lines) {
          const isDone = processLine(line);
          if (isDone) {
            onComplete();
            return;
          }
        }
      }

      if (buffer.trim()) {
        processLine(buffer);
      }

      if (hasEmittedChunk) {
        onComplete();
        return;
      }
    }
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      onComplete();
      return;
    }
    console.warn("[Nexus Router] Primary /api/chat error, attempting direct client fallback:", err);
  }

  // Fallback 1: Direct Client Gemini REST API Stream if API key exists in environment or storage
  const directApiKey = getSafeGeminiApiKey(userEmail);
  if (directApiKey) {
    try {
      const activeGeminiModel = modelId.startsWith("gemini") ? modelId : "gemini-3.7-flash";
      const directUrl = `https://generativelanguage.googleapis.com/v1beta/models/${activeGeminiModel}:streamGenerateContent?alt=sse&key=${directApiKey}`;
      
      const contents = messages.map((m) => ({
        role: m.sender === "user" ? "user" : "model",
        parts: [{ text: m.text || "" }],
      }));

      const directRes = await fetch(directUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined,
          generationConfig: {
            temperature: 0.7,
            thinkingConfig: {
              thinkingBudget: 0,
            },
          },
        }),
        signal,
      });

      if (directRes.ok && directRes.body) {
        const reader = directRes.body.getReader();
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
            try {
              const parsed = JSON.parse(dataStr);
              const textChunk = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
              if (textChunk) {
                hasEmittedChunk = true;
                onChunk(textChunk);
              }
            } catch {}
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
      console.warn("[Nexus Router] Direct Gemini REST fallback failed:", directErr);
    }
  }

  // Fallback 2: Stream through Zero-Config OpenRouter / Pollinations proxy
  try {
    await streamOpenRouterChat({
      messages,
      model: modelId,
      systemInstruction,
      userEmail,
      onChunk,
      onComplete,
      onError,
      signal,
    });
    return;
  } catch (finalErr: any) {
    if (finalErr?.name === "AbortError") {
      onComplete();
      return;
    }
    console.warn("[Nexus Router] Zero-config stream fallback failed:", finalErr);
  }

  // Fail-safe graceful text delivery
  const lastPrompt = messages.slice().reverse().find((m) => m.sender === "user")?.text || "your query";
  onChunk(`Nexus Plex is ready to assist with "${lastPrompt.slice(0, 40)}". You can configure custom API keys in Settings anytime.`);
  onComplete();
}

