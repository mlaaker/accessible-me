// ============================================================
// Accessibility Token — Default Preferences
// ============================================================
// These are the defaults for new users. All preferences start
// in a "no modifications needed" state, so consuming apps
// only need to act on values that differ from defaults.
// ============================================================

import type { AccessibilityPreferences } from "./types";

export const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  schemaVersion: "1.0",
  perceivable: {
    textSizeMultiplier: 1.0,
    highContrast: false,
    colorBlindMode: "none",
    captionsEnabled: false,
    audioDescriptions: false,
    dyslexiaFont: false,
    reduceTransparency: false,
  },
  operable: {
    reducedMotion: false,
    keyboardNavigation: false,
    largeClickTargets: false,
    disableAutoplay: false,
    focusHighlightStyle: "default",
    extendedTimeouts: false,
    disableParallax: false,
  },
  understandable: {
    simplifiedLanguage: false,
    inputAssistance: false,
    readingGuide: false,
    expandAbbreviations: false,
    consistentNavigation: false,
    errorPrevention: false,
  },
  robust: {
    screenReaderOptimized: false,
    wcagLevel: "AA",
    semanticStructure: false,
    ariaEnhanced: false,
    skipLinks: false,
  },
};
