"use client";

import { useRef, useState } from "react";

const IDLE_MS = 2200;
const MAX_TAPS = 10;

/**
 * The pure-JS tap tempo counter: no file, no upload, no account — the visitor
 * taps the pad in time with the beat and the browser averages the gaps.
 */
export default function TapPad() {
  const [tapBpm, setTapBpm] = useState<number | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const lastTap = useRef(0);
  const taps = useRef<number[]>([]);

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
    } else {
      setTapBpm(null);
    }
  }

  function reset() {
    taps.current = [];
    lastTap.current = 0;
    setTapBpm(null);
    setTapCount(0);
  }

  return (
    <div className="point-card" role="group" data-tap-tool aria-label="Tap tempo counter">
      <p className="note tap-tool-copy">Tap counter: tap along as you listen, live averaged BPM, reset anytime — nothing ever leaves your device.</p>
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
        {(tapBpm !== null || tapCount > 0) && (
          <button type="button" className="btn-quiet" onClick={reset}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
