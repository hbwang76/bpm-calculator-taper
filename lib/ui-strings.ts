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
  moreNav: "More",
  // Tap tool
  toolLabel: "Tap tempo calculator",
  toolPad: "Tap here",
  toolPadAria: "Tap pad — each press is one beat",
  toolPadHint: "or press any key in rhythm",
  toolPrompt: "Tap the pad or press any key",
  toolMetaIdle: "0 taps",
  toolTaps: "taps",
  toolSettling: "settling",
  toolRange: "95% range",
  toolUnit: "bpm",
  // Comma-separated on purpose: the tool splits these into the tempo-term
  // bands, which follow the site's own table (content/home.json): Largo
  // 40–60, Adagio 66–76, Andante 76–108, Moderato 108–120, Allegro 120–156,
  // Presto 168–200; the table's gaps split at their midpoints, and a band's
  // upper edge (120) belongs to the slower term.
  toolTempoTerms: "Largo,Adagio,Andante,Moderato,Allegro,Presto",
  toolLiveDash: "—",
  toolReset: "Reset",
  toolMoreSummary: "More options",
  toolIntervalsLabel: "Tap intervals in milliseconds",
  toolIntervalsPlaceholder: "500 500 500",
  toolErrorBadInput: "Enter tap intervals as whole numbers of milliseconds",
  toolExample: "Try a tapped example",
  toolHint: "Tap any key in rhythm — a BPM appears here from your second tap.",
  toolExampleCredit:
    "Example data: eight tap intervals that average 500 ms, with a person's natural wobble. Your own taps or paste replace it.",
  // Contact form
  contactFormTitle: "Send a message",
  contactNameLabel: "Name (optional)",
  contactEmailLabel: "Email",
  contactMessageLabel: "Message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Thanks — your message was sent. We reply by email.",
  contactRateLimited:
    "That is a lot of messages from one visitor — try again in a while.",
  contactInvalidEmail: "Enter a valid email address.",
  contactMissingFields: "Fill in your email and a short message.",
  contactError: "Something went wrong sending the message. Please try again.",
  // Pricing page: everything on the site is free, so the page opens with the
  // $0 figure and answers questions about the free tool.
  priceFree: "$0",
  periodFree: "forever",
  tableChecked: "Facts checked",
  faqTitle: "Questions about the free tool",
  // Closing bands that return the visitor to the tool
  closingTapping: "Start tapping",
  closingTapNow: "Tap a BPM now",
  // Legal pages and quiet returns
  updatedOn: "Updated",
  backToTool: "Back to the tap tempo tool",
  aboutLink: "About this tool",
  // Home figure and tempo-table source line
  tapeFigureAlt:
    "A horizontal strip of tick marks: on the left they are uneven and leaning, in the middle they begin to align, on the right they sit evenly spaced like a punched practice tape",
  tapeFigureCaption:
    "Every tap prints a tick. As your intervals even out, the marks settle and the reading stops moving.",
  checkedLabel: "Checked",
  closingAction: "Tap the pad above",
  sourceLabel: "Source:",
  // About page figure
  aboutFigureAlt:
    "A strip of tick marks that starts uneven on the left, where taps land, and settles into evenly spaced marks on the right",
  aboutFigureCaption:
    "Uneven tap gaps average out into one even interval; that mean interval is what becomes the BPM.",
  // Copy BPM: the free one-click copy of the reading (the export's carrier).
  toolCopyBpm: "Copy BPM",
  toolCopied: "Copied",
  // Metronome playback: the browser plays the reading as a click track (Web
  // Audio, no audio files) while the pad pulses on every beat. The status
  // line composes "Playing at 120 bpm · beat 3" from these pieces.
  toolPlay: "Play click with taps",
  toolPause: "Pause",
  toolPlayState: "Playing at",
  toolPausedState: "Paused at",
  toolBeat: "beat",
  toolPlayAria: "Play the current tempo as a metronome",
  toolPlayUnavailable:
    "Playback isn't available in this browser — the reading and Copy BPM still work.",
  // Shown in the status line while the play control waits for a stable
  // reading: playback follows the stable BPM, so it waits until one settles.
  toolPlayHint: "No stable reading yet — keep tapping; play starts once it settles.",
  // Shown in the status line when a tempo-terms deep link (?bpm=NN) has set
  // the reference beat's speed before any tap: playback is ready at the
  // linked tempo, and browsers start it on the first press of play.
  toolLinkedPlayHint: "Linked tempo ready — press play to hear",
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
