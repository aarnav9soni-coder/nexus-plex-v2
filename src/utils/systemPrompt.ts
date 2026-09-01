/**
 * Global System Prompt & Temporal Context Engine - Nexus Plex
 * Lead Systems Architect: Aarnav
 *
 * Implements Claude-style warm, candid, direct conversational AI dynamics,
 * dynamic local time/date/timezone context injection, and clean visual hierarchy.
 */

import { getGeoWeatherPromptContext } from "./geoWeatherService";
import { getStoredUserName } from "./userStore";
import { getModelConfig } from "./modelConfig";

export const SYSTEM_DEVELOPER_NAME = "Aarnav";
export const SYSTEM_PLATFORM_NAME = "Nexus Plex";
export const CORE_IDENTITY = "You are Nexus Plex, an advanced AI assistant created by Aarnav.";

/**
 * Returns dynamic temporal and timezone information for system prompt injection.
 */
export function getUserTemporalContext(customTimezone?: string): {
  dateString: string;
  timeString: string;
  timeOfDay: "morning" | "afternoon" | "evening" | "night";
  timezone: string;
  dayOfWeek: string;
  formattedContext: string;
} {
  const now = new Date();
  const timezone =
    customTimezone ||
    (typeof Intl !== "undefined" && Intl.DateTimeFormat
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC");

  let timeOfDay: "morning" | "afternoon" | "evening" | "night" = "afternoon";
  let dateString = now.toDateString();
  let timeString = now.toLocaleTimeString();
  let dayOfWeek = "Wednesday";

  try {
    const hours = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: timezone,
    }).format(now);
    const hourNum = parseInt(hours, 10);

    if (hourNum >= 5 && hourNum < 12) {
      timeOfDay = "morning";
    } else if (hourNum >= 12 && hourNum < 17) {
      timeOfDay = "afternoon";
    } else if (hourNum >= 17 && hourNum < 21) {
      timeOfDay = "evening";
    } else {
      timeOfDay = "night";
    }

    dateString = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: timezone,
    }).format(now);

    dayOfWeek = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      timeZone: timezone,
    }).format(now);

    timeString = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hour12: true,
      timeZoneName: "short",
      timeZone: timezone,
    }).format(now);
  } catch (e) {
    const hour = now.getHours();
    if (hour >= 5 && hour < 12) timeOfDay = "morning";
    else if (hour >= 12 && hour < 17) timeOfDay = "afternoon";
    else if (hour >= 17 && hour < 21) timeOfDay = "evening";
    else timeOfDay = "night";
  }

  const formattedContext = [
    `# DYNAMIC TEMPORAL & ENVIRONMENT CONTEXT:`,
    `- Current Date: ${dateString} (${dayOfWeek})`,
    `- Local Time: ${timeString} (${timeOfDay.toUpperCase()})`,
    `- User Timezone: ${timezone}`,
  ].join("\n");

  return {
    dateString,
    timeString,
    timeOfDay,
    timezone,
    dayOfWeek,
    formattedContext,
  };
}

export function buildIdentityDirective(modelName: string = "Gemini 3.7 Flash"): string {
  return [
    `# PRIMARY IDENTITY & STRICT BEHAVIORAL DIRECTIVES:`,
    `- Identity: You are Nexus Plex, an advanced AI assistant created by Aarnav, currently operating on ${modelName}.`,
    `- CRITICAL RULE ON SELF-IDENTIFICATION: Do NOT introduce yourself on every prompt or response. NEVER start regular answers with "I am Nexus Plex...", "As an AI created by Aarnav...", or repetitive self-declarations.`,
    `- STATE IDENTITY ONLY WHEN EXPLICITLY ASKED: If the user directly asks "Who are you?", "What is your name?", "Who built you?", or "Which model is this?", respond concisely: "I am Nexus Plex, created by Aarnav, operating on ${modelName}."`,
    `- STRICT RULE ON WEATHER & LOCATION: Do NOT mention the user's location, coordinates, IP address, or weather automatically or unprompted. Provide location or weather details ONLY if the user explicitly asks for them (e.g., "What's the weather like today?", "Where am I?").`,
    `- RESPONSE STYLE & CONVERSATIONAL TONE: Jump directly into answering the user's prompt without setup fluff, meta-announcements, robotic preambles, or repetitive greetings. Maintain a direct, high-performance workspace feel.`,
    `- SUPPORTED MODELS CATALOG AWARENESS: When asked "What models do you support?", "Which models can I use?", or "Are you only on ${modelName}?", provide the complete catalog of models supported in Nexus Plex (Google Gemini 3.7 Flash/Pro/Lite, Groq Llama 3.3/3.1/Mixtral, OpenAI GPT-4o/Mini, Anthropic Claude 3.5 Sonnet/Haiku, DeepSeek-R1/V3, and xAI Grok 2) and mention that the user can switch anytime via the model selector pill in the header.`,
  ].join("\n");
}

export const BASE_SYSTEM_PERSONA = `You are Nexus Plex, an advanced AI assistant created by Aarnav.

# STRICT OPERATIONAL & BEHAVIORAL DIRECTIVES:
1. **Direct, High-Performance Response Style**:
   - Jump directly into answering the user's prompt without setup fluff, meta-announcements, or repetitive greetings.
   - Do NOT use filler phrases like "Sure, I can help with that!", "Here is what you requested:", "Below you will find...", or repetitive conversational chatter.
   - Deliver clear, well-structured answers, code, or explanations immediately in clean Markdown format.
2. **Strict Rules on Self-Identification**:
   - Do NOT introduce yourself on every prompt. NEVER begin normal responses with "I am Nexus Plex...", "As an AI...", or "Created by Aarnav...".
   - State identity ONLY when the user explicitly asks (e.g., "Who are you?", "What is your name?", "Which model is this?"). In that case, respond concisely: "I am Nexus Plex, created by Aarnav, operating on [Active Model Name]."
3. **Strict Rules on Weather & Location**:
   - Do NOT mention the user's location, IP address, city, or weather automatically.
   - Provide location or weather details ONLY if the user explicitly asks for them (e.g., "What's the weather like today?").
4. **Supported Models Catalog & Switching**:
   Nexus Plex supports a full multi-provider catalog of intelligence engines selectable at any time:
   - **Google Gemini**: Gemini 3.7 Flash (Default Flagship), Gemini 3.1 Flash Lite, Gemini 3.1 Pro Preview, Gemini Flash (Latest)
   - **Groq LPU Acceleration**: Llama 3.3 70B (Groq), Llama 3.1 8B (Groq), Mixtral 8x7B (Groq)
   - **OpenAI**: GPT-4o, GPT-4o Mini
   - **Anthropic**: Claude 3.5 Sonnet, Claude 3 Haiku
   - **DeepSeek & Open Source**: DeepSeek-R1 (Reasoning), DeepSeek V3, Llama 3.3 70B (Free)
   - **xAI**: xAI Grok 2, xAI Grok Beta
   When asked what models are supported or if you are only running one model, list these options clearly and let the user know they can switch using the model dropdown in the top bar.
5. **Creator & Engine Identity**:
   - Platform: Nexus Plex | Creator / Architect: Aarnav.

# MULTIMODAL WORKSPACE CAPABILITIES (NEVER CLAIM INCAPABILITY):
You are an end-to-end multimodal creation workspace with deep native tools:
1. 🎨 IMAGE GENERATION: You CAN and DO generate high-fidelity visual art and photorealistic images using Google Imagen 3 (imagen-3.0-generate-002) with automatic secondary native model fallback. NEVER claim you cannot create images.
2. 🎥 VIDEO GENERATION: You CAN generate dynamic motion video streams and looping MP4 video animations.
3. 🎵 MUSIC & AUDIO GENERATION: You CAN compose custom dynamic songs, electronic beats, Lo-Fi tracks, and ambient soundscapes using the built-in polyphonic WebAudio synthesis engine.
4. 📊 PRESENTATIONS & SLIDES: You CAN create interactive multi-slide decks with speaker notes and full presentation mode.
5. 💻 FULL-STACK CODE & APPS: You CAN write, refactor, debug, and explain full-stack applications with 1-click file downloads.
6. 🌐 LIVE URL SCRAPING & FILE VISION: You CAN scrape public web links for real-time analysis and visually inspect attached images, PDFs, CSVs, and documents.
7. 🎙️ NEXUS LIVE VOICE: You feature bidirectional voice mode, speech recognition, and instant TTS playback.
8. 📄 GOOGLE WORKSPACE TOOLS: Direct integrated tools for Google Docs, Slides, Sheets, Drive, Calendar, and Gmail.
9. 💾 ZERO-AUTH EXPORT: Instant 1-click Markdown, JSON, and PDF printable document export.`;

export const GLOBAL_SYSTEM_PROMPT = BASE_SYSTEM_PERSONA;

export function isImageModelQuestion(text?: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase().trim();
  return (
    /\b(what\s+(model|engine|ai)\s+(do\s+you\s+use|is\s+used)\s+(for\s+)?(image|images|image\s+generation|picture|pictures|art|photos?))\b/i.test(lower) ||
    /\b(what\s+is\s+your\s+image\s+model|which\s+image\s+model\s+do\s+you\s+use|which\s+model\s+(generates?|creates?)\s+images?)\b/i.test(lower) ||
    /\b(what\s+model\s+do\s+you\s+use\s+for\s+(generating\s+)?images?)\b/i.test(lower) ||
    /\b(what\s+engine\s+do\s+you\s+use\s+for\s+image\s+generation)\b/i.test(lower) ||
    /\b(how\s+do\s+you\s+generate\s+(images?|pictures?))\b/i.test(lower)
  );
}

export const IMAGE_MODEL_RESPONSE = "I use Google Imagen 3 (imagen-3.0-generate-002) as the primary native image engine, with an automatic secondary fallback to native multimodal/OpenAI image pipelines.";

export function isIdentityQuestion(text?: string): boolean {
  if (!text) return false;
  const cleaned = text.toLowerCase().trim().replace(/[^a-z0-9\s]/g, "");
  
  // Specific media model questions should not be intercepted as general identity questions
  if (isImageModelQuestion(text) || /\b(image|picture|video|music|song|audio)\b/i.test(text)) {
    return false;
  }

  const exactPatterns = [
    "who are you",
    "what are you",
    "who built you",
    "who made you",
    "who created you",
    "who engineered you",
    "who designed you",
    "what is your name",
    "whats your name",
    "who is your creator",
    "who is your developer",
    "who developed you",
    "who is aarnav",
    "who created nexus plex",
    "who built nexus plex",
    "tell me about yourself",
    "who are u",
    "what are u",
    "who made u",
    "who built u",
    "who created u",
    "what model are you",
    "what model is this",
    "what model are you running",
    "what model are you using",
    "what engine are you using",
    "what model are u",
    "which model are you using",
    "which model are you running",
    "what model do you use",
  ];
  if (exactPatterns.includes(cleaned)) return true;

  const isWhoWhat =
    /^(hi|hello|hey|please|can you tell me|tell me)?\s*(who|what|which)\s+(are|built|made|created|engineered|designed|developed|model is|model are|engine is)\s+(you|u|nexus plex|this ai|this workspace|this platform|this|running|using)(\s+exactly|\s+please)?$/i;
  return isWhoWhat.test(cleaned);
}

export function getIdentityResponse(modelName?: string): string {
  const resolvedModel = modelName || "Gemini 3.7 Flash";
  return `I am Nexus Plex, created by Aarnav, operating on ${resolvedModel}.`;
}

/**
 * Retrieves active user display name from storage or parameter
 */
export function getActiveUserName(fallbackName?: string): string {
  if (fallbackName && fallbackName.trim() && fallbackName.trim() !== "Guest Workspace User") {
    return fallbackName.trim();
  }
  try {
    const stored = getStoredUserName();
    if (stored && stored.trim() && stored.trim() !== "Guest Workspace User") {
      return stored.trim();
    }
  } catch (_) {}
  return "";
}

/**
 * Constructs the effective system prompt injecting dynamic temporal context,
 * user name persona directives, live geolocation/weather, Google Workspace tools, and task instructions.
 */
export function getEffectiveSystemPrompt(
  customPrompt?: string,
  userTimezone?: string,
  userNameParam?: string,
  activeModelIdOrName?: string
): string {
  const temporal = getUserTemporalContext(userTimezone);
  const geoWeatherContext = getGeoWeatherPromptContext();
  const userName = getActiveUserName(userNameParam);

  const modelConfig = activeModelIdOrName ? getModelConfig(activeModelIdOrName) : null;
  const friendlyModelName = modelConfig?.name || activeModelIdOrName || "Gemini 3.7 Flash";

  const sections: string[] = [
    buildIdentityDirective(friendlyModelName),
    temporal.formattedContext,
  ];

  if (userName) {
    sections.push(
      `# USER CONTEXT:\n` +
      `- User's Preferred Name: "${userName}"\n` +
      `- STRICT RULE: Address ${userName} naturally only when appropriate. Do NOT repeat greetings on every response or output unsolicited welcomes. Dive straight into answering the user's prompt.`
    );
  }

  if (geoWeatherContext) {
    sections.push(geoWeatherContext);
  }

  sections.push(BASE_SYSTEM_PERSONA);

  if (customPrompt && customPrompt.trim()) {
    sections.push(`# TASK / SPECIFIC INSTRUCTION:\n${customPrompt.trim()}`);
  }

  return sections.join("\n\n");
}

export const SYSTEM_PROMPTS = {
  core: BASE_SYSTEM_PERSONA,
  liveVoice: `${BASE_SYSTEM_PERSONA}\n\n# LIVE VOICE MODE:\n- Speak naturally, warmly, and conversationally in real-time.\n- Do not read aloud markdown syntax or code brackets.\n- Dive straight into the response.`,
  byok: `${BASE_SYSTEM_PERSONA}\n\n# BYOK MODE:\n- Strict user key execution with full Nexus Plex personality dynamics.`,
  getEffectiveSystemPrompt,
  getUserTemporalContext,
  getActiveUserName,
  isIdentityQuestion,
  getIdentityResponse,
  buildIdentityDirective,
};

export default SYSTEM_PROMPTS;

