/**
 * Name sanitizer and profanity filter utility for display names.
 */

// Common profanity, slur, and offensive term patterns
const PROFANITY_PATTERNS = [
  /\b(?:fuck|shit|bitch|asshole|bastard|cunt|dick|pussy|cock|whore|slut|fag|nigger|nigga|chink|kike|spic|retard|faggot|twat|wanker|motherfucker|dumbass|jackass)\b/i,
  /\b(?:nazi|hitler|porn|xxx|semen|penis|vagina|pedophile|pedo)\b/i,
  /f+u+c+k+|s+h+i+t+|b+i+t+c+h+|c+u+n+t+|d+i+c+k+|p+u+s+s+y+|a+s+s+h+o+l+e+/i,
];

// Special characters or suspicious URL/script injections
const INVALID_CHARS_PATTERN = /[<>{}[\]\\/^~`$%=+*|@#]/;

export interface NameValidationResult {
  isValid: boolean;
  sanitizedName: string;
  errorMessage?: string;
}

export function validateAndSanitizeDisplayName(rawInput: string): NameValidationResult {
  if (!rawInput || typeof rawInput !== "string") {
    return {
      isValid: false,
      sanitizedName: "",
      errorMessage: "Please enter a valid display name.",
    };
  }

  // Trim and normalize spaces
  let clean = rawInput.trim().replace(/\s+/g, " ");

  // Length check (between 1 and 32 characters)
  if (clean.length < 1 || clean.length > 32) {
    return {
      isValid: false,
      sanitizedName: "",
      errorMessage: "Please enter a display name between 1 and 32 characters.",
    };
  }

  // Inappropriate character check (letters, numbers, basic punctuation allowed)
  if (INVALID_CHARS_PATTERN.test(clean)) {
    return {
      isValid: false,
      sanitizedName: "",
      errorMessage: "Please enter a valid display name without special symbols.",
    };
  }

  // Profanity & offensive language check
  for (const pattern of PROFANITY_PATTERNS) {
    if (pattern.test(clean)) {
      return {
        isValid: false,
        sanitizedName: "",
        errorMessage: "Please enter a valid display name.",
      };
    }
  }

  // Strip any remaining unwanted HTML tags just in case
  clean = clean.replace(/[<>]/g, "");

  return {
    isValid: true,
    sanitizedName: clean,
  };
}
