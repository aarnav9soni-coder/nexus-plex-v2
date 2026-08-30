export type ThemeId = "dark" | "light" | "neon";

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  iconName: string;
  preview: {
    bg: string;
    panel: string;
    accent: string;
    text: string;
  };
}

export const THEMES: ThemeOption[] = [
  {
    id: "dark",
    name: "Dark Mode",
    description: "Deep dark workspace with high-contrast cyan & slate accents",
    iconName: "Moon",
    preview: {
      bg: "#080B11",
      panel: "#111622",
      accent: "#06B6D4",
      text: "#E2E8F0",
    },
  },
  {
    id: "light",
    name: "White Mode",
    description: "Crisp, ultra-clean bright white workspace with high-contrast clarity",
    iconName: "Sun",
    preview: {
      bg: "#F8FAFC",
      panel: "#FFFFFF",
      accent: "#0284C7",
      text: "#0F172A",
    },
  },
  {
    id: "neon",
    name: "Neon Cyberpunk",
    description: "Futuristic high-contrast cyan and electric magenta synthwave theme",
    iconName: "Sparkles",
    preview: {
      bg: "#05050A",
      panel: "#0E091A",
      accent: "#EC4899",
      text: "#F8FAFC",
    },
  },
];

const THEME_STORAGE_KEY = "ai_workspace_theme";

export function getStoredTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && THEMES.some((t) => t.id === saved)) {
      return saved as ThemeId;
    }
  } catch (e) {
    console.error("Error reading theme from storage:", e);
  }
  return "dark";
}

export function setStoredTheme(themeId: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, themeId);
    applyTheme(themeId);
  } catch (e) {
    console.error("Error saving theme to storage:", e);
  }
}

export function applyTheme(themeId: ThemeId): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", themeId);

  // Toggle standard Tailwind dark class if not light
  if (themeId === "light") {
    root.classList.remove("dark");
  } else {
    root.classList.add("dark");
  }
}
