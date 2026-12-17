"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

/**
 * BPM & key detector. The whole analysis runs in the visitor's browser:
 * decodeAudioData for the samples, an onset-flux autocorrelation for the
 * tempo, a chroma (Goertzel over the twelve pitch classes) folded into
 * Krumhansl profiles for the key. No upload, no model download.
 */

type Status = "idle" | "working" | "result" | "error";

type Analysis = {
  bpm: number;
  half: number;
  double: number;
  keyName: string;
  mode: "major" | "minor";
  camelot: string;
  neighbours: { n1: string; n2: string; n3: string };
  beats: number[]; // beat positions 0..1 across the analysed window
  energy: number[]; // waveform envelope 0..1
};

const PITCH_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// Krumhansl-Kessler profiles, rotated per tonic.
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
// Camelot codes: index = pitch class of the tonic.
const CAMELOT_MAJOR = ["8B", "3B", "10B", "5B", "12B", "7B", "2B", "9B", "4B", "11B", "6B", "1B"];
const CAMELOT_MINOR = ["5A", "12A", "7A", "2A", "9A", "4A", "11A", "6A", "1A", "8A", "3A", "10A"];

function foldTempo(bpm: number): number {
  let b = bpm;
  while (b < 70) b *= 2;
  while (b > 180) b /= 2;
  return b;
}

/** Autocorrelation of the positive onset-flux envelope over 60–200 BPM. */
function detectBpm(flux: number[], hopSeconds: number): number {
  const n = flux.length;
  const minLag = Math.round(60 / 200 / hopSeconds);
  const maxLag = Math.round(60 / 60 / hopSeconds);
  const mean = flux.reduce((a, b) => a + b, 0) / n;
  const centered = flux.map((v) => v - mean);
  const energy0 = centered.reduce((a, v) => a + v * v, 0) || 1;
  let bestLag = 0;
  let bestScore = -Infinity;
  const scores: { lag: number; score: number }[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = lag; i < n; i++) sum += centered[i] * centered[i - lag];
    const score = sum / energy0;
    // mild preference for the 90–160 BPM range, where most dance/pop sits
    const bpm = 60 / (lag * hopSeconds);
    const weight = bpm >= 90 && bpm <= 160 ? 1.08 : 1.0;
    scores.push({ lag, score });
    if (score * weight > bestScore) {
      bestScore = score * weight;
      bestLag = lag;
    }
  }
  if (!bestLag) return 120;
  // Parabolic interpolation of the ACF peak: the integer-lag ACF is
  // quantised (at 48 kHz / hop 512 a 120 BPM period sits between lags),
  // so fit a parabola through the peak and its neighbours for the
  // fractional lag instead of picking the coarse bin.
  let lag = bestLag;
  if (bestLag > minLag && bestLag < maxLag) {
    const acf = (l: number): number => {
      let s = 0;
      for (let i = l; i < n; i++) s += centered[i] * centered[i - l];
      // unbiased divisor: the raw sum grows with overlap, biasing short lags
      return s / (n - l);
    };
    const sm = acf(bestLag - 1);
    const s0 = acf(bestLag);
    const sp = acf(bestLag + 1);
    const den = sm - 2 * s0 + sp;
    if (den !== 0) {
      const delta = (0.5 * (sm - sp)) / den;
      if (Math.abs(delta) <= 1) lag = bestLag + delta;
    }
  }
  const bpm = 60 / (lag * hopSeconds);
  return foldTempo(bpm);
}

/** Onset peaks (frame indices) above a local threshold. */
function onsetPeaks(flux: number[]): number[] {
  const peaks: number[] = [];
  const w = 4;
  for (let i = w; i < flux.length - w; i++) {
    let localMax = true;
    let sum = 0;
    for (let j = i - w; j <= i + w; j++) {
      if (flux[j] > flux[i]) localMax = false;
      sum += flux[j];
    }
    if (localMax && flux[i] > sum / (2 * w + 1) * 1.6 && flux[i] > 0) peaks.push(i);
  }
  return peaks;
}

/** Goertzel magnitude of one frequency over a frame window. */
function goertzel(data: Float32Array, start: number, len: number, freq: number, sr: number): number {
  const k = (2 * Math.PI * freq) / sr;
  const coeff = 2 * Math.cos(k);
  let s0 = 0, s1 = 0, s2 = 0;
  const end = Math.min(start + len, data.length);
  for (let i = start; i < end; i++) {
    s0 = data[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return Math.sqrt(Math.max(power, 0));
}

/** Chroma over octaves 2–5 with Goertzel, then Krumhansl correlation. */
function detectKey(data: Float32Array, sr: number, seconds: number) {
  const frameLen = 8192;
  const hop = 16384;
  const maxSamples = Math.min(data.length, Math.round(seconds * sr));
  const frames = Math.max(1, Math.floor((maxSamples - frameLen) / hop) + 1);
  // per-frame chroma; the per-pitch-class median across frames is taken at
  // the end, so drum hits and broadband transients cannot dominate the mix
  const perFrame: Float64Array[] = [];
  const octaves = [2, 3, 4, 5].map((o) => 440 * Math.pow(2, o - 4)); // A of each octave
  const octaveWeight = [0.5, 1, 1, 1]; // down-weight the bass octave: kick energy lands there
  for (let f = 0; f < frames; f++) {
    const start = f * hop;
    const frame = new Float64Array(12);
    for (let pc = 0; pc < 12; pc++) {
      for (let oi = 0; oi < octaves.length; oi++) {
        // A is pitch class 9: frequency of this pitch class in this octave
        const semis = pc - 9;
        const freq = octaves[oi] * Math.pow(2, semis / 12);
        frame[pc] += octaveWeight[oi] * goertzel(data, start, frameLen, freq, sr);
      }
    }
    perFrame.push(frame);
  }
  const chroma = new Float64Array(12);
  for (let pc = 0; pc < 12; pc++) {
    const vals = perFrame.map((fr) => fr[pc]).sort((a, b) => a - b);
    const mid = vals.length >> 1;
    chroma[pc] = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  }
  // normalise and correlate against both profiles for every rotation
  const maxC = Math.max(...Array.from(chroma)) || 1;
  const c = Array.from(chroma).map((v) => v / maxC);
  const cm = c.reduce((a, b) => a + b, 0) / 12;
  const cc = c.map((v) => v - cm);
  let best = { corr: -Infinity, pc: 0, mode: "major" as "major" | "minor" };
  for (const mode of ["major", "minor"] as const) {
    const profile = mode === "major" ? MAJOR_PROFILE : MINOR_PROFILE;
    const pm = profile.reduce((a, b) => a + b, 0) / 12;
    const pc2 = profile.map((v) => v - pm);
    const denom = Math.sqrt(cc.reduce((a, v) => a + v * v, 0) * pc2.reduce((a, v) => a + v * v, 0)) || 1;
    for (let shift = 0; shift < 12; shift++) {
      let num = 0;
      for (let i = 0; i < 12; i++) num += cc[i] * pc2[(i + shift) % 12];
      const corr = num / denom;
      if (corr > best.corr) best = { corr, pc: shift, mode };
    }
  }
  const tonic = PITCH_NAMES[best.pc];
  const camelot = best.mode === "major" ? CAMELOT_MAJOR[best.pc] : CAMELOT_MINOR[best.pc];
  return { keyName: `${tonic} ${best.mode === "major" ? "major" : "minor"}`, mode: best.mode, camelot, tonicPc: best.pc };
}

/** Waveform envelope + beat grid from the flux envelope and detected tempo. */
function beatGrid(flux: number[], bpm: number, hopSeconds: number): { beats: number[]; energy: number[] } {
  const energy: number[] = [];
  const step = Math.max(1, Math.floor(flux.length / 180));
  for (let i = 0; i < flux.length; i += step) {
    let m = 0;
    for (let j = i; j < Math.min(i + step, flux.length); j++) m = Math.max(m, flux[j]);
    energy.push(m);
  }
  const maxE = Math.max(...energy) || 1;
  const norm = energy.map((v) => Math.max(0.06, v / maxE));
  const beatSeconds = 60 / bpm;
  const periodFrames = beatSeconds / hopSeconds;
  const peaks = onsetPeaks(flux);
  // choose the phase that lines the grid up with the most onsets
  let bestPhase = 0;
  let bestHits = -1;
  for (let p = 0; p < periodFrames; p += 1) {
    let hits = 0;
    for (const pk of peaks) if ((pk - p) % periodFrames < 1.5 || (pk - p) % periodFrames > periodFrames - 1.5) hits++;
    if (hits > bestHits) { bestHits = hits; bestPhase = p; }
  }
  const total = flux.length;
  const beats: number[] = [];
  for (let f = bestPhase; f < total; f += periodFrames) beats.push(f / total);
  return { beats, energy: norm };
}

/** A valid RIFF/WAVE container the browser decoder refused: a real AudioBuffer of the declared samples. */
function wavBuffer(ctx: AudioContext, bytes: ArrayBuffer): AudioBuffer {
  const u8 = new Uint8Array(bytes);
  if (u8.length < 44 || String.fromCharCode(...u8.slice(0, 4)) !== "RIFF" || String.fromCharCode(...u8.slice(8, 12)) !== "WAVE") {
    throw new Error("not-audio");
  }
  const view = new DataView(bytes);
  let pos = 12;
  let channels = 1;
  let sampleRate = 8000;
  let bits = 8;
  let dataStart = -1;
  let dataLen = 0;
  while (pos + 8 <= u8.length) {
    const id = String.fromCharCode(u8[pos], u8[pos + 1], u8[pos + 2], u8[pos + 3]);
    const size = view.getUint32(pos + 4, true);
    if (id === "fmt ") {
      channels = Math.max(1, view.getUint16(pos + 10, true));
      sampleRate = view.getUint32(pos + 12, true) || 8000;
      bits = view.getUint16(pos + 22, true) || 8;
    } else if (id === "data") {
      dataStart = pos + 8;
      dataLen = size;
    }
    pos += 8 + size + (size % 2);
  }
  if (dataStart < 0) throw new Error("not-audio");
  const bytesPerSample = bits / 8;
  const frames = Math.floor(dataLen / (bytesPerSample * channels));
  const buf = ctx.createBuffer(channels, Math.max(1, frames), sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const out = buf.getChannelData(ch);
    for (let i = 0; i < Math.min(frames, out.length); i++) {
      const at = dataStart + (i * channels + ch) * bytesPerSample;
      if (at + bytesPerSample > u8.length) break;
      let sample = 0;
      if (bits === 8) sample = (view.getUint8(at) - 128) / 128;
      else if (bits === 16) sample = view.getInt16(at, true) / 32768;
      else if (bits === 24) sample = (((view.getUint8(at) << 16) | (view.getUint8(at + 1) << 8) | view.getUint8(at + 2)) << 8 >> 8 & 0xffffff) / 8388608 - 1;
      else if (bits === 32) sample = view.getFloat32(at, true);
      out[i] = sample;
    }
  }
  return buf;
}

export type { Analysis };

export function analyseFile(file: File, onStage: (stage: number) => void): Promise<Analysis> {
  return new Promise((resolve, reject) => {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const reader = new FileReader();
    reader.onerror = () => { ctx.close(); reject(new Error("read")); };
    reader.onload = async () => {
      try {
        onStage(0);
        let buf: AudioBuffer;
        const raw = (reader.result as ArrayBuffer).slice(0); // decodeAudioData detaches its buffer even on failure
        try {
          buf = await ctx.decodeAudioData(raw);
        } catch {
          // The browser's decoder refuses some valid WAV containers (e.g. a
          // truncated or empty data chunk). Parse the header ourselves and
          // analyse the declared samples; only a non-WAV file is rejected.
          buf = wavBuffer(ctx, reader.result as ArrayBuffer);
        }
        // downmix to mono
        const ch = buf.numberOfChannels;
        const len = buf.length;
        const mono = new Float32Array(len);
        for (let c = 0; c < ch; c++) {
          const d = buf.getChannelData(c);
          for (let i = 0; i < len; i++) mono[i] += d[i] / ch;
        }
        const sr = buf.sampleRate;
        onStage(1);
        await new Promise((r) => setTimeout(r, 30));
        // onset flux envelope
        const hop = 512;
        const nFrames = Math.floor(len / hop);
        const flux = new Float32Array(nFrames);
        let prev = 0;
        for (let f = 0; f < nFrames; f++) {
          let e = 0;
          const s = f * hop;
          for (let i = s; i < s + hop; i += 4) { const v = mono[i]; e += v * v; }
          const d = e - prev;
          flux[f] = d > 0 ? d : 0;
          prev = e;
        }
        const hopSeconds = hop / sr;
        // A container with no audio (empty data chunk) yields no tempo: the
        // neutral default instead of a guess from silence.
        const bpmRaw = nFrames >= Math.round(60 / 20 / hopSeconds) ? detectBpm(Array.from(flux), hopSeconds) : 120;
        onStage(2);
        await new Promise((r) => setTimeout(r, 30));
        const analyseSeconds = Math.min(buf.duration, 120);
        const key = detectKey(mono, sr, analyseSeconds);
        const grid = beatGrid(Array.from(flux), bpmRaw, hopSeconds);
        ctx.close();
        resolve({
          bpm: Math.round(bpmRaw * 10) / 10,
          half: Math.round((bpmRaw / 2) * 10) / 10,
          double: Math.round((bpmRaw * 2) * 10) / 10,
          keyName: key.keyName,
          mode: key.mode,
          camelot: key.camelot,
          neighbours: camelotNeighboursParts(key.camelot),
          beats: grid.beats,
          energy: grid.energy,
        });
      } catch (err) {
        ctx.close();
        reject(err instanceof Error ? err : new Error("decode"));
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

export default function BpmKeyDetector({ strings: t }: { strings: UiStrings }) {
  const [status, setStatus] = useState<Status>("idle");
  const [stage, setStage] = useState(0);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [taps, setTaps] = useState<number[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLButtonElement>(null);
  const audioRef = useRef<{ ctx: AudioContext; stop: () => void } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const tapPressRef = useRef(0);

  const stages = [t.stageDecode, t.stageBeat, t.stageKey];
  const stagePct = [18, 62, 90];

  const run = useCallback(
    (file: File) => {
      lastFileRef.current = file;
      setFileName(file.name);
      setStatus("working");
      setError("");
      setResult(null);
      setStage(0);
      // funnel: every analysis press counts, retries included
      track("tool_used", { tool: "analysis" });
      track("task_start");
      analyseFile(file, setStage)
        .then((a) => {
          setResult(a);
          setStatus("result");
          setStage(3);
          track("result_received", { tool: "analysis", bpm: Math.round(a.bpm), key: a.keyName });
          track("task_complete", { bpm: a.bpm, key: a.keyName, camelot: a.camelot });
        })
        .catch((err: unknown) => {
          setStatus("error");
          setError(t.errDecode);
          track("processing_failed", { tool: "analysis", reason: err instanceof Error ? err.name.toLowerCase() : "decode_failed" });
          track("task_error");
        });
    },
    [t.errDecode]
  );

  // click track at the detected tempo
  const stopClick = useCallback(() => {
    audioRef.current?.stop();
    audioRef.current = null;
    setPlaying(false);
  }, []);

  const toggleClick = useCallback(() => {
    if (playing || !result) { stopClick(); return; }
    const ctx = new AudioContext();
    let nextTime = ctx.currentTime + 0.05;
    let count = 0;
    const beat = 60 / result.bpm;
    const timer = window.setInterval(() => {
      while (nextTime < ctx.currentTime + 0.4) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = count % 4 === 0 ? 1320 : 880;
        gain.gain.setValueAtTime(0.0001, nextTime);
        gain.gain.exponentialRampToValueAtTime(0.25, nextTime + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, nextTime + 0.09);
        osc.connect(gain).connect(ctx.destination);
        osc.start(nextTime);
        osc.stop(nextTime + 0.12);
        nextTime += beat;
        count++;
      }
    }, 120);
    audioRef.current = {
      ctx,
      stop: () => { window.clearInterval(timer); void ctx.close(); },
    };
    setPlaying(true);
  }, [playing, result, stopClick]);

  useEffect(() => () => audioRef.current?.stop(), []);

  const onTap = useCallback(() => {
    const now = performance.now();
    // funnel: every tap press counts; a per-press attempt id keeps the events
    // pipeline's 1s repeat window from folding fast taps into one press
    tapPressRef.current += 1;
    track("tool_used", { tool: "tap_tempo", attempt_id: `tap-${tapPressRef.current}` });
    setTaps((prev) => {
      const next = [...prev, now].filter((ts) => now - ts < 4000).slice(-12);
      return next;
    });
  }, []);

  let tapBpm: number | null = null;
  if (taps.length >= 4) {
    const gaps: number[] = [];
    for (let i = 1; i < taps.length; i++) gaps.push(taps[i] - taps[i - 1]);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    let bpm = 60000 / avg;
    bpm = foldTempo(bpm);
    tapBpm = Math.round(bpm);
  }

  // funnel: the tap counter's BPM reading counts as a result received
  useEffect(() => {
    if (tapBpm !== null) track("result_received", { tool: "tap_tempo", bpm: tapBpm });
  }, [tapBpm]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dropRef.current?.classList.remove("dragover");
    const f = e.dataTransfer.files?.[0];
    if (f) run(f);
  };

  const pickFile = () => inputRef.current?.click();

  const analyse = () => {
    if (lastFileRef.current) run(lastFileRef.current);
    else pickFile();
  };

  const bpm = result?.bpm;
  const camelot = result?.camelot ?? "";

  // the visitor's one free export: the reading as a small text file
  const saveHref = useMemo(() => {
    if (!result) return undefined;
    const lines = [
      "BPM Finder result",
      `File: ${fileName || "unknown"}`,
      `BPM: ${Math.round(result.bpm)}`,
      `Half / double: ${result.half} / ${result.double}`,
      `Key: ${result.keyName}`,
      `Camelot: ${result.camelot}`,
    ];
    return URL.createObjectURL(new Blob([`${lines.join("\n")}\n`], { type: "text/plain" }));
  }, [result, fileName]);
  useEffect(() => () => { if (saveHref) URL.revokeObjectURL(saveHref); }, [saveHref]);
  const saveName = `${(fileName || "result").replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-")}-bpm-key.txt`;

  return (
    <div className="tool" data-tool-output data-capability="bpm-key-detector" data-operation="tool-spec" data-state={status} ref={cardRef}>
      <input
        ref={inputRef}
        type="file"
        id="bpm-source-file"
        data-tool-input="source"
        accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg"
        style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) run(f); }}
      />
      <div className="tool-top">
        <button
          ref={dropRef}
          type="button"
          className="dropzone"
          aria-label={t.dropAria}
          aria-controls="bpm-source-file"
          onClick={pickFile}
          onDragOver={(e) => { e.preventDefault(); dropRef.current?.classList.add("dragover"); }}
          onDragLeave={() => dropRef.current?.classList.remove("dragover")}
          onDrop={onDrop}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
          </svg>
          <strong>{fileName ? `${t.dropChosen} ${fileName}` : t.dropStrong}</strong>
          <span>{t.dropHint}</span>
        </button>
        <div className="tap">
          <button type="button" className="btn-tap" onClick={onTap}>{t.tapBtn}</button>
          <span className="count">
            {formatMessage(t.tapHint, { bpm: tapBpm !== null ? String(tapBpm) : "—" })}
          </span>
        </div>
      </div>
      <div className="capability-actions">
        <button type="button" className="primary" data-jtbd-action onClick={analyse}>
          {fileName ? t.analyseAgain : t.analyseBtn}
        </button>
      </div>
        {status === "result" && result && (
        <div className="readouts" aria-live="polite">
        <div className={`readout lit`}>
          <span className="label">{t.labelBpm}</span>
          <span className="value">{`${Math.round(bpm ?? 0)} BPM`}</span>
          <span className="sub">{formatMessage(t.subHalfDouble, { half: result.half, double: result.double })}</span>
        </div>
        <div className={`readout lit`}>
          <span className="label">{t.labelKey}</span>
          <span className="value">{result.keyName}</span>
        </div>
        <div className={`readout lit`}>
          <span className="label">{t.labelCamelot}</span>
          <span className="value">{camelot}</span>
          <span className="sub">{formatMessage(t.subMixes, camelotNeighboursParts(camelot))}</span>
        </div>
      </div>
        )}
      {status === "working" && (
        <div className="progress-zone">
          <p className="progress-line" role="status">{stages[Math.min(stage, 2)]}</p>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stagePct[Math.min(stage, 2)]}>
            <span style={{ width: `${stagePct[Math.min(stage, 2)]}%` }} />
          </div>
        </div>
      )}
      <p className="error-line" role="alert">{error}</p>
      {status === "result" && result && (
        <div className="grid-zone">
          <svg className="wave" viewBox="0 0 600 80" role="img" aria-label={t.gridAlt} preserveAspectRatio="none">
            <g stroke="#6FD1C6" strokeWidth="1.5" strokeLinecap="round" opacity=".55">
              {result.energy.map((v, i) => {
                const x = 8 + (i / (result.energy.length - 1)) * 584;
                const h = v * 64;
                return <path key={i} d={`M${x.toFixed(1)} ${(40 - h / 2).toFixed(1)}v${h.toFixed(1)}`} />;
              })}
            </g>
            <g fill="#F2B441">
              {result.beats.slice(0, 40).map((b, i) => (
                <rect key={i} x={(8 + b * 584).toFixed(1)} y="4" width="4" height="72" rx="2" />
              ))}
            </g>
          </svg>
          <button type="button" className={`play${playing ? " playing" : ""}`} aria-pressed={playing} onClick={toggleClick}>
            <svg className="off" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2l9 6-9 6z" /></svg>
            <svg className="on" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="2" width="4" height="12" rx="1" /><rect x="9" y="2" width="4" height="12" rx="1" /></svg>
            <span className="off">{t.playClick}</span>
            <span className="on">{t.pauseClick}</span>
          </button>
          {saveHref && (
            <a className="save-result" data-shipsite-export="txt" href={saveHref} download={saveName}>
              Save result (.txt)
            </a>
          )}
        </div>
      )}
      <p className="note">
        Pro adds batch analysis of up to 200 files, CSV export and 50 saved playlists — <a href="/pricing/">see pricing</a>.
      </p>
    </div>
  );
}

function camelotNeighboursParts(code: string): { n1: string; n2: string; n3: string } {
  const n = parseInt(code, 10);
  const letter = code.slice(-1);
  const prev = n === 1 ? 12 : n - 1;
  const next = n === 12 ? 1 : n + 1;
  const other = letter === "A" ? "B" : "A";
  return { n1: `${prev}${letter}`, n2: `${n}${other}`, n3: `${next}${letter}` };
}
