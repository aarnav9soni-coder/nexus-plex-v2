import React, { useRef, useEffect } from "react";
import { LiveVoiceState } from "@/hooks/useLiveVoiceWebSocket";

interface FluidAudioCanvasProps {
  voiceState: LiveVoiceState;
  inputAnalyser: AnalyserNode | null;
  outputAnalyser: AnalyserNode | null;
  audioLevel?: number;
  isMuted?: boolean;
  className?: string;
}

export const FluidAudioCanvas: React.FC<FluidAudioCanvasProps> = ({
  voiceState,
  inputAnalyser,
  outputAnalyser,
  audioLevel = 0,
  isMuted = false,
  className = "w-full h-full",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  // State interpolation references for smooth 60fps physics
  const phaseRef = useRef<number>(0);
  const radiusScaleRef = useRef<number>(1);
  const hueRef = useRef<number>(190);
  const smoothAudioRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 400);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 400);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      width = canvas.parentElement.clientWidth;
      height = canvas.parentElement.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    // Audio frequency buffers
    const freqData = new Uint8Array(128);

    // Particle orbits
    const particles: Array<{
      angle: number;
      dist: number;
      size: number;
      speed: number;
      alpha: number;
      seed: number;
    }> = [];

    for (let i = 0; i < 48; i++) {
      particles.push({
        angle: Math.random() * Math.PI * 2,
        dist: 70 + Math.random() * 90,
        size: 1 + Math.random() * 2.5,
        speed: (Math.random() * 0.01 + 0.005) * (Math.random() > 0.5 ? 1 : -1),
        alpha: 0.2 + Math.random() * 0.6,
        seed: Math.random() * 100,
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const minDim = Math.min(width, height);
      const baseRadius = minDim * 0.22;

      phaseRef.current += 0.03;
      const phase = phaseRef.current;

      // Determine active frequency analyzer
      const activeAnalyser = voiceState === "speaking" ? outputAnalyser : inputAnalyser;
      let currentAudioEnergy = 0;

      if (activeAnalyser && !isMuted) {
        try {
          activeAnalyser.getByteFrequencyData(freqData);
          let sum = 0;
          const sampleCount = Math.min(freqData.length, 32);
          for (let i = 0; i < sampleCount; i++) {
            sum += freqData[i];
          }
          currentAudioEnergy = sum / (sampleCount * 255);
        } catch (_) {}
      }

      if (voiceState === "listening") {
        currentAudioEnergy = Math.max(currentAudioEnergy, audioLevel);
      }

      // Smooth interpolation for audio energy
      smoothAudioRef.current += (currentAudioEnergy - smoothAudioRef.current) * 0.25;
      const energy = smoothAudioRef.current;

      // Color & Scale targets depending on voiceState
      let targetHue = 190; // Cyan
      let targetScale = 1.0;

      if (voiceState === "speaking") {
        targetHue = 275; // Radiant Violet / Magenta
        targetScale = 1.15 + energy * 0.45;
      } else if (voiceState === "listening") {
        targetHue = 180; // Electric Cyan / Teal
        targetScale = 1.0 + energy * 0.55;
      } else if (voiceState === "thinking") {
        targetHue = 38; // Amber / Gold
        targetScale = 1.05 + Math.sin(phase * 2) * 0.08;
      } else if (voiceState === "error") {
        targetHue = 350; // Rose
        targetScale = 0.95;
      } else {
        targetHue = 220; // Deep Blue / Twilight
        targetScale = 0.95 + Math.sin(phase) * 0.04;
      }

      hueRef.current += (targetHue - hueRef.current) * 0.08;
      radiusScaleRef.current += (targetScale - radiusScaleRef.current) * 0.12;

      const currentRadius = baseRadius * radiusScaleRef.current;
      const hue = hueRef.current;

      // 1. Ambient Background Glow Aura
      const outerGlow = ctx.createRadialGradient(cx, cy, currentRadius * 0.2, cx, cy, currentRadius * 2.4);
      outerGlow.addColorStop(0, `hsla(${hue}, 95%, 60%, ${0.28 + energy * 0.3})`);
      outerGlow.addColorStop(0.5, `hsla(${hue + 30}, 90%, 50%, ${0.12 + energy * 0.15})`);
      outerGlow.addColorStop(1, `hsla(${hue + 60}, 80%, 30%, 0)`);

      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, currentRadius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // 2. Orbital Star Dust Particles
      particles.forEach((p) => {
        p.angle += p.speed * (1 + energy * 2.5);
        const dynamicDist = p.dist * (currentRadius / baseRadius) + Math.sin(phase + p.seed) * 8;
        const px = cx + Math.cos(p.angle) * dynamicDist;
        const py = cy + Math.sin(p.angle) * dynamicDist;

        ctx.fillStyle = `hsla(${hue + (p.seed % 40) - 20}, 95%, 75%, ${p.alpha * (0.6 + energy * 0.8)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * (1 + energy * 0.8), 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Multi-harmonic Fluid Wave Rings (Harmonic Resonators)
      const ringCount = 3;
      for (let r = 0; r < ringCount; r++) {
        const ringPhase = phase * (r % 2 === 0 ? 1 : -1) + r * 1.2;
        const ringRadius = currentRadius * (0.85 + r * 0.18);
        const points = 72;

        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const freqIndex = Math.floor((i / points) * 16) % freqData.length;
          const freqOffset = (freqData[freqIndex] / 255) * (15 + r * 8);

          // Harmonic sinusoidal wobble
          const wobble =
            Math.sin(angle * 4 + ringPhase) * (8 + energy * 18) +
            Math.cos(angle * 6 - ringPhase * 1.5) * (5 + energy * 12) +
            freqOffset;

          const rad = ringRadius + wobble;
          const x = cx + Math.cos(angle) * rad;
          const y = cy + Math.sin(angle) * rad;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.closePath();

        ctx.strokeStyle = `hsla(${hue + r * 25}, 90%, 65%, ${0.4 - r * 0.08 + energy * 0.35})`;
        ctx.lineWidth = 2 + (ringCount - r) * 0.8;
        ctx.stroke();
      }

      // 4. Central Fluid Organic Core Orb
      ctx.beginPath();
      const corePoints = 64;
      for (let i = 0; i <= corePoints; i++) {
        const angle = (i / corePoints) * Math.PI * 2;
        const freqIndex = Math.floor((i / corePoints) * 12) % freqData.length;
        const freqOffset = (freqData[freqIndex] / 255) * (10 + energy * 15);

        const deformation =
          Math.sin(angle * 3 + phase * 1.8) * (6 + energy * 14) +
          Math.sin(angle * 5 - phase * 2.2) * (4 + energy * 10) +
          freqOffset;

        const rad = currentRadius * 0.72 + deformation;
        const x = cx + Math.cos(angle) * rad;
        const y = cy + Math.sin(angle) * rad;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.closePath();

      // Dynamic Radial Core Gradient
      const coreGrad = ctx.createRadialGradient(
        cx - currentRadius * 0.2,
        cy - currentRadius * 0.2,
        currentRadius * 0.05,
        cx,
        cy,
        currentRadius * 0.85
      );
      coreGrad.addColorStop(0, `hsla(${hue - 15}, 100%, 85%, 0.95)`);
      coreGrad.addColorStop(0.35, `hsla(${hue}, 95%, 60%, 0.85)`);
      coreGrad.addColorStop(0.7, `hsla(${hue + 35}, 90%, 45%, 0.7)`);
      coreGrad.addColorStop(1, `hsla(${hue + 60}, 85%, 25%, 0.4)`);

      ctx.fillStyle = coreGrad;
      ctx.fill();

      ctx.strokeStyle = `hsla(${hue - 10}, 100%, 90%, ${0.7 + energy * 0.3})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 5. Specular Highlights & Glint
      const specGrad = ctx.createRadialGradient(
        cx - currentRadius * 0.25,
        cy - currentRadius * 0.28,
        0,
        cx - currentRadius * 0.25,
        cy - currentRadius * 0.28,
        currentRadius * 0.35
      );
      specGrad.addColorStop(0, "rgba(255, 255, 255, 0.75)");
      specGrad.addColorStop(0.5, `hsla(${hue}, 100%, 90%, 0.3)`);
      specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.arc(cx - currentRadius * 0.25, cy - currentRadius * 0.28, currentRadius * 0.35, 0, Math.PI * 2);
      ctx.fill();

      animFrameIdRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      resizeObserver.disconnect();
    };
  }, [voiceState, inputAnalyser, outputAnalyser, audioLevel, isMuted]);

  return <canvas ref={canvasRef} className={className} />;
};
