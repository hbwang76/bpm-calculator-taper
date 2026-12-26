"use client";

// The tap BPM instrument: tap the pad (or any key) in rhythm with any sound;
// the page computes BPM from the tap intervals in the browser, shows a live
// readout from the second tap, then a stable BPM with the tap count, a 95%
// confidence interval and the matching tempo term once the intervals settle.
// The paste box behind "More options" takes whole-number intervals in
// milliseconds instead. Nothing ever leaves the browser.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { track } from "@/lib/shipsite-events";
import type { UiStrings } from "@/lib/ui-strings";

/** The four phases of the output. The kit's state vocabulary
 * (idle/working/success/error) rides on data-state for SiteEvents; the phase
 * itself keys the readout's figures on data-phase. */
type ToolPhase = "idle" | "tapping" | "answered" | "error";

type Reading = {
  phase: ToolPhase;
  live: string | null;
  stable: string | null;
  meta: string;
};

/** Whole-number milliseconds, whitespace-separated. Anything else in the box
 * is bad input and shows the alert beside the textarea. */
function parseIntervals(text: string): { values: number[]; bad: boolean } {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const values: number[] = [];
  let bad = false;
  for (const token of tokens) {
    const value = Number(token);
    if (Number.isInteger(value) && value > 0) values.push(value);
    else bad = true;
  }
  return { values, bad };
}

/** The worked example's own intervals: a hand-tapped run near 120 BPM (500 ms
 * between beats, with a person's natural wobble), pasted as a visitor would
 * paste theirs. Fills the one input; the reading computes from it like any
 * other. */
const EXAMPLE_INTERVALS = "505 498 502 496 503 499 501 496";

/** Discard intervals far from the median (median absolute deviation, floored
 * at 8% of the median so a genuinely even run keeps everything). */
function tempoOutliers(values: number[]): number[] {
  if (values.length < 4) return values;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const deviations = sorted
    .map((value) => Math.abs(value - median))
    .sort((a, b) => a - b);
  const devMid = Math.floor(deviations.length / 2);
  const mad =
    deviations.length % 2 === 0
      ? (deviations[devMid - 1] + deviations[devMid]) / 2
      : deviations[devMid];
  const tol = Math.max(3 * mad, median * 0.08);
  return values.filter((value) => Math.abs(value - median) <= tol);
}

/** One run's reading: live from two taps, stable from four or more intervals
 * that survive the outlier pass. */
function readingFrom(taps: number, intervals: number[], t: UiStrings): Reading {
  if (intervals.length === 0) {
    return {
      phase: "idle",
      live: null,
      stable: null,
      meta: `${taps} ${t.toolTaps}`,
    };
  }
  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const kept = tempoOutliers(intervals);
  if (kept.length >= 4) {
    const m = kept.reduce((a, b) => a + b, 0) / kept.length;
    const bpm = 60000 / m;
    const variance =
      kept.reduce((a, b) => a + (b - m) * (b - m), 0) / kept.length;
    const ci = (1.96 * Math.sqrt(variance)) / Math.sqrt(kept.length);
    const lo = (60000 / (m + ci)).toFixed(1);
    const hi = (60000 / (m - ci)).toFixed(1);
    return {
      phase: "answered",
      live: null,
      stable: bpm.toFixed(1),
      meta: `${taps} ${t.toolTaps} · ${t.toolRange} ${lo}–${hi} · ${tempoTerm(bpm, t)}`,
    };
  }
  return {
    phase: "tapping",
    live: (60000 / mean).toFixed(1),
    stable: null,
    meta: `${taps} ${t.toolTaps} · ${t.toolSettling}`,
  };
}

/** Tempo terms follow the site's own table (Largo 40–60, Adagio 66–76,
 * Andante 76–108, Moderato 108–120, Allegro 120–156, Presto 168–200); the
 * gaps between bands split at their midpoints, and a band's upper edge (120)
 * belongs to the slower term. */
function tempoTerm(bpm: number, t: UiStrings): string {
  const terms = t.toolTempoTerms.split(",");
  if (bpm < 63) return terms[0];
  if (bpm < 76) return terms[1];
  if (bpm < 108) return terms[2];
  if (bpm <= 120) return terms[3];
  if (bpm < 162) return terms[4];
  return terms[5];
}

/** execCommand fallback for the copy: clipboard.writeText needs a secure
 * context, and a reading must be copyable everywhere it shows. */
function legacyCopy(text: string): boolean {
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.appendChild(box);
  box.select();
  let done = false;
  try {
    done = document.execCommand("copy");
  } catch {
    done = false;
  }
  document.body.removeChild(box);
  return done;
}

/** Playback states: off (no run yet), playing, paused — a paused run keeps
 * its beat count and resumes where it stopped, it never restarts. */
type PlayState = "off" | "playing" | "paused";

/** One click of the metronome: a short synthesised blip (Web Audio
 * oscillators, no audio asset files) with a fast decay envelope; the first
 * beat of every group of four sits higher and louder. Scheduled on the audio
 * clock so the tempo never drifts. */
function scheduleClick(ctx: AudioContext, time: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(accent ? 1568 : 1046, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.4 : 0.28, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + 0.07);
}

function PlayGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <path d="M3.2 1.6 12 7 3.2 12.4Z" fill="currentColor" />
    </svg>
  );
}

function PauseGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <rect x="2.6" y="2" width="3.4" height="10" fill="currentColor" />
      <rect x="8" y="2" width="3.4" height="10" fill="currentColor" />
    </svg>
  );
}

export default function TapBpmCalculator({
  strings: t,
}: {
  strings: UiStrings;
}) {
  const [timestamps, setTimestamps] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState("");
  const [ticks, setTicks] = useState<number[]>([]);
  const tickSeq = useRef(0);
  const padRef = useRef<HTMLButtonElement | null>(null);

  // Metronome playback: the click track is scheduled on the Web Audio clock,
  // the pad flash and the beat count fire from that same clock (a rAF loop
  // drains a queue of beat times), so sound and animation never drift apart.
  const [playState, setPlayState] = useState<PlayState>("off");
  const [beatCount, setBeatCount] = useState(0);
  const [playNote, setPlayNote] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const schedulerIdRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const nextBeatRef = useRef(0);
  const beatIndexRef = useRef(0);
  const playingRef = useRef(false);
  const playStateRef = useRef<PlayState>("off");
  const bpmRef = useRef(120);
  const visualQueueRef = useRef<{ at: number; index: number }[]>([]);

  // A deep link from the tempo-terms guide (/?bpm=NN) pre-sets the reference
  // beat's speed before any tap: the play control appears at once and plays
  // that tempo. Browsers only start audio after a gesture on this page, so
  // the link lands on a ready play control rather than auto-started sound;
  // once the visitor taps, the reading's own tempo takes over.
  const [linkedBpm, setLinkedBpm] = useState<number | null>(null);
  useEffect(() => {
    const raw = Number(new URLSearchParams(window.location.search).get("bpm"));
    if (Number.isFinite(raw) && raw >= 20 && raw <= 400) {
      setLinkedBpm(Math.round(raw));
    }
  }, []);

  const tap = useCallback(() => {
    tickSeq.current += 1;
    const tick = tickSeq.current;
    setTimestamps((prev) => [...prev, performance.now()]);
    setTicks((prev) => [...prev.slice(-39), tick]);
  }, []);

  /** One scheduled beat, made visible: the pad flashes once in the signature
   * orange and the beat count advances (fired from the audio clock, never a
   * timer of its own). */
  const fireBeatVisual = useCallback((index: number) => {
    setBeatCount(index + 1);
    tickSeq.current += 1;
    setTicks((prev) => [...prev.slice(-39), tickSeq.current]);
    const pad = padRef.current;
    if (pad) {
      pad.classList.remove("beat");
      void pad.offsetWidth;
      pad.classList.add("beat");
    }
  }, []);

  /** The scheduler: every 40 ms it queues any beat falling within a 120 ms
   * lookahead, on the audio clock. */
  const schedulerTick = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!ctx || !playingRef.current) return;
    const interval = 60 / bpmRef.current;
    while (nextBeatRef.current < ctx.currentTime + 0.12) {
      const at = Math.max(nextBeatRef.current, ctx.currentTime + 0.01);
      const index = beatIndexRef.current;
      scheduleClick(ctx, at, index % 4 === 0);
      visualQueueRef.current.push({ at, index });
      beatIndexRef.current = index + 1;
      nextBeatRef.current = at + interval;
    }
  }, []);

  const visualLoop = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!ctx || !playingRef.current) return;
    const now = ctx.currentTime;
    const queue = visualQueueRef.current;
    while (queue.length > 0 && queue[0].at <= now) {
      fireBeatVisual(queue.shift()!.index);
    }
    rafIdRef.current = window.requestAnimationFrame(visualLoop);
  }, [fireBeatVisual]);

  const stopScheduler = useCallback(() => {
    playingRef.current = false;
    if (schedulerIdRef.current !== null) {
      window.clearInterval(schedulerIdRef.current);
      schedulerIdRef.current = null;
    }
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    visualQueueRef.current = [];
  }, []);

  /** Play, pause, resume — one control, three states (P9). A fresh run
   * starts at beat 1; a resumed run continues its held beat count. */
  const togglePlay = useCallback(() => {
    if (playStateRef.current === "playing") {
      stopScheduler();
      const held = audioCtxRef.current;
      if (held && held.state === "running") void held.suspend().catch(() => undefined);
      setPlayState("paused");
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) {
      setPlayNote(t.toolPlayUnavailable);
      return;
    }
    let ctx = audioCtxRef.current;
    if (!ctx || ctx.state === "closed") {
      try {
        ctx = new Ctor();
        audioCtxRef.current = ctx;
      } catch {
        setPlayNote(t.toolPlayUnavailable);
        return;
      }
    }
    void ctx.resume().catch(() => undefined);
    const resuming = playStateRef.current === "paused";
    playingRef.current = true;
    playStateRef.current = "playing";
    setPlayNote(null);
    if (resuming) {
      nextBeatRef.current = ctx.currentTime + 0.06;
    } else {
      beatIndexRef.current = 0;
      setBeatCount(0);
      nextBeatRef.current = ctx.currentTime + 0.08;
    }
    visualQueueRef.current = [];
    setPlayState("playing");
    track("verify_play", { bpm: bpmRef.current });
    if (schedulerIdRef.current === null) {
      schedulerIdRef.current = window.setInterval(schedulerTick, 40);
    }
    if (rafIdRef.current === null) {
      rafIdRef.current = window.requestAnimationFrame(visualLoop);
    }
  }, [schedulerTick, visualLoop, stopScheduler, t.toolPlayUnavailable]);

  /** A full stop: Reset (or losing the reading) ends the run, holds nothing. */
  const stopPlayback = useCallback(() => {
    stopScheduler();
    playStateRef.current = "off";
    setPlayState("off");
    setBeatCount(0);
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === "running") void ctx.suspend().catch(() => undefined);
  }, [stopScheduler]);

  useEffect(
    () => () => {
      if (schedulerIdRef.current !== null) window.clearInterval(schedulerIdRef.current);
      if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
      playingRef.current = false;
      void audioCtxRef.current?.close().catch(() => undefined);
    },
    [],
  );

  const reset = useCallback(() => {
    stopPlayback();
    setTimestamps([]);
    setPasted("");
    setTicks([]);
    tickSeq.current = 0;
    setCopied(false);
  }, [stopPlayback]);

  const moreRef = useRef<HTMLDetailsElement | null>(null);

  // The example fills the one input the tool takes and opens the fold so the
  // filled box is visible; the reading then answers from it like any paste.
  const runExample = useCallback(() => {
    setPasted(EXAMPLE_INTERVALS);
    if (moreRef.current) moreRef.current.open = true;
  }, []);

  const parsed = useMemo(() => parseIntervals(pasted), [pasted]);

  // A paste (the example included) that lands straight in an answer never
  // passes through a working readout, so its run would end with no start and
  // go unrecorded: the first fill flashes the kit's working state briefly
  // while the readout already shows the answer.
  const [pasteFlash, setPasteFlash] = useState(false);
  const wasFilled = useRef(false);
  useEffect(() => {
    const has = pasted.trim().length > 0;
    if (has && !wasFilled.current) {
      wasFilled.current = true;
      setPasteFlash(true);
      const id = window.setTimeout(() => setPasteFlash(false), 250);
      return () => window.clearTimeout(id);
    }
    if (!has) wasFilled.current = false;
  }, [pasted]);

  const reading = useMemo<Reading>(() => {
    if (pasted.trim().length > 0) {
      const { values, bad } = parsed;
      if (bad || values.length === 0) {
        return {
          phase: "error",
          live: null,
          stable: null,
          meta: `${values.length} ${t.toolTaps}`,
        };
      }
      return readingFrom(values.length, values, t);
    }
    const diffs = timestamps.slice(1).map((ts, i) => ts - timestamps[i]);
    return readingFrom(timestamps.length, diffs, t);
  }, [pasted, parsed, timestamps, t]);

  // The click track follows the reading: the stable reading first, else the
  // live one; a value outside any musical tempo keeps the 120 default.
  const bpm = useMemo(() => {
    const raw = Number(reading.stable ?? reading.live ?? linkedBpm);
    return Number.isFinite(raw) && raw >= 20 && raw <= 400 ? raw : 120;
  }, [reading.stable, reading.live, linkedBpm]);
  const bpmDisplay =
    reading.stable ?? reading.live ?? (linkedBpm !== null ? String(linkedBpm) : "120");
  const playing = playState === "playing";
  const playVisible =
    reading.phase === "tapping" ||
    reading.phase === "answered" ||
    (linkedBpm !== null && reading.phase === "idle");
  // Playback is unlocked by a stable (or still-settling) reading, or by a
  // linked tempo from the guide — the control is never dead on that link.
  const canPlay =
    reading.stable !== null || reading.live !== null || linkedBpm !== null;
  useEffect(() => {
    playStateRef.current = playState;
  }, [playState]);
  useEffect(() => {
    bpmRef.current = bpm;
    const ctx = audioCtxRef.current;
    if (ctx && playingRef.current) {
      // Tempo changed mid-run: resync the schedule from the clock's now.
      nextBeatRef.current = ctx.currentTime + 0.05;
    }
  }, [bpm]);
  useEffect(() => {
    if (
      (reading.phase === "error" ||
        (reading.phase === "idle" && linkedBpm === null)) &&
      playingRef.current
    ) {
      stopPlayback();
    }
  }, [reading.phase, linkedBpm, stopPlayback]);

  // One-click copy of the reading (the export's carrier): writes "124.3 BPM"
  // and confirms it landed with a visible note by the button.
  const copyReading = useCallback(() => {
    const text = reading.stable ? `${reading.stable} BPM` : "";
    if (!text) return;
    const done = () => setCopied(true);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => {
        if (legacyCopy(text)) done();
      });
    } else if (legacyCopy(text)) {
      done();
    }
  }, [reading.stable]);

  // Any key taps, except inside a field; Space/Enter only tap the pad itself.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (event.key === " " || event.key === "Enter") {
        if (target && padRef.current && target === padRef.current) {
          event.preventDefault();
          tap();
        }
        return;
      }
      if (
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.key === "Tab" ||
        event.key === "Shift" ||
        event.key === "Escape"
      ) {
        return;
      }
      tap();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tap]);

  // The kit's state vocabulary (idle/working/success/error) rides on data-state.
  // Live tapping is the tool at work: the first pad hit moves idle→working
  // (task_start) and the run completes when the reading settles (working→
  // success, task_complete). A paste answers at once, so its first fill rides
  // the brief working flash above (its start) and then reports success —
  // settled or still live — which is what the samples see. The finer
  // idle/tapping/answered/error phases stay on data-phase and on .output.
  const pastedRun = pasted.trim().length > 0;
  const domState =
    reading.phase === "error"
      ? "error"
      : reading.phase === "idle"
        ? "idle"
        : reading.phase === "answered" && !pasteFlash
          ? "success"
          : reading.phase === "tapping" && pastedRun
            ? "success"
            : "working";

  return (
    <section
      id="tool"
      className="ss-tool"
      aria-label={t.toolLabel}
      data-capability="tap-bpm-calculator"
      data-operation="tap-bpm"
      data-state={domState}
      data-phase={reading.phase}
      data-error={reading.phase === "error" ? "bad-input" : undefined}
    >
      <div className="ss-tool-body">
          <p className="hint tool-hint">{t.toolHint}</p>
          <div className="tap-col">
          <button
            ref={padRef}
            className="tap-pad"
            type="button"
            data-jtbd-action="tap"
            onPointerDown={(event) => {
              event.preventDefault();
              tap();
            }}
            aria-label={t.toolPadAria}
          >
            {t.toolPad}
          </button>
          <p className="hint">{t.toolPadHint}</p>
          <div className="ss-example">
            <button
              type="button"
              className="ss-example-link"
              data-shipsite-example="intervals"
              onClick={runExample}
            >
              {t.toolExample}
            </button>
            <p className="ss-example-credit" data-shipsite-example-credit>
              {t.toolExampleCredit}
            </p>
          </div>
        </div>
        <div className="result-col">
          <div className="output" data-tool-output data-state={reading.phase}>
            {/* The result wrapper: the four readout figures QA's
                data-tool-output-result check reads. In idle it shows only the
                prompt — the empty number and unit wait until there is a value,
                so the readout never renders as a broken-looking "— bpm". */}
            <div className="readout" data-tool-output-result>
              <span className="prompt">{t.toolPrompt}</span>
              <span className="live">{reading.live ?? t.toolLiveDash}</span>
              <span className="stable">{reading.stable ?? ""}</span>
              <span className="unit">{t.toolUnit}</span>
              {playing ? (
                <span
                  className="beat-demo"
                  data-beat-demo="playing"
                  aria-hidden="true"
                  key={bpmDisplay}
                  style={{ "--beat-dur": `${(60 / bpm).toFixed(4)}s` } as CSSProperties}
                />
              ) : null}
            </div>
            <p className="meta" aria-live="polite">
              {reading.meta || t.toolMetaIdle}
            </p>
            {/* One tick per beat: live taps print as they land; a pasted run
                (the example included) prints its whole sequence at once. */}
            <div className="tape" aria-hidden="true">
              {(pasted.trim().length > 0
                ? parsed.values.slice(-40).map((_, i) => i)
                : ticks
              ).map((tick, i, all) => (
                <span
                  key={tick}
                  className={
                    playing && i === all.length - 1 ? "tick beat pulse" : "tick"
                  }
                />
              ))}
            </div>
            {playVisible ? (
              <div className="playrow">
                <button
                  type="button"
                  className="ss-secondary play-toggle"
                  data-play={playState}
                  disabled={!canPlay && playState === "off"}
                  onClick={togglePlay}
              >
                {playing ? <PauseGlyph /> : <PlayGlyph />}
                {playing ? t.toolPause : t.toolPlay}
              </button>
              <p
                className="play-status"
                data-play={playState}
                aria-live="polite"
                data-play-status={playNote ? "error" : playState}
              >
                {playNote ??
                  (playState === "off"
                    ? reading.stable
                      ? ""
                      : linkedBpm !== null && reading.phase === "idle"
                        ? `${t.toolLinkedPlayHint} ${bpmDisplay} ${t.toolUnit}`
                        : t.toolPlayHint
                    : `${playing ? t.toolPlayState : t.toolPausedState} ${bpmDisplay} ${t.toolUnit} · ${t.toolBeat} ${beatCount}`)}
                </p>
              </div>
            ) : null}
          </div>
          {reading.phase !== "idle" ? (
            <div className="btnrow">
              {reading.phase === "answered" && reading.stable ? (
                <button
                  className="ss-secondary"
                  type="button"
                  data-shipsite-export="bpm"
                  onClick={copyReading}
                >
                  {t.toolCopyBpm}
                </button>
              ) : null}
              <button className="ss-secondary" type="button" onClick={reset}>
                {t.toolReset}
              </button>
              <span className="hint" aria-live="polite">
                {copied ? t.toolCopied : ""}
              </span>
            </div>
          ) : null}
          <details ref={moreRef} className="ss-tool-more">
            <summary>{t.toolMoreSummary}</summary>
            <div className="ss-tool-more-body">
              <label htmlFor="intervals">{t.toolIntervalsLabel}</label>
              <textarea
                id="intervals"
                data-tool-input="intervals"
                rows={3}
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
                placeholder={t.toolIntervalsPlaceholder}
                aria-label={t.toolIntervalsLabel}
              />
              {reading.phase === "error" ? (
                <p className="ss-input-alert" role="alert">
                  {t.toolErrorBadInput}
                </p>
              ) : null}
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
