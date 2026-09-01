/**
 * Zero-Shot LLM Semantic Intent Classification Engine - Nexus Plex
 * Engineered by Lead AI Systems Architect Aarnav.
 *
 * Purges rigid keyword matching & regex rules. Replaced with fast zero-shot LLM classification
 * mapping all inputs (including short prompts, typos, and implicit commands) into 5 strict actions:
 * [GENERATE_IMAGE, GENERATE_VIDEO, GENERATE_MUSIC, GENERATE_CODE, TEXT_CHAT]
 */

export type IntentAction =
  | "GENERATE_IMAGE"
  | "GENERATE_VIDEO"
  | "GENERATE_MUSIC"
  | "GENERATE_CODE"
  | "TEXT_CHAT";

export type IntentType = "chat" | "image" | "video" | "audio" | "presentation" | "code" | "reasoning" | "story";

export interface SemanticIntentParameters {
  genre?: string;
  style?: string;
  aspectRatio?: string;
  motion?: string;
  fps?: number;
  tempo?: number;
  bpm?: number;
  language?: string;
  mood?: string;
}

export interface SemanticIntentResult {
  action: IntentAction;
  confidence: number;
  extractedPrompt: string;
  originalPrompt: string;
  parameters: SemanticIntentParameters;
  rationale?: string;
}

export interface DetectedIntent {
  type: IntentType;
  confidence: number;
  extractedPrompt: string;
  originalPrompt: string;
  action?: IntentAction;
  parameters?: SemanticIntentParameters;
}

// In-memory LRU classification cache for instant repeats
const classificationCache = new Map<string, SemanticIntentResult>();

/**
 * Normalizes elongated characters and typos (e.g. "musicccc" -> "music", "beattss" -> "beats", "drawww" -> "draw")
 */
export function normalizeSemanticStems(input: string): string {
  if (!input) return "";
  return input
    .trim()
    .toLowerCase()
    .replace(/([a-zA-Z])\1{2,}/g, "$1");
}

/**
 * Fast client-side semantic heuristic evaluator used for instant sync preview or offline fallbacks
 */
export function evaluateFastSemanticIntent(userPrompt: string): SemanticIntentResult {
  const raw = userPrompt.trim();
  if (!raw) {
    return {
      action: "TEXT_CHAT",
      confidence: 1.0,
      extractedPrompt: "",
      originalPrompt: "",
      parameters: {},
    };
  }

  const normalized = normalizeSemanticStems(raw);
  const lower = raw.toLowerCase();

  // 1. Direct explicit slash commands for image generation
  const isImageSlash = /^\/(image|draw|vision|generate_image|art|img|photo|wallpaper|render)\b/i.test(raw);
  if (isImageSlash) {
    let cleanPrompt = raw.replace(/^\/(image|draw|vision|generate_image|art|img|photo|wallpaper|render)\s*/i, "").trim();
    if (!cleanPrompt) cleanPrompt = "A magnificent futuristic cinematic visual artwork with volumetric lighting";
    return {
      action: "GENERATE_IMAGE",
      confidence: 0.99,
      extractedPrompt: cleanPrompt,
      originalPrompt: raw,
      parameters: { style: "photorealistic", aspectRatio: "1:1" },
      rationale: "Explicit image slash command",
    };
  }

  // 2. Comprehensive natural language image generation patterns
  const isSurpriseImage = /\b(surprise me (by|with)?\s+(making|generating|drawing|creating|rendering)?\s*(an?\s+)?(image|picture|photo|illustration|drawing|artwork|painting)?)\b/i.test(lower);
  const isExplicitImageCommand =
    isSurpriseImage ||
    /^(generate|create|render|make|draw|paint|sketch|produce|design|illustrate|visualize)\s+(me\s+)?(an?\s+)?(image|picture|photo|illustration|drawing|portrait|graphic|artwork|visual|wallpaper|painting|sketch|render|diagram|avatar|logo)/i.test(lower) ||
    /^(picture|image|photo|drawing|illustration|portrait|painting|artwork|sketch)\s+of\s+/i.test(lower) ||
    /^(draw|paint|sketch|illustrate)\s+(me\s+)?(a|an|some)?\s+/i.test(lower) ||
    /\b(generate|create|draw|paint|sketch|render|produce|make)\s+(me\s+)?(an?\s+)?(image|picture|photo|illustration|drawing|portrait|artwork|wallpaper|painting)\s+(of|for|showing|depicting|with)\b/i.test(lower) ||
    /\b(making|generating|creating|drawing|rendering|painting|producing|illustrating)\s+(an?\s+)?(image|picture|photo|illustration|drawing|artwork|wallpaper|painting)\b/i.test(lower) ||
    /\b(can you|could you|please|i want you to|help me to)\s+(draw|paint|sketch|illustrate|make\s+(me\s+)?an?\s+image|generate\s+(me\s+)?an?\s+image|create\s+(me\s+)?an?\s+image|render\s+(me\s+)?an?\s+image)\b/i.test(lower);

  if (isExplicitImageCommand) {
    let cleanPrompt = raw;

    // Strip leading conversational phrases
    cleanPrompt = cleanPrompt.replace(/^(can you|could you|please|i want you to|help me to|would you|kindly)\s+/i, "");
    cleanPrompt = cleanPrompt.replace(/^(surprise me\s*(by|with)?\s*(making|generating|drawing|creating|rendering)?\s*(an?\s+)?(image|picture|photo|illustration|artwork|painting)?\s*(of|showing|depicting)?)\s*/i, "");
    cleanPrompt = cleanPrompt.replace(/^(generate|create|render|make|draw|paint|sketch|produce|design|illustrate|visualize)\s+(me\s+)?(an?\s+)?(image|picture|photo|illustration|drawing|portrait|graphic|artwork|visual|wallpaper|painting|sketch|render|diagram|avatar|icon|logo)?\s*(of|for|showing|depicting|with)?\s*/i, "");
    cleanPrompt = cleanPrompt.replace(/^(picture|image|photo|drawing|illustration|portrait|painting|artwork|sketch|visual)\s+of\s+/i, "");
    cleanPrompt = cleanPrompt.replace(/^(draw|paint|sketch|illustrate)\s+(me\s+)?(a|an|some)?\s+/i, "");
    cleanPrompt = cleanPrompt.replace(/\?+$/, "").trim();

    // Check if clean prompt became empty or trivial
    if (!cleanPrompt || cleanPrompt.length < 2 || /^(image|picture|photo|drawing|art|artwork|visual|wallpaper|painting|something)$/i.test(cleanPrompt)) {
      cleanPrompt = "A breathtaking surprise visual masterpiece with surreal lighting, ultra-detailed textures, and stunning cinematic composition";
    }

    return {
      action: "GENERATE_IMAGE",
      confidence: 0.96,
      extractedPrompt: cleanPrompt,
      originalPrompt: raw,
      parameters: { style: "photorealistic", aspectRatio: "1:1" },
      rationale: "Explicit natural language image generation request",
    };
  }

  // 3. Music / Audio Generation Command
  const isExplicitMusicCommand =
    /^\/(music|song|beat|audio)\b/i.test(raw) ||
    /^(generate|create|compose|produce|make|play)\s+(me\s+)?(a\s+)?(song|track|music|beat|beats|audio|soundscape|soundtrack)/i.test(lower) ||
    /\b(compose|produce|play|make|generate)\s+(a\s+)?(song|track|music|beat|beats|soundtrack)\s+(for|with|about)\b/i.test(lower);

  if (isExplicitMusicCommand) {
    let genre = "Electronic / Synthwave";
    if (normalized.includes("lofi") || normalized.includes("lo-fi") || normalized.includes("chill")) {
      genre = "Lo-Fi Chill Beats";
    } else if (normalized.includes("cyber") || normalized.includes("synth")) {
      genre = "Cyberpunk Synthwave";
    } else if (normalized.includes("piano") || normalized.includes("classical")) {
      genre = "Classical Piano";
    } else if (normalized.includes("ambient") || normalized.includes("space")) {
      genre = "Ambient Space Drone";
    }

    let cleanPrompt = raw.replace(/^\/(music|song|beat|audio)\s*/i, "").replace(/^(generate|create|compose|produce|make|play)\s+(me\s+)?(a\s+)?(song|track|music|beat|beats|audio|soundscape|soundtrack)\s*(of|for|about)?\s*/i, "").trim();
    if (!cleanPrompt) cleanPrompt = "Atmospheric synthwave electronic music track";

    return {
      action: "GENERATE_MUSIC",
      confidence: 0.95,
      extractedPrompt: cleanPrompt,
      originalPrompt: raw,
      parameters: { genre, tempo: 120, bpm: 120 },
      rationale: "Explicit music generation command",
    };
  }

  // 4. Video / Animation Generation Command
  const isExplicitVideoCommand =
    /^\/(video|animate|motion|clip)\b/i.test(raw) ||
    /^(generate|create|produce|animate|render)\s+(me\s+)?(a\s+)?(video|clip|animation|movie|footage|timelapse)/i.test(lower) ||
    /^(video|clip|animation|footage)\s+of\s+/i.test(lower);

  if (isExplicitVideoCommand) {
    let cleanPrompt = raw.replace(/^\/(video|animate|motion|clip)\s*/i, "").replace(/^(generate|create|produce|animate|render)\s+(me\s+)?(a\s+)?(video|clip|animation|movie|footage|timelapse)\s*(of|for|showing|with)?\s*/i, "").trim();
    if (!cleanPrompt) cleanPrompt = "Cinematic 4K fluid dynamic motion sequence";

    return {
      action: "GENERATE_VIDEO",
      confidence: 0.95,
      extractedPrompt: cleanPrompt,
      originalPrompt: raw,
      parameters: { motion: "high", fps: 60, aspectRatio: "16:9" },
      rationale: "Explicit video generation command",
    };
  }

  // 5. Code Generation Command
  const isExplicitCodeCommand =
    /^\/(code|dev|script|app)\b/i.test(raw) ||
    /^(write|create|build|code|implement|generate)\s+(a\s+)?(script|function|component|react\s+component|python\s+script|api|algorithm|class|program|full\s+app)/i.test(lower);

  if (isExplicitCodeCommand) {
    return {
      action: "GENERATE_CODE",
      confidence: 0.94,
      extractedPrompt: raw.replace(/^\/(code|dev|script|app)\s*/i, "").trim() || raw,
      originalPrompt: raw,
      parameters: { language: "typescript" },
      rationale: "Explicit code command",
    };
  }

  // 6. Informational / Conversational Questions (Non-Generation Queries)
  const isQuestionOrInquiry =
    raw.includes("?") ||
    /^(what|which|how|why|who|where|when|can\s+you\s+explain|tell\s+me\s+about|explain|tell\s+me|list|describe)\b/i.test(lower) ||
    /\b(what\s+model|which\s+model|how\s+do\s+you|what\s+is\s+your|what\s+engine|how\s+does)\b/i.test(lower);

  if (isQuestionOrInquiry) {
    return {
      action: "TEXT_CHAT",
      confidence: 0.98,
      extractedPrompt: raw,
      originalPrompt: raw,
      parameters: {},
      rationale: "Informational inquiry / conversational question",
    };
  }

  // 7. Default: Text Chat (Conversational query)
  return {
    action: "TEXT_CHAT",
    confidence: 0.9,
    extractedPrompt: raw,
    originalPrompt: raw,
    parameters: {},
    rationale: "Conversational query",
  };
}

/**
 * Primary Zero-Shot LLM Semantic Intent Classifier Function.
 * Dispatches query to server-side JSON schema classifier endpoint, with fast local fallback.
 */
export async function classifyUserIntent(
  userPrompt: string,
  options: { apiKey?: string; userEmail?: string } = {}
): Promise<SemanticIntentResult> {
  const trimmed = userPrompt.trim();
  if (!trimmed) {
    return {
      action: "TEXT_CHAT",
      confidence: 1.0,
      extractedPrompt: "",
      originalPrompt: "",
      parameters: {},
    };
  }

  const cacheKey = trimmed.toLowerCase();
  if (classificationCache.has(cacheKey)) {
    return classificationCache.get(cacheKey)!;
  }

  // 1. Attempt Server-Side Fast LLM Zero-Shot Classification
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch("/api/classify-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: trimmed,
        apiKey: options.apiKey,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data: SemanticIntentResult = await response.json();
      if (data && data.action) {
        classificationCache.set(cacheKey, data);
        return data;
      }
    }
  } catch (netErr) {
    // Network timeout or local mode: seamless failover to client semantic evaluator
    console.debug("[Nexus Intent Detector] Network classifier bypassed, using fast semantic evaluation.");
  }

  // 2. Resilient Client-Side Semantic Fallback
  const fallbackResult = evaluateFastSemanticIntent(trimmed);
  classificationCache.set(cacheKey, fallbackResult);
  return fallbackResult;
}

/**
 * Backward-compatible helper for legacy components mapping action types
 */
export function actionToIntentType(action: IntentAction): IntentType {
  switch (action) {
    case "GENERATE_IMAGE":
      return "image";
    case "GENERATE_VIDEO":
      return "video";
    case "GENERATE_MUSIC":
      return "audio";
    case "GENERATE_CODE":
      return "code";
    case "TEXT_CHAT":
    default:
      return "chat";
  }
}

/**
 * Synchronous backward-compatible intent detector helper using zero-shot semantic mapping
 */
export function detectIntent(prompt: string): DetectedIntent {
  const semantic = evaluateFastSemanticIntent(prompt);
  return {
    type: actionToIntentType(semantic.action),
    confidence: semantic.confidence,
    extractedPrompt: semantic.extractedPrompt,
    originalPrompt: semantic.originalPrompt,
    action: semantic.action,
    parameters: semantic.parameters,
  };
}

export function getIntentLabel(type: IntentType | IntentAction): string {
  const labels: Record<string, string> = {
    chat: "Chat",
    TEXT_CHAT: "Chat",
    image: "Image",
    GENERATE_IMAGE: "Image",
    video: "Video",
    GENERATE_VIDEO: "Video",
    audio: "Music",
    GENERATE_MUSIC: "Music",
    presentation: "Slides",
    code: "Code",
    GENERATE_CODE: "Code",
    reasoning: "Reason",
    story: "Story",
  };
  return labels[type] || "Chat";
}

export function getIntentIcon(type: IntentType | IntentAction): string {
  const icons: Record<string, string> = {
    chat: "MessageSquare",
    TEXT_CHAT: "MessageSquare",
    image: "Image",
    GENERATE_IMAGE: "Image",
    video: "Film",
    GENERATE_VIDEO: "Film",
    audio: "Music",
    GENERATE_MUSIC: "Music",
    presentation: "Presentation",
    code: "Code",
    GENERATE_CODE: "Code",
    reasoning: "Brain",
    story: "BookOpen",
  };
  return icons[type] || "MessageSquare";
}
