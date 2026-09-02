/**
 * Name sanitizer and profanity filter utility for display names.
 * Enforces:
 * 1. Min 2 characters, Max 25 characters.
 * 2. Restricts special characters / symbols (allows letters, numbers, spaces, periods, hyphens, and underscores).
 * 3. Rejection of profanity, hate speech, slurs, sexual terms, and leetspeak variations.
 * 4. Automatic fallback to clean defaults ("Creator", "User", or verified account name).
 */

// Comprehensive profanity, slur, hate speech, and offensive regex list
const BLOCKED_WORDS = [
  // Profanity / expletives
  "fuck", "fck", "fuk", "f_ck", "f*ck", "shit", "sh1t", "sh*t", "bitch", "b1tch", "b!tch",
  "asshole", "ass", "a$$", "bastard", "cunt", "dick", "d1ck", "cock", "c0ck", "pussy",
  "whore", "slut", "twat", "wanker", "motherfucker", "dumbass", "jackass", "prick",
  "dipshit", "bullshit", "blowjob", "handjob", "boob", "boobs", "tits", "tities",
  // Slurs & hate speech
  "nigger", "nigga", "n1gger", "n1gga", "chink", "kike", "spic", "gook", "wetback",
  "faggot", "fag", "f@g", "dyke", "tranny", "retard", "tard", "nazi", "hitler", "kkk",
  "whitepower", "terrorist", "isis", "jihad", "taliban",
  // Inappropriate / sexual terms
  "porn", "xxx", "semen", "cum", "penis", "vagina", "pedophile", "pedo", "incest", "rape", "rapist"
];

// Special characters or suspicious URL/script injections
// Only letters (including unicode accents), numbers, spaces, hyphens, periods, and underscores are allowed
const ALLOWED_CHARS_REGEX = /^[\p{L}\p{N}\s._-]+$/u;

export interface NameValidationResult {
  isValid: boolean;
  sanitizedName: string;
  errorMessage?: string;
}

/**
 * Normalizes text for profanity checking by removing common symbol evasions (leetspeak)
 */
function normalizeForProfanityCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/@/g, "a")
    .replace(/\$/g, "s")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/!/g, "i")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b")
    .replace(/[^a-z0-9]/g, ""); // keep only alphanumeric for dense substring matching
}

/**
 * Validates a display name against length constraints (2-25), special characters, and profanity.
 */
export function validateAndSanitizeDisplayName(
  rawInput: string,
  fallbackName?: string
): NameValidationResult {
  const defaultFallback = fallbackName && fallbackName.trim() ? fallbackName.trim() : "Creator";

  if (!rawInput || typeof rawInput !== "string") {
    return {
      isValid: false,
      sanitizedName: defaultFallback,
      errorMessage: "Please enter a appropriate name.",
    };
  }

  // Trim and collapse whitespace
  let clean = rawInput.trim().replace(/\s+/g, " ");

  // Length check (between 2 and 25 characters)
  if (clean.length < 2 || clean.length > 25) {
    return {
      isValid: false,
      sanitizedName: defaultFallback,
      errorMessage: "Please enter a appropriate name (2–25 characters).",
    };
  }

  // Special characters check
  if (!ALLOWED_CHARS_REGEX.test(clean)) {
    return {
      isValid: false,
      sanitizedName: defaultFallback,
      errorMessage: "Please enter a appropriate name without special symbols.",
    };
  }

  // Profanity & offensive language check
  const normalized = normalizeForProfanityCheck(clean);
  const words = clean.toLowerCase().split(/[\s._-]+/);

  for (const blocked of BLOCKED_WORDS) {
    const normBlocked = blocked.replace(/[^a-z0-9]/g, "");
    
    // Check whole word match
    if (words.includes(blocked) || words.includes(normBlocked)) {
      return {
        isValid: false,
        sanitizedName: defaultFallback,
        errorMessage: "Please enter a appropriate name.",
      };
    }

    // Check normalized substring match (catches f.u.c.k, f*u*c*k, etc.)
    if (normBlocked.length >= 3 && normalized.includes(normBlocked)) {
      return {
        isValid: false,
        sanitizedName: defaultFallback,
        errorMessage: "Please enter a appropriate name.",
      };
    }
  }

  // Strip any remaining dangerous characters
  clean = clean.replace(/[<>]/g, "");

  return {
    isValid: true,
    sanitizedName: clean,
  };
}

/**
 * Returns a sanitized name or cleanly falls back to an account name or "Creator"
 */
export function sanitizeDisplayNameWithFallback(
  rawInput?: string | null,
  accountFallback?: string | null
): string {
  const fallback =
    accountFallback && accountFallback.trim() && accountFallback !== "User" && accountFallback !== "Friend"
      ? accountFallback.trim()
      : "Creator";

  if (!rawInput || typeof rawInput !== "string") {
    return fallback;
  }

  const result = validateAndSanitizeDisplayName(rawInput, fallback);
  return result.isValid ? result.sanitizedName : fallback;
}

