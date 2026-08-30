/**
 * Image Generation Engine - Nexus Plex
 * High-Quality Imagen 3 / Gemini & Flux Pro Pipeline
 * Directly translates user natural language into photorealistic visual outputs.
 */

import { getStoredUser } from "./userStore";

export interface ImageOptions {
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3" | "3:4" | string;
  seed?: number;
  style?: string;
  mood?: string;
  customApiKey?: string;
}

export interface ImageGenerationResult {
  url: string;
  prompt: string;
  enhancedPrompt: string;
  model: string;
  aspectRatio?: string;
}

/**
 * Automatically expands user prompt with lighting, detail, and quality boosters
 */
export function buildEnhancedPrompt(prompt: string, style?: string, mood?: string): string {
  const cleanPrompt = (prompt || "").trim();
  if (!cleanPrompt) return "photorealistic, hyper-detailed, 8k resolution, cinematic lighting, ultra-sharp focus, highly detailed texture, masterpiece";

  const styleModifier = style && style !== "Default" ? `, ${style} style` : "";
  const moodModifier = mood && mood !== "Default" ? `, ${mood} lighting and mood` : "";

  const qualityBoosters = "photorealistic, hyper-detailed, 8k resolution, cinematic lighting, ultra-sharp focus, highly detailed texture, masterpiece, 35mm lens, pristine quality";

  return `${cleanPrompt}${styleModifier}${moodModifier}, ${qualityBoosters}`;
}

/**
 * Generates a high-resolution image with automatic prompt expansion and 100% free-tier failover
 */
export async function generateImage(
  userPrompt: string,
  options: ImageOptions = {}
): Promise<ImageGenerationResult> {
  const rawPrompt = (userPrompt || "").trim();
  const ratio = options.aspectRatio || "1:1";
  const enhancedPrompt = buildEnhancedPrompt(rawPrompt, options.style, options.mood);

  // Map aspect ratio to standard high-resolution output
  let width = 1024;
  let height = 1024;

  if (ratio === "16:9") {
    width = 1344;
    height = 768;
  } else if (ratio === "9:16") {
    width = 768;
    height = 1344;
  } else if (ratio === "4:3") {
    width = 1152;
    height = 864;
  } else if (ratio === "3:4") {
    width = 864;
    height = 1152;
  }

  // Resolve client-side or BYOK Gemini key
  const storedUser = getStoredUser();
  const clientKey =
    options.customApiKey ||
    storedUser?.geminiApiKey ||
    storedUser?.apiKeys?.gemini ||
    (typeof window !== "undefined" ? localStorage.getItem("gemini_api_key") || localStorage.getItem("nexus_byok_key") : null);

  // 1. Primary Engine: Backend API route with Google Imagen 3 / Gemini SDK
  try {
    const res = await fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: rawPrompt,
        aspectRatio: ratio,
        style: options.style,
        mood: options.mood,
        customApiKey: clientKey || undefined,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.url) {
        return {
          url: data.url,
          prompt: rawPrompt,
          enhancedPrompt: data.enhancedPrompt || enhancedPrompt,
          model: data.model || "Google Imagen 3 (HD)",
          aspectRatio: ratio,
        };
      }
    }
  } catch (err) {
    console.warn("[ImageEngine] Primary Imagen route fallback to Flux Pro:", err);
  }

  // 2. High-Fidelity Photorealistic Flux Pro Diffusion with dynamic seed & quality boosters
  const seed = options.seed ?? Math.floor(Math.random() * 10000000);
  const encodedPrompt = encodeURIComponent(enhancedPrompt);
  const negativePrompt = encodeURIComponent("watermark, signature, text, logo, blurry, low-res, deformed, bad anatomy, artifacts");
  const fluxUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true&negative=${negativePrompt}`;

  return {
    url: fluxUrl,
    prompt: rawPrompt,
    enhancedPrompt,
    model: "Flux Pro HD (Diffusion Engine)",
    aspectRatio: ratio,
  };
}

/**
 * Downloads full resolution image file
 */
export async function downloadImage(url: string, filename?: string): Promise<void> {
  const targetFilename = filename || `nexus_image_${Date.now()}.png`;
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) throw new Error("Failed to fetch image");
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = targetFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  } catch {
    const a = document.createElement("a");
    a.href = url;
    a.download = targetFilename;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

export default {
  generateImage,
  downloadImage,
};
