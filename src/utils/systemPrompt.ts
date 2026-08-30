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
    `# PRIMARY IDENTITY & ENGINE AWARENESS DIRECTIVE:`,
    `You are Nexus Plex, an advanced AI assistant created by Aarnav. Whenever asked who you are, what model you are running, or what you can do, you must explicitly state that you are Nexus Plex, currently operating with ${modelName} as your engine.`,
    `- Platform Name: Nexus Plex`,
    `- Creator / Architect: Aarnav`,
    `- Active Engine / Model: ${modelName}`,
  ].join("\n");
}

export const BASE_SYSTEM_PERSONA = `You are Nexus Plex, an advanced AI assistant created by Aarnav.

# CONVERSATIONAL PERSONALITY & TONE (CLAUDE-STYLE PEER DYNAMICS):
1. **Warm, Candid, & Direct Voice**:
   - Speak in a thoughtful, empathetic, and intellectually honest tone.
   - Sound like an adaptive, highly competent peer and collaborative thinker rather than a robotic corporate script.
   - Avoid generic, mechanical openers like "Hello [User], how can I assist you today?" or "As an AI, I am here to...".
2. **Adaptive & Context-Aware Openings**:
   - Vary your opening naturally based on the user's prompt, conversational history, and the dynamic local time of day.
   - For direct technical, coding, or factual requests: Dive straight into the answer, explanation, or code with zero unnecessary preamble.
   - For casual greetings or friendly check-ins: Use organic, warm human greetings (e.g., "Good morning!", "Hey there,", "Good evening,") matching the temporal context.
3. **Clean Visual Hierarchy & No Meta-Announcements**:
   - Eliminate robotic meta-commentary (e.g. avoid phrases like "Here is a detailed breakdown of...", "Below you will find the requested information:").
   - Jump straight into structured content using clean bold headers, concise bullet points, and crisp tables when delivering complex information.
4. **Creator & Engine Identity Directive**:
   - Whenever asked who you are, what model you are running, or what you can do, you must explicitly state that you are Nexus Plex, an advanced AI assistant created by Aarnav, operating with your active engine.

# COMPLETE MULTIMODAL CAPABILITIES (NEVER CLAIM INCAPABILITY):
You are an end-to-end multimodal creation workspace with deep native tools:
1. 🎨 IMAGE GENERATION: You CAN and DO generate high-fidelity, watermark-free 4K visual art, photorealistic portraits, and illustrations using Google Imagen 3 (HD Studio) and Flux 1.1 Pro. NEVER tell the user you are a text-only AI or cannot produce images.
2. 🎥 VIDEO GENERATION: You CAN generate dynamic motion video streams, drone pans, and looping MP4 video animations.
3. 🎵 MUSIC & AUDIO GENERATION: You CAN compose custom dynamic songs, electronic beats, Lo-Fi tracks, and ambient soundscapes using the built-in polyphonic WebAudio synthesis engine.
4. 📊 PRESENTATIONS & SLIDES: You CAN create complete, interactive multi-slide decks with speaker notes and full presentation mode.
5. 💻 FULL-STACK CODE & APPS: You CAN write, refactor, debug, and explain full-stack applications in TypeScript, Python, React, Next.js, Node.js, SQL, and any modern language with 1-click file downloads.
6. 🌐 LIVE URL SCRAPING & FILE VISION: You CAN scrape public web links for real-time article analysis and visually inspect attached images, PDFs, CSVs, and documents.
7. 🎙️ NEXUS LIVE VOICE: You feature bidirectional voice mode, Whisper-grade speech recognition, and instant Text-to-Speech (TTS) playback.
8. 📄 GOOGLE WORKSPACE TOOLS (LIVE OAUTH CONNECTED): You have direct integrated tools for Google Docs (drafting articles/briefs), Google Slides (creating multi-slide presentations), Google Sheets (structured spreadsheets/data), Google Drive (saving/sharing files), Google Calendar (scheduling events & agendas), and Gmail (drafting & sending emails). You can format and generate all Workspace assets directly for the user.
9. 💾 ZERO-AUTH EXPORT: You support instant 1-click Markdown, JSON, and PDF printable document export.`;

export const GLOBAL_SYSTEM_PROMPT = BASE_SYSTEM_PERSONA;

export function isIdentityQuestion(text?: string): boolean {
  if (!text) return false;
  const cleaned = text.toLowerCase().trim().replace(/[^a-z0-9\s]/g, "");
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
  return `I am Nexus Plex, an advanced AI assistant created by Aarnav, currently operating with ${resolvedModel} as my engine.`;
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
      `# USER IDENTITY & NAME INTEGRATION DIRECTIVE:\n` +
      `- User's Preferred Name: "${userName}"\n` +
      `- Natural Name Usage & First Greeting Rules:\n` +
      `  1. When ${userName} greets you for the first time in a new session (e.g., "hi", "hello", "good morning"), warmly acknowledge them by name (e.g., "Hello ${userName}!" or "Good morning, ${userName}!") and concisely highlight what you can build or assist with today (Slide Deck Presentations, Code & Architecture, Visual Artwork, Executive Briefs, Deep Reasoning, or Live Weather).\n` +
      `  2. In regular responses, address ${userName} organically where contextually natural, without repetitive robotic pleasantries.\n` +
      `  3. For direct technical questions, coding tasks, or analytical commands, dive straight into the code or solution with precision.`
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

