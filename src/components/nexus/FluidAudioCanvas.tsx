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

  // State interpolation references for ultra-smooth 60fps physics
  const phaseRef = useRef<number>(0);
  const radiusScaleRef = useRef<number>(1);
  const smoothAudioRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 360);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 360);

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

    // Audio frequency data buffer
    const freqData = new Uint8Array(128);

    // Floating stardust particles (subtle ChatGPT/Nexus aesthetic)
    const particles: Array<{
      angle: number;
      dist: number;
      size: number;
      speed: number;
      alpha: number;
      seed: number;
    }> = [];

    for (let i = 0; i < 40; i++) {
      particles.push({
        angle: Math.random() * Math.PI * 2,
        dist: 80 + Math.random() * 95,
        size: 1 + Math.random() * 2,
        speed: (Math.random() * 0.008 + 0.003) * (Math.random() > 0.5 ? 1 : -1),
        alpha: 0.15 + Math.random() * 0.5,
        seed: Math.random() * 100,
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const minDim = Math.min(width, height);
      const baseRadius = minDim * 0.23;

      phaseRef.current += 0.025;
      const phase = phaseRef.current;

      // Audio analysis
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

      // Smooth dampening
      smoothAudioRef.current += (currentAudioEnergy - smoothAudioRef.current) * 0.22;
      const energy = smoothAudioRef.current;

      // ChatGPT-style dynamic color palette & scaling
      let targetScale = 1.0;
      let primaryGlow = "rgba(6, 182, 212, 0.35)"; // Cyan
      let secondaryGlow = "rgba(59, 130, 246, 0.2)"; // Blue
      let coreColorStart = "#E0F2FE";
      let coreColorMid = "#38BDF8";
      let coreColorEnd = "#0284C7";

      if (voiceState === "speaking") {
        targetScale = 1.12 + energy * 0.4;
        primaryGlow = "rgba(168, 85, 247, 0.45)"; // Radiant Purple
        secondaryGlow = "rgba(236, 72, 153, 0.25)"; // Pink
        coreColorStart = "#FAF5FF";
        coreColorMid = "#C084FC";
        coreColorEnd = "#7E22CE";
      } else if (voiceState === "listening") {
        targetScale = 1.0 + energy * 0.5;
        if (isMuted) {
          primaryGlow = "rgba(244, 63, 94, 0.25)";
          secondaryGlow = "rgba(225, 29, 72, 0.15)";
          coreColorStart = "#FFE4E6";
          coreColorMid = "#FB7185";
          coreColorEnd = "#E11D48";
        } else {
          primaryGlow = "rgba(6, 182, 212, 0.4)";
          secondaryGlow = "rgba(14, 165, 233, 0.25)";
          coreColorStart = "#ECFEFF";
          coreColorMid = "#22D3EE";
          coreColorEnd = "#0891B2";
        }
      } else if (voiceState === "thinking") {
        targetScale = 1.04 + Math.sin(phase * 2.5) * 0.06;
        primaryGlow = "rgba(245, 158, 11, 0.4)";
        secondaryGlow = "rgba(217, 119, 6, 0.2)";
        coreColorStart = "#FFFBEB";
        coreColorMid = "#FBBF24";
        coreColorEnd = "#D97706";
      } else if (voiceState === "error") {
        targetScale = 0.95;
        primaryGlow = "rgba(239, 68, 68, 0.35)";
        secondaryGlow = "rgba(185, 28, 28, 0.2)";
        coreColorStart = "#FEF2F2";
        coreColorMid = "#F87171";
        coreColorEnd = "#DC2626";
      } else {
        targetScale = 0.96 + Math.sin(phase) * 0.03;
      }

      radiusScaleRef.current += (targetScale - radiusScaleRef.current) * 0.14;
      const currentRadius = baseRadius * radiusScaleRef.current;

      // 1. Atmospheric Diffused Aura Glow
      const ambientGlow = ctx.createRadialGradient(cx, cy, currentRadius * 0.1, cx, cy, currentRadius * 2.6);
      ambientGlow.addColorStop(0, primaryGlow);
      ambientGlow.addColorStop(0.5, secondaryGlow);
      ambientGlow.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = ambientGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, currentRadius * 2.6, 0, Math.PI * 2);
      ctx.fill();

      // 2. Subtle Orbiting Particles
      particles.forEach((p) => {
        p.angle += p.speed * (1 + energy * 2);
        const dynamicDist = p.dist * (currentRadius / baseRadius) + Math.sin(phase + p.seed) * 6;
        const px = cx + Math.cos(p.angle) * dynamicDist;
        const py = cy + Math.sin(p.angle) * dynamicDist;

        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * (0.4 + energy * 0.6)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * (1 + energy * 0.6), 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Harmonic Resonator Wave Rings (ChatGPT Voice Ripples)
      const ringCount = 2;
      for (let r = 0; r < ringCount; r++) {
        const ringPhase = phase * (r % 2 === 0 ? 1 : -1) + r * 1.5;
        const ringRadius = currentRadius * (0.88 + r * 0.22);
        const points = 60;

        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const freqIndex = Math.floor((i / points) * 16) % freqData.length;
          const freqOffset = (freqData[freqIndex] / 255) * (12 + r * 8);

          const wobble =
            Math.sin(angle * 4 + ringPhase) * (6 + energy * 16) +
            Math.cos(angle * 6 - ringPhase) * (4 + energy * 10) +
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

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 - r * 0.05 + energy * 0.25})`;
        ctx.lineWidth = 1.5 + (ringCount - r) * 0.5;
        ctx.stroke();
      }

      // 4. Central Fluid Organic Core (ChatGPT-style morphing orb)
      ctx.beginPath();
      const corePoints = 64;
      for (let i = 0; i <= corePoints; i++) {
        const angle = (i / corePoints) * Math.PI * 2;
        const freqIndex = Math.floor((i / corePoints) * 12) % freqData.length;
        const freqOffset = (freqData[freqIndex] / 255) * (8 + energy * 14);

        const deformation =
          Math.sin(angle * 3 + phase * 1.5) * (5 + energy * 12) +
          Math.sin(angle * 5 - phase * 2.0) * (3 + energy * 8) +
          freqOffset;

        const rad = currentRadius * 0.76 + deformation;
        const x = cx + Math.cos(angle) * rad;
        const y = cy + Math.sin(angle) * rad;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.closePath();

      // Multi-stop Core Radial Gradient
      const coreGrad = ctx.createRadialGradient(
        cx - currentRadius * 0.22,
        cy - currentRadius * 0.22,
        currentRadius * 0.05,
        cx,
        cy,
        currentRadius * 0.82
      );
      coreGrad.addColorStop(0, coreColorStart);
      coreGrad.addColorStop(0.35, coreColorMid);
      coreGrad.addColorStop(0.85, coreColorEnd);
      coreGrad.addColorStop(1, "rgba(0, 0, 0, 0.4)");

      ctx.fillStyle = coreGrad;
      ctx.fill();

      // Soft Core Border
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + energy * 0.4})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 5. Specular Gloss Reflection
      const specGrad = ctx.createRadialGradient(
        cx - currentRadius * 0.24,
        cy - currentRadius * 0.26,
        0,
        cx - currentRadius * 0.24,
        cy - currentRadius * 0.26,
        currentRadius * 0.32
      );
      specGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      specGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.25)");
      specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.arc(cx - currentRadius * 0.24, cy - currentRadius * 0.26, currentRadius * 0.32, 0, Math.PI * 2);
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
