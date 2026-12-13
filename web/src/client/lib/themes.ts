import type { ThemeId, UiStyle } from "../../shared/types";

export type ThemeCategory = "sketchbook" | "creative" | "classic";

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  description: string;
  category: ThemeCategory;
  isDark: boolean;
  /** [canvas, surface, ink, accent] */
  swatches: [string, string, string, string];
  markerSwatches?: string[];
}

export const THEME_CATEGORY_LABELS: Record<ThemeCategory, string> = {
  sketchbook: "ערכת Sketchbook",
  creative: "ערכות יצירתיות",
  classic: "קלאסי ו-Catppuccin",
};

export const THEMES: ThemeMeta[] = [
  // ── Sketchbook (6) ───────────────────────────────────────────────
  {
    id: "notebook",
    label: "מחברת",
    description: "דף מחברת שורות קלאסי עם שוליים אדומים וטושים צבעוניים",
    category: "sketchbook",
    isDark: false,
    swatches: ["#fdf6e3", "#fffdf5", "#23264a", "#3d5af1"],
    markerSwatches: ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#da77f2"],
  },
  {
    id: "watercolor",
    label: "צבעי מים",
    description: "נייר אפרסקי רך עם נקודות עדינות ופלטת פסטל",
    category: "sketchbook",
    isDark: false,
    swatches: ["#fff0e8", "#fffaf6", "#43324f", "#f0508a"],
    markerSwatches: ["#ff8fab", "#ffb86b", "#ffe066", "#8ce99a", "#74c0fc", "#e599f7"],
  },
  {
    id: "chalkboard",
    label: "לוח גיר",
    description: "לוח כיתה ירוק עמוק עם כתב גיר בהיר ומרקם מחוספס",
    category: "sketchbook",
    isDark: true,
    swatches: ["#21352c", "#2a4337", "#f3f6ee", "#ffd166"],
    markerSwatches: ["#ff9aa2", "#ffb877", "#ffe38a", "#a8f0a0", "#8fd0ff", "#e3b2ff"],
  },
  {
    id: "blueprint",
    label: "שרטוט",
    description: "נייר שרטוט הנדסי כחול עם רשת מדידה והדגשות תכלת",
    category: "sketchbook",
    isDark: true,
    swatches: ["#133a63", "#1a4778", "#eaf4ff", "#7fe3ff"],
    markerSwatches: ["#ff9e9e", "#ffbf80", "#ffe58a", "#9ff0a8", "#8fd8ff", "#e2b0ff"],
  },
  {
    id: "neon",
    label: "לילה צבעוני",
    description: "מחברת לילה סגולה עמוקה עם מרקרים זרחניים",
    category: "sketchbook",
    isDark: true,
    swatches: ["#1b1630", "#262043", "#f7f2ff", "#ff79c6"],
    markerSwatches: ["#ff6e8a", "#ffa55c", "#ffe45e", "#6bf08f", "#5ccfff", "#d98bff"],
  },
  {
    id: "oled",
    label: "שחור OLED",
    description: "שחור טהור לחיסכון בסוללה עם קווי דיו לבנים חדים",
    category: "sketchbook",
    isDark: true,
    swatches: ["#000000", "#111114", "#f7f7f9", "#38bdf8"],
    markerSwatches: ["#ff6b6b", "#ff9f43", "#ffd93d", "#6bcb77", "#4d96ff", "#c77dff"],
  },

  // ── Creative (4) ─────────────────────────────────────────────────
  {
    id: "sunset",
    label: "שקיעה חמה",
    description: "דמדומי שזיף ואלמוג זהוב עם נקודות כוכבים רכות",
    category: "creative",
    isDark: true,
    swatches: ["#24172b", "#31203a", "#fff3e4", "#ff7b54"],
    markerSwatches: ["#ff758f", "#ff9b54", "#ffd166", "#80ed99", "#64dfdf", "#c77dff"],
  },
  {
    id: "matcha",
    label: "מאצ'ה בוטני",
    description: "נייר משבצות ירוק-מרווה רגוע עם דיו יער עמוק",
    category: "creative",
    isDark: false,
    swatches: ["#f2f6ee", "#fbfdf8", "#22362a", "#4c8c5c"],
    markerSwatches: ["#e07a5f", "#f2a65a", "#e9c46a", "#74c69d", "#56cfe1", "#b5838d"],
  },
  {
    id: "kraft",
    label: "נייר קראפט",
    description: "מחברת קרטון חם בגוון וינטג' עם דיו אספרסו",
    category: "creative",
    isDark: false,
    swatches: ["#e7d5b8", "#f3e6cf", "#3a2618", "#b84a27"],
    markerSwatches: ["#d65a47", "#e08b3e", "#d9b44a", "#679c63", "#4c86a8", "#9d6b94"],
  },
  {
    id: "cyber",
    label: "סייבר סינת'ווייב",
    description: "רשת ניאון חשמלית בציאן ומג'נטה על לילה עמוק",
    category: "creative",
    isDark: true,
    swatches: ["#0d0a1f", "#171232", "#eef1ff", "#00f0ff"],
    markerSwatches: ["#ff2e97", "#ff8c42", "#ffee32", "#39ff88", "#00f0ff", "#b565ff"],
  },

  // ── Classic & Catppuccin (6) ─────────────────────────────────────
  {
    id: "catppuccin-latte",
    label: "Catppuccin Latte",
    description: "בהיר, נקי ונעים לעיניים מפלטת Catppuccin",
    category: "classic",
    isDark: false,
    swatches: ["#eff1f5", "#ffffff", "#4c4f69", "#1e66f5"],
    markerSwatches: ["#d20f39", "#fe640b", "#df8e1d", "#40a02b", "#1e66f5", "#8839ef"],
  },
  {
    id: "catppuccin-frappe",
    label: "Catppuccin Frappé",
    description: "כהה מאוזן בגווני כחול-אפור רכים",
    category: "classic",
    isDark: true,
    swatches: ["#303446", "#393e53", "#c6d0f5", "#8caaee"],
    markerSwatches: ["#e78284", "#ef9f76", "#e5c890", "#a6d189", "#8caaee", "#ca9ee6"],
  },
  {
    id: "catppuccin-macchiato",
    label: "Catppuccin Macchiato",
    description: "כהה עשיר עם ניגודיות נעימה וגווני פסטל",
    category: "classic",
    isDark: true,
    swatches: ["#24273a", "#2d3148", "#cad3f5", "#8aadf4"],
    markerSwatches: ["#ed8796", "#f5a97f", "#eed49f", "#a6da95", "#8aadf4", "#c6a0f6"],
  },
  {
    id: "catppuccin-mocha",
    label: "Catppuccin Mocha",
    description: "כהה קלאסי עמוק ואהוב מבית Catppuccin",
    category: "classic",
    isDark: true,
    swatches: ["#1e1e2e", "#262639", "#cdd6f4", "#89b4fa"],
    markerSwatches: ["#f38ba8", "#fab387", "#f9e2af", "#a6e3a1", "#89b4fa", "#cba6f7"],
  },
  {
    id: "light",
    label: "בהיר קלאסי",
    description: "עיצוב בהיר נקי בהשראת מערכות מודרניות",
    category: "classic",
    isDark: false,
    swatches: ["#f2f2f7", "#ffffff", "#1c1c1e", "#0284c7"],
    markerSwatches: ["#ef4444", "#f97316", "#eab308", "#22c55e", "#0284c7", "#8b5cf6"],
  },
  {
    id: "dark",
    label: "כהה קלאסי",
    description: "עיצוב כהה מאוזן ונוח לקריאה בכל שעה",
    category: "classic",
    isDark: true,
    swatches: ["#111318", "#1a1d26", "#f1f5f9", "#38bdf8"],
    markerSwatches: ["#f87171", "#fb923c", "#facc15", "#4ade80", "#38bdf8", "#c084fc"],
  },
];

export const UI_STYLES: Array<{
  id: UiStyle;
  label: string;
  description: string;
}> = [
  {
    id: "sketchbook",
    label: "סקצ'בוק — מחברת מצוירת",
    description: "קווי דיו, פינות מצוירות ביד, סרטי וואשי וצללי טוש צבעוניים",
  },
  {
    id: "cozy",
    label: "נעים — נייר רך",
    description: "פינות עגולות רכות, צלליות עדינות וגופנים חמימים ללא הטיה",
  },
  {
    id: "minimal",
    label: "נקי — מינימליסטי מודרני",
    description: "ממשק חד ומודרני עם קווים דקים, רקע חלק וטיפוגרפיה נקייה",
  },
];

export const THEME_BY_ID: Record<ThemeId, ThemeMeta> = THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<ThemeId, ThemeMeta>
);

export const THEME_META_COLORS: Record<ThemeId, string> = THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme.swatches[0];
    return acc;
  },
  {} as Record<ThemeId, string>
);

const VALID_THEME_SET = new Set<string>(THEMES.map((t) => t.id));
const VALID_UI_STYLE_SET = new Set<string>(UI_STYLES.map((s) => s.id));

const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  black: "oled",
  white: "light",
  latte: "catppuccin-latte",
  frappe: "catppuccin-frappe",
  macchiato: "catppuccin-macchiato",
  mocha: "catppuccin-mocha",
};

export function isValidThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && VALID_THEME_SET.has(value);
}

export function isValidUiStyle(value: unknown): value is UiStyle {
  return typeof value === "string" && VALID_UI_STYLE_SET.has(value);
}

export function normalizeThemeId(value: unknown): ThemeId {
  if (isValidThemeId(value)) return value;
  if (typeof value === "string" && value in LEGACY_THEME_MAP) {
    return LEGACY_THEME_MAP[value];
  }
  return "notebook";
}

export function normalizeUiStyle(value: unknown): UiStyle {
  if (isValidUiStyle(value)) return value;
  return "sketchbook";
}

export function applyThemeToDocument(theme: ThemeId): void {
  if (typeof document === "undefined") return;
  const resolved = normalizeThemeId(theme);
  document.documentElement.setAttribute("data-theme", resolved);

  const canvasColor = THEME_META_COLORS[resolved] ?? THEME_META_COLORS.notebook;
  const meta =
    document.getElementById("meta-theme-color") ??
    document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", canvasColor);
  }
  // Android APK: tint system status & navigation bars to match the active theme canvas
  try {
    const isDark = THEME_BY_ID[resolved]?.isDark ?? false;
    window.TechniNative?.setThemeColor?.(canvasColor, isDark);
  } catch {
    // ignore outside Android WebView
  }
}

export function applyUiStyleToDocument(style: UiStyle): void {
  if (typeof document === "undefined") return;
  const resolved = normalizeUiStyle(style);
  document.documentElement.dataset.uiStyle = resolved;
}

/**
 * Deterministic FNV-1a 32-bit hash modulo 10 -> 0..9 marker index.
 */
export function getSubjectMarkerIndex(subject: string): number {
  const normalized = (subject ?? "").trim().toLowerCase();
  if (!normalized) return 5;
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 10;
}

/**
 * Returns the CSS custom property reference `var(--mk-0)` .. `var(--mk-9)`
 * for a given subject name.
 */
export function getSubjectMarkerVar(subject: string): string {
  return `var(--mk-${getSubjectMarkerIndex(subject)})`;
}
