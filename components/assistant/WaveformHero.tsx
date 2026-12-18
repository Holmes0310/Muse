"use client";

import { useEffect, useRef, useState } from "react";
import Strands from "@/components/Strands";
import type { AppState } from "./types";

const STRAND_COLORS = ["#f97316", "#7c3aed", "#06b6d4"];
const FADE_MS = 220;

type StrandsStateConfig = {
  intensity: number;
  speed: number;
  amplitude: number;
  saturation: number;
  glass?: boolean;
  refraction?: number;
  dispersion?: number;
  glassSize?: number;
};

const STATE_CONFIG: Record<AppState, StrandsStateConfig> = {
  idle: { intensity: 0.6, speed: 0.5, amplitude: 1, saturation: 1 },
  thinking: {
    intensity: 0.6,
    speed: 0.5,
    amplitude: 3,
    saturation: 2,
    glass: true,
    refraction: 0.3,
    dispersion: 1,
    glassSize: 0.2,
  },
  speaking: { intensity: 1, speed: 3, amplitude: 1.4, saturation: 2 },
  error: { intensity: 0.35, speed: 0.2, amplitude: 0.7, saturation: 0.35 },
};

export function WaveformHero({ appState }: { appState: AppState }) {
  // A single, never-remounted Strands instance. The fade is driven by its own
  // `opacity` prop (a shader uniform Strands already reads every frame), not by
  // a CSS/DOM opacity transition — that ruled out any browser compositor-layer
  // promotion glitch and any WebGL-context re-init timing as the flash source.
  const [layerAppState, setLayerAppState] = useState(appState);
  const [fadeOpacity, setFadeOpacity] = useState(1);

  const targetRef = useRef(appState);
  useEffect(() => {
    targetRef.current = appState;
  }, [appState]);

  const shownRef = useRef(appState);
  const opacityRef = useRef(1);
  const modeRef = useRef<"steady" | "out" | "in">("steady");
  const phaseStartRef = useRef(0);
  const phaseFromRef = useRef(1);

  useEffect(() => {
    let rafId = 0;

    function tick(now: number) {
      rafId = requestAnimationFrame(tick);

      if (modeRef.current === "steady") {
        if (shownRef.current !== targetRef.current) {
          modeRef.current = "out";
          phaseStartRef.current = now;
          phaseFromRef.current = opacityRef.current;
        }
        return;
      }

      const t = Math.min((now - phaseStartRef.current) / FADE_MS, 1);

      if (modeRef.current === "out") {
        opacityRef.current = phaseFromRef.current * (1 - t);
        setFadeOpacity(opacityRef.current);
        if (t >= 1) {
          // Swap the config only once opacity has actually reached zero, so
          // whatever the shader does on the first frame of the new config
          // (e.g. switching the glass render pass) is scaled to invisible.
          shownRef.current = targetRef.current;
          setLayerAppState(shownRef.current);
          modeRef.current = "in";
          phaseStartRef.current = now;
          phaseFromRef.current = 0;
        }
      } else if (modeRef.current === "in") {
        opacityRef.current = t;
        setFadeOpacity(opacityRef.current);
        if (t >= 1) {
          modeRef.current = "steady";
        }
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative h-full w-full">
      <Strands
        colors={STRAND_COLORS}
        count={3}
        waviness={1}
        thickness={0.7}
        glow={2.6}
        taper={3}
        spread={1}
        hueShift={0}
        scale={0.75}
        {...STATE_CONFIG[layerAppState]}
        opacity={fadeOpacity}
        style={undefined}
      />
    </div>
  );
}
