"use client";

import { useRef, useState } from "react";
import { analyseFile } from "./BpmKeyDetector";

type RecheckResult = {
  name: string;
  bpm: number;
  half: number;
  double: number;
};

const IDLE_MS = 2200;
const MAX_TAPS = 10;

export default function TapRecheck() {
  const [tapBpm, setTapBpm] = useState<number | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const [result, setResult] = useState<RecheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const lastTap = useRef(0);
  const taps = useRef<number[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function recordTap() {
    const now = performance.now();
    if (now - lastTap.current > IDLE_MS) taps.current = [];
    lastTap.current = now;
    taps.current.push(now);
    if (taps.current.length > MAX_TAPS) taps.current.shift();
    setTapCount(taps.current.length);
    if (taps.current.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < taps.current.length; i++) gaps.push(taps.current[i] - taps.current[i - 1]);
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      setTapBpm(Math.round((60000 / avg) * 10) / 10);
    }
  }

  function compare() {
    if (!tapBpm || !result) return null;
    const rel = (v: number) => Math.abs(v - tapBpm) / tapBpm;
    if (rel(result.bpm) < 0.06) return `Your ${tapBpm} BPM tap agrees with the detected reading — trust it.`;
    if (rel(result.half) < 0.06) return `Your ${tapBpm} BPM tap matches the half-time reading: you feel the beat at half of what was detected. Both are the same pulse.`;
    if (rel(result.double) < 0.06) return `Your ${tapBpm} BPM tap matches the double-time reading: you feel the beat twice as fast as detected. Both are the same pulse.`;
    return "Your tap disagrees with all three values — see the hard cases below and try a denser section of the track.";
  }

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const analysis = await analyseFile(file, () => {});
      const bpm = Math.round(analysis.bpm * 10) / 10;
      setResult({
        name: file.name,
        bpm,
        half: Math.round((bpm / 2) * 10) / 10,
        double: Math.round((bpm * 2) * 10) / 10,
      });
    } catch {
      setError("This file could not be decoded in the browser. Try an MP3, WAV, FLAC, M4A or OGG file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="point-card" role="group" data-tap-recheck aria-label="Tap tempo counter and re-check">
      <h3>Do the check here</h3>
      <p className="note">Tap the pad in time with the beat, or drop the track in to re-run this site's own detection and compare.</p>

      <div className="tap-pad-row">
        <button
          type="button"
          className="btn-primary tap-pad"
          onPointerDown={(e) => {
            e.preventDefault();
            recordTap();
          }}
          onClick={(e) => {
            if (e.detail === 0) recordTap();
          }}
        >
          Tap the beat here
        </button>
        <div className="tap-readout" role="status">
          {tapBpm ? (
            <>
              <strong>{tapBpm} BPM</strong>
              <span className="note">{tapCount} taps</span>
            </>
          ) : (
            <span className="note">Tap tempo: waiting for your taps…</span>
          )}
        </div>
      </div>

      <div
        className={`tap-drop ${dragging ? "is-dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
      >
        <p className="note">
          {busy
            ? "Analysing your track locally in this tab…"
            : result
              ? `Detected ${result.bpm} BPM in ${result.name} — half ${result.half}, double ${result.double}.`
              : "Drop an audio file here to re-check it with the same detector the tool uses. The file never leaves your device."}
        </p>
        {compare() && <p>{compare()}</p>}
        {error && <p>{error}</p>}
        <button type="button" className="btn-quiet" onClick={() => inputRef.current?.click()}>
          Choose a file instead
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
