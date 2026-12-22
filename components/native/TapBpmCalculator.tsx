"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

type ToolState = "idle" | "tapping" | "answered";

function meanOf(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

type Reading = {
  state: ToolState;
  error: boolean;
  live: string | null;
  stable: string | null;
  meta: string;
};

function tempoOutliers(values: number[]): number[] {
  // The stable judgment excludes outlier intervals (median ± max(3·MAD, 8%)),
  // so one missed or doubled beat does not shift the settled reading.
  if (values.length < 4) return values;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const deviations = sorted
    .map((v) => Math.abs(v - median))
    .sort((a, b) => a - b);
  const madMid = Math.floor(deviations.length / 2);
  const mad =
    deviations.length % 2
      ? deviations[madMid]
      : (deviations[madMid - 1] + deviations[madMid]) / 2;
  const tol = Math.max(3 * mad, median * 0.08);
  return values.filter((v) => Math.abs(v - median) <= tol);
}

// Tempo term for a settled reading, from the site's own tempo table.
function tempoTerm(bpm: number, terms: string[]): string {
  if (bpm < 63) return terms[0] ?? "";
  if (bpm < 76) return terms[1] ?? "";
  if (bpm < 108) return terms[2] ?? "";
  if (bpm < 120) return terms[3] ?? "";
  if (bpm < 162) return terms[4] ?? "";
  return terms[5] ?? "";
}

function compute(
  values: number[],
  t: Pick<
    UiStrings,
    "toolTaps" | "toolSettling" | "toolRange" | "toolTempoTerms"
  >
): Reading {
  const taps = values.length; // the sample count, as the approved draft counts it
  const terms = t.toolTempoTerms.split(",");
  const shown = (Math.round((60000 / meanOf(values)) * 10) / 10).toFixed(1);
  const kept = tempoOutliers(values);
  if (kept.length >= 5) {
    const m = meanOf(kept);
    const bpm = 60000 / m;
    const stableShown = (Math.round(bpm * 10) / 10).toFixed(1);
    const sd = Math.sqrt(meanOf(kept.map((v) => (v - m) * (v - m))));
    const ci = (1.96 * sd) / Math.sqrt(kept.length);
    const lo = (60000 / (m + ci)).toFixed(1);
    const hi = (60000 / (m - ci)).toFixed(1);
    return {
      state: "answered",
      error: false,
      live: null,
      stable: stableShown,
      meta: `${taps} ${t.toolTaps} · ${t.toolRange} ${lo}–${hi} · ${tempoTerm(
        bpm,
        terms
      )}`,
    };
  }
  return {
    state: "tapping",
    error: false,
    live: shown,
    stable: null,
    meta: `${taps} ${t.toolTaps} · ${t.toolSettling}`,
  };
}

const IDLE: Reading = {
  state: "idle",
  error: false,
  live: null,
  stable: null,
  meta: "",
};

export default function TapBpmCalculator({
  strings: t,
}: {
  strings: UiStrings;
}) {
  const [intervals, setIntervals] = useState<number[]>([]);
  const [pasted, setPasted] = useState("");
  const [ticks, setTicks] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const lastTsRef = useRef<number | null>(null);
  const padRef = useRef<HTMLButtonElement | null>(null);
  const audioRef = useRef<{ ctx: AudioContext; timer: number } | null>(null);
  const tickSeq = useRef(0);

  const reading: Reading = useMemo(() => {
    const text = pasted.trim();
    if (text) {
      const values = text.split(/\s+/).map(Number);
      if (values.some((n) => !Number.isFinite(n) || n <= 0)) {
        return { ...IDLE, error: true, meta: t.toolErrorBadInput };
      }
      if (values.length < 2) return { ...IDLE, meta: t.toolMetaIdle };
      return compute(values, t);
    }
    if (intervals.length < 2) return { ...IDLE, meta: t.toolMetaIdle };
    return compute(intervals, t);
  }, [pasted, intervals, t]);

  // The DOM state in the kit's vocabulary: a result showing is success, bad
  // input is error, a live reading still settling is working. The visual
  // phase (which readout figure is shown) is keyed separately on data-phase.
  const domState = reading.error
    ? "error"
    : reading.state === "answered"
      ? "success"
      : reading.state === "tapping"
        ? "working"
        : "idle";

  const tap = useCallback(() => {
    const now = performance.now();
    if (lastTsRef.current !== null) {
      const delta = now - lastTsRef.current;
      setIntervals((arr) => [...arr, delta]);
    }
    lastTsRef.current = now;
    tickSeq.current += 1;
    setTicks((list) => [...list.slice(-39), tickSeq.current]);
  }, []);

  const stopPlay = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      window.clearInterval(audio.timer);
      void audio.ctx.close();
      audioRef.current = null;
    }
    setPlaying(false);
  }, []);

  const startPlay = useCallback(() => {
    const shown = reading.stable ?? reading.live;
    const bpm = Number(shown) || 120;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new Ctx();
    const click = () => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 1000;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    };
    click();
    const timer = window.setInterval(click, 60000 / bpm);
    audioRef.current = { ctx, timer };
    setPlaying(true);
  }, [reading.stable, reading.live]);

  const reset = useCallback(() => {
    stopPlay();
    setIntervals([]);
    setPasted("");
    setTicks([]);
    lastTsRef.current = null;
    tickSeq.current = 0;
  }, [stopPlay]);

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
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      tap();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tap]);

  // Stop the click track when the page goes away.
  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        window.clearInterval(audio.timer);
        void audio.ctx.close();
        audioRef.current = null;
      }
    },
    []
  );

  return (
    <section
      id="tool"
      className="ss-tool"
      aria-label={t.toolLabel}
      data-tool-output
      data-capability="tap-bpm-calculator"
      data-operation="tap-bpm"
      data-state={domState}
      data-phase={reading.state}
      data-error={reading.error ? "bad-input" : undefined}
    >
      <div className="ss-tool-body">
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
        </div>
        <div className="result-col">
          <div className="readout">
            <span className="prompt">{t.toolPrompt}</span>
            <span className="live">{reading.live ?? ""}</span>
            <span className="stable">{reading.stable ?? ""}</span>
            <span className="unit">{t.toolUnit}</span>
          </div>
          <p
            className={"meta" + (reading.error ? " meta-error" : "")}
            aria-live="polite"
          >
            {reading.meta}
          </p>
          <div className="tape" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} className="tick" />
            ))}
          </div>
          <div className="btnrow">
            <button
              className="ss-secondary"
              type="button"
              onClick={playing ? stopPlay : startPlay}
              aria-label={playing ? t.toolPause : t.toolPlay}
              data-playing={playing ? "true" : undefined}
            >
              {playing ? t.toolPause : t.toolPlay}
            </button>
            <button className="ss-secondary" type="button" onClick={reset}>
              {t.toolReset}
            </button>
          </div>
          <div className="paste-block">
            <label className="paste-label" htmlFor="interval-ms">
              {t.toolMoreSummary}
            </label>
            <textarea
              id="interval-ms"
              data-tool-input="interval-ms"
              rows={4}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={t.toolIntervalsPlaceholder}
              className="ss-textarea"
              aria-label={t.toolIntervalsLabel}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
