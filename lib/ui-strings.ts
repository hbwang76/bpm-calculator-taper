// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipToContent: "Skip to content",
  menu: "Menu",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  // Tap tool
  toolLabel: "Tap tempo calculator",
  toolPad: "Tap",
  toolPadAria: "Tap pad — each press is one beat",
  toolPrompt: "Tap the pad or press any key",
  toolMetaIdle: "Tap the pad",
  toolTaps: "taps",
  toolSettling: "settling",
  toolRange: "95% range",
  toolUnit: "bpm",
  toolLiveDash: "—",
  toolPlay: "Play click with taps",
  toolPause: "Pause",
  toolReset: "Reset",
  toolMoreSummary: "Paste tap intervals instead",
  toolIntervalsLabel:
    "Tap intervals in milliseconds, one per line (or just tap the pad)",
  toolIntervalsPlaceholder: "498 501 499",
  toolErrorBadInput: "Enter tap intervals as whole numbers of milliseconds",
  // Footer note is config.footerNote (approved copy), not a string.
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const languages: Record<string, Partial<UiStrings>> = {};

/** The strings for one language: its own entry over the primary text. */
export function uiStringsFor(language: string): UiStrings {
  return { ...primary, ...languages[language] };
}
