/**
 * Dynamic Time-Aware Greetings & Varied Salutations Utility
 * Evaluates current local hour and provides dynamic warm greetings.
 */

export interface GreetingConfig {
  greeting: string;
  timePeriod: "morning" | "afternoon" | "evening" | "night";
  suggestedPrompts: string[];
}

/**
 * Returns time-based greeting according to the user's current local hour:
 * - 5 AM – 11 AM: "Good morning"
 * - 12 PM – 4 PM: "Good afternoon"
 * - 5 PM – 9 PM: "Good evening"
 * - 10 PM – 4 AM: "Welcome back" (or "Late night working?")
 */
export function getTimeBasedGreeting(date: Date = new Date()): string {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return "Good morning";
  } else if (hour >= 12 && hour < 17) {
    return "Good afternoon";
  } else if (hour >= 17 && hour < 22) {
    return "Good evening";
  } else {
    // 10 PM – 4 AM
    return "Late night working?";
  }
}

/**
 * Returns standard greeting for auth alerts and notifications
 */
export function getTimeBasedAuthGreeting(date: Date = new Date()): string {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return "Good morning";
  } else if (hour >= 12 && hour < 17) {
    return "Good afternoon";
  } else if (hour >= 17 && hour < 22) {
    return "Good evening";
  } else {
    return "Welcome back";
  }
}

/**
 * Returns dynamic salutation pool for a given user name and time
 */
export function getSalutationPool(displayName: string, date: Date = new Date()): string[] {
  const cleanName = displayName && displayName.trim() && displayName !== "Guest Workspace User" && displayName !== "User" && displayName !== "Friend"
    ? displayName.trim().split(" ")[0]
    : "there";

  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return [
      `Good morning, ${cleanName}`,
      `Welcome back, ${cleanName}`,
      `Great to see you, ${cleanName}`,
      `How's it going, ${cleanName}`,
      `Ready to create, ${cleanName}?`,
      `Hello, ${cleanName}`,
    ];
  } else if (hour >= 12 && hour < 17) {
    return [
      `Good afternoon, ${cleanName}`,
      `Welcome back, ${cleanName}`,
      `Great to see you, ${cleanName}`,
      `How's it going, ${cleanName}`,
      `What are we building, ${cleanName}?`,
      `Hello, ${cleanName}`,
    ];
  } else if (hour >= 17 && hour < 22) {
    return [
      `Good evening, ${cleanName}`,
      `Welcome back, ${cleanName}`,
      `Great to see you, ${cleanName}`,
      `How's it going, ${cleanName}`,
      `Hope you had a great day, ${cleanName}`,
      `Hello, ${cleanName}`,
    ];
  } else {
    // 10 PM - 4 AM Late night
    return [
      `Late night working, ${cleanName}?`,
      `Welcome back, ${cleanName}`,
      `Great to see you, ${cleanName}`,
      `How's it going, ${cleanName}`,
      `Burning the midnight oil, ${cleanName}?`,
      `Hello, ${cleanName}`,
    ];
  }
}

/**
 * Returns a randomized salutation on fresh mount/session
 */
export function getRandomSalutation(displayName: string, date: Date = new Date()): string {
  const pool = getSalutationPool(displayName, date);
  const randomIndex = Math.floor(Math.random() * pool.length);
  return pool[randomIndex] || pool[0];
}

/**
 * Returns contextual secondary rotating prompt questions based on current local hour
 */
export function getTimeAwareRotatingPrompts(date: Date = new Date()): string[] {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return [
      "What would you like to build this morning?",
      "Ready to start the day?",
      "How can I help you today?",
      "What's on your mind today?",
      "Let's bring your ideas to life.",
    ];
  } else if (hour >= 12 && hour < 17) {
    return [
      "How can I assist your workflow this afternoon?",
      "What would you like to create today?",
      "What are we exploring today?",
      "Ready to solve something new?",
      "Let's bring your ideas to life.",
    ];
  } else if (hour >= 17 && hour < 22) {
    return [
      "How can I help you this evening?",
      "What are we working on tonight?",
      "Wrapping up projects or starting fresh?",
      "What's on your mind?",
      "Let's bring your ideas to life.",
    ];
  } else {
    return [
      "Late night coding or exploring new ideas?",
      "What are we creating tonight?",
      "How can I help you tonight?",
      "Burning the midnight oil?",
      "Let's make tonight productive.",
    ];
  }
}
