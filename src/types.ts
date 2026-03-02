// ============================================================
// Accessibility Token — Type Definitions
// ============================================================

/** Cloudflare Worker environment bindings */
export interface Env {
  DB: D1Database;
  CACHE_KV: KVNamespace;
  JWT_SECRET: string;
  RESEND_API_KEY?: string;
  MAGIC_LINK_BASE_URL: string;
}

/** Color blindness mode options */
export type ColorBlindMode =
  | "none"
  | "deuteranopia"   // red-green (most common)
  | "protanopia"     // red-green
  | "tritanopia"     // blue-yellow
  | "achromatopsia"; // total color blindness

/** Focus highlight intensity */
export type FocusHighlightStyle = "default" | "subtle" | "prominent";

/** WCAG conformance levels */
export type WcagLevel = "A" | "AA" | "AAA";

// ---- WCAG-Aligned Preference Categories ----

export interface PerceivablePreferences {
  textSizeMultiplier: number;       // 1.0 = default, 1.25, 1.5, 2.0
  highContrast: boolean;
  colorBlindMode: ColorBlindMode;
  captionsEnabled: boolean;
  audioDescriptions: boolean;
  dyslexiaFont: boolean;
  reduceTransparency: boolean;
}

export interface OperablePreferences {
  reducedMotion: boolean;
  keyboardNavigation: boolean;
  largeClickTargets: boolean;
  disableAutoplay: boolean;
  focusHighlightStyle: FocusHighlightStyle;
  extendedTimeouts: boolean;
  disableParallax: boolean;
}

export interface UnderstandablePreferences {
  simplifiedLanguage: boolean;
  inputAssistance: boolean;
  readingGuide: boolean;
  expandAbbreviations: boolean;
  consistentNavigation: boolean;
  errorPrevention: boolean;
}

export interface RobustPreferences {
  screenReaderOptimized: boolean;
  wcagLevel: WcagLevel;
  semanticStructure: boolean;
  ariaEnhanced: boolean;
  skipLinks: boolean;
}

/** Complete accessibility preferences object */
export interface AccessibilityPreferences {
  schemaVersion: string;
  perceivable: PerceivablePreferences;
  operable: OperablePreferences;
  understandable: UnderstandablePreferences;
  robust: RobustPreferences;
}

// ---- Database Row Types ----

export interface UserRow {
  id: number;
  email: string;
  blake3_hash: string;
  preferences_json: string;
  created_at: string;
  updated_at: string;
}

export interface MagicLinkRow {
  id: number;
  email: string;
  token: string;
  expires_at: string;
  used: number;
  created_at: string;
}

// ---- API Response Types ----

export interface LookupResponse {
  hash: string;
  preferences: AccessibilityPreferences;
}

export interface ProfileResponse {
  email: string;
  blake3Hash: string;
  createdAt: string;
}

// ---- JWT Claims ----

export interface SessionClaims {
  userId: number;
  emailHash: string;
}
