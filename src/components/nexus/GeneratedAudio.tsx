"use client";

import React, { useState, useRef, useEffect } from "react";
import { Download, Volume2, VolumeX, Waves, RefreshCw, Check, Play, Pause } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { showSuccess, showError } from "@/utils/toast";

interface GeneratedAudioProps {
  url: string;
  prompt: string;
  model: string;
  messageId: string;
  lyrics?: string;
}

export function GeneratedAudio({ url, prompt, model, messageId, lyrics }: GeneratedAudioProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number>(0);

  useEffect(() => {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.volume = volume;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const onLoadedMetadata = () => {
      setDuration(audio.duration || 0);
    };

    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    const onError = () => {
      setIsPlaying(false);
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [url, volume]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // Waveform canvas render loop
  useEffect(() => {
    let animId: number;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const width = canvas.width;
      const height = canvas.height;

      ctx.clearRect(0, 0, width, height);

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#090d16");
      grad.addColorStop(1, "#111827");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const barCount = 48;
      const barWidth = width / barCount;
      const progress = duration > 0 ? currentTime / duration : 0;
      const currentBar = Math.floor(progress * barCount);

      for (let i = 0; i < barCount; i++) {
        // Procedural rhythmic height
        const seedVal = Math.sin(i * 0.45 + (isPlaying ? Date.now() * 0.005 : 1)) * 0.4 + 0.5;
        const barHeight = Math.max(6, seedVal * (height * 0.75));
        const x = i * barWidth;
        const y = (height - barHeight) / 2;

        if (i <= currentBar) {
          ctx.fillStyle = isPlaying ? "#818cf8" : "#6366f1";
        } else {
          ctx.fillStyle = "#334155";
        }

        ctx.fillRect(x + 1, y, Math.max(1, barWidth - 2), barHeight);
      }

      animId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isPlaying, currentTime, duration]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch((e) => {
        console.warn("Audio play error:", e);
      });
    }
  };

  const handleDownload = async () => {
    try {
      if (url.startsWith("data:")) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `nexus-music-${model.replace(/[^a-zA-Z0-9]/g, "-")}-${Date.now()}.wav`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setDownloadSuccess(true);
        showSuccess("Track downloaded!");
        setTimeout(() => setDownloadSuccess(false), 2000);
        return;
      }

      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `nexus-music-${Date.now()}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
      setDownloadSuccess(true);
      showSuccess("Track downloaded!");
      setTimeout(() => setDownloadSuccess(false), 2000);
    } catch (error) {
      window.open(url, "_blank");
      showSuccess("Opened in new tab");
    }
  };

  const handleRegenerate = () => {
    window.dispatchEvent(
      new CustomEvent("nexus-regenerate-audio", {
        detail: { prompt, messageId, model },
      })
    );
  };

  const formatSecs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="relative group rounded-2xl border border-slate-700/60 overflow-hidden bg-slate-950/80 shadow-2xl my-2">
      {/* Waveform Visualizer */}
      <div className="relative h-32 bg-slate-900/60">
        <canvas ref={canvasRef} width={640} height={128} className="w-full h-full" />

        {!isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40">
            <Button
              size="icon"
              variant="default"
              className="h-12 w-12 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-xl shadow-indigo-600/30 cursor-pointer"
              onClick={togglePlay}
            >
              <Play className="w-5 h-5 ml-0.5" />
            </Button>
          </div>
        )}

        {/* Overlay Controls */}
        <div className="absolute top-2.5 right-2.5 flex gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 rounded-lg bg-black/60 backdrop-blur-sm text-white hover:bg-black/80"
            onClick={handleDownload}
            disabled={downloadSuccess}
            title="Download Audio"
          >
            {downloadSuccess ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Download className="w-3.5 h-3.5" />}
          </Button>

          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 rounded-lg bg-black/60 backdrop-blur-sm text-white hover:bg-black/80"
            onClick={handleRegenerate}
            title="Regenerate Variation"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="p-3 border-t border-slate-800/60 bg-slate-900/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-slate-200 font-medium truncate max-w-[240px]">&quot;{prompt}&quot;</p>
          <Badge className="bg-indigo-500/20 text-indigo-300 border-indigo-500/30 text-[10px] px-2 py-0.5 rounded-full font-mono">
            {model || "Lyria 3 Music"}
          </Badge>
        </div>

        {lyrics && (
          <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300 font-sans italic line-clamp-2">
            &quot;{lyrics}&quot;
          </div>
        )}

        <div className="flex items-center gap-3">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white shrink-0"
            onClick={togglePlay}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </Button>

          <span className="text-[10px] text-slate-400 font-mono shrink-0">
            {formatSecs(currentTime)} / {formatSecs(duration || 30)}
          </span>

          <div className="flex-1 flex items-center gap-2">
            <button
              onClick={() => setVolume(volume === 0 ? 0.8 : 0)}
              className="text-slate-400 hover:text-white transition-colors"
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-20 sm:w-28 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}