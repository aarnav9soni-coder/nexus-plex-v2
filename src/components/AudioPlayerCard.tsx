import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Volume2,
  VolumeX,
  Sparkles,
  Music,
  Disc,
  Sliders,
  Radio,
  Repeat,
  Loader2,
  Check,
  Copy,
} from "lucide-react";
import { generateMusicTrack } from "@/utils/musicEngine";

export interface AudioMediaProps {
  prompt: string;
  audioUrl?: string;
  url?: string;
  genre?: string;
  bpm?: number;
  tempo?: number;
  mood?: string;
  keyScale?: string;
  key?: string;
  durationSeconds?: number;
  model?: string;
  seed?: number;
  onVariation?: (newAudio: any) => void;
}

export const AudioPlayerCard: React.FC<AudioMediaProps> = ({
  prompt,
  audioUrl: propAudioUrl,
  url: propUrl,
  genre: initialGenre = "80s Retro Synthwave",
  bpm: initialBpm = 124,
  tempo,
  mood: initialMood = "Energetic & Driving",
  keyScale,
  key: initialKey,
  durationSeconds: initialDuration = 30,
  model: initialModel = "Nexus Neural Music Engine",
  seed: initialSeed,
  onVariation,
}) => {
  const effectiveInitialUrl = propAudioUrl || propUrl || "";
  const effectiveBpm = initialBpm || tempo || 120;
  const effectiveKey = keyScale || initialKey || "A Minor";

  const [currentAudioUrl, setCurrentAudioUrl] = useState<string>(effectiveInitialUrl);
  const [currentGenre, setCurrentGenre] = useState<string>(initialGenre);
  const [currentBpm, setCurrentBpm] = useState<number>(effectiveBpm);
  const [currentMood, setCurrentMood] = useState<string>(initialMood);
  const [currentKey, setCurrentKey] = useState<string>(effectiveKey);
  const [currentModel, setCurrentModel] = useState<string>(initialModel);
  const [currentSeed, setCurrentSeed] = useState<number>(initialSeed || Date.now());

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialDuration);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [isGeneratingVariation, setIsGeneratingVariation] = useState(false);
  const [visualizerMode, setVisualizerMode] = useState<"bars" | "waveform">("bars");
  const [isCopied, setIsCopied] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Sync if prop changes externally
  useEffect(() => {
    if (propAudioUrl || propUrl) {
      const nextUrl = propAudioUrl || propUrl || "";
      if (nextUrl && nextUrl !== currentAudioUrl) {
        setCurrentAudioUrl(nextUrl);
      }
    }
  }, [propAudioUrl, propUrl, currentAudioUrl]);

  // Audio Event Handlers
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if (!isNaN(audioRef.current.duration) && audioRef.current.duration > 0) {
        setDuration(audioRef.current.duration);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current && !isNaN(audioRef.current.duration)) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleEnded = () => {
    if (!isLooping) {
      setIsPlaying(false);
      setCurrentTime(0);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      // Connect Web Audio Analyser if needed
      setupAudioAnalyser();
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.warn("[AudioPlayerCard] Play error:", err);
          setIsPlaying(false);
        });
    }
  };

  const setupAudioAnalyser = () => {
    if (!audioRef.current || audioContextRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.8;
      analyserRef.current = analyser;

      // Check if data URL or blob URL to avoid CORS disconnect
      if (currentAudioUrl.startsWith("data:") || currentAudioUrl.startsWith("blob:") || window.location.origin) {
        try {
          const source = ctx.createMediaElementSource(audioRef.current);
          source.connect(analyser);
          analyser.connect(ctx.destination);
          sourceNodeRef.current = source;
        } catch (e) {
          console.warn("[AudioPlayerCard] createMediaElementSource fallback:", e);
        }
      }
    } catch (err) {
      console.warn("[AudioPlayerCard] AudioContext error:", err);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !audioRef.current || duration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    const newTime = percentage * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    if (audioRef.current) {
      audioRef.current.volume = newVol;
    }
    if (newVol > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume || 0.8;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const toggleLoop = () => {
    setIsLooping((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.loop = next;
      }
      return next;
    });
  };

  // Re-generate / Create Variation Handler
  const handleCreateVariation = async () => {
    if (isGeneratingVariation) return;
    setIsGeneratingVariation(true);
    try {
      const newSeed = Math.floor(Math.random() * 1000000) + Date.now();
      const result = await generateMusicTrack(prompt, {
        seed: newSeed,
        genre: currentGenre,
        tempo: currentBpm,
      });

      if (result.url) {
        setCurrentAudioUrl(result.url);
        setCurrentSeed(newSeed);
        if (result.genre) setCurrentGenre(result.genre);
        if (result.bpm) setCurrentBpm(result.bpm);
        if (result.mood) setCurrentMood(result.mood);
        if (result.key) setCurrentKey(result.key);
        if (result.durationSeconds) setDuration(result.durationSeconds);
        if (result.model) setCurrentModel(result.model);

        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          setCurrentTime(0);
          audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
        }

        if (onVariation) {
          onVariation(result);
        }
      }
    } catch (err) {
      console.error("[AudioPlayerCard] Variation error:", err);
    } finally {
      setIsGeneratingVariation(false);
    }
  };

  // Download Audio File
  const handleDownload = () => {
    if (!currentAudioUrl) return;
    const sanitizedPrompt = prompt
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    const fileName = `nexus-${sanitizedPrompt || "music"}-${currentBpm}bpm.wav`;

    const a = document.createElement("a");
    a.href = currentAudioUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(prompt);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  // Waveform & Frequency Equalizer Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let step = 0;

    const dataArray = new Uint8Array(64);

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      let hasLiveAudioData = false;
      if (analyserRef.current && isPlaying) {
        try {
          analyserRef.current.getByteFrequencyData(dataArray);
          hasLiveAudioData = dataArray.some((val) => val > 0);
        } catch (e) {
          hasLiveAudioData = false;
        }
      }

      if (visualizerMode === "bars") {
        const numBars = 36;
        const spacing = 3;
        const totalSpacing = spacing * (numBars - 1);
        const barWidth = (width - totalSpacing) / numBars;

        for (let i = 0; i < numBars; i++) {
          let barHeight = 4;
          if (isPlaying) {
            if (hasLiveAudioData) {
              const freqIdx = Math.floor((i / numBars) * dataArray.length);
              const val = dataArray[freqIdx] / 255;
              barHeight = Math.max(4, val * (height - 8));
            } else {
              // Smooth procedural reactive equalizer when playing
              const harmonic =
                Math.sin(step * 0.12 + i * 0.35) * 0.4 +
                Math.sin(step * 0.08 - i * 0.2) * 0.3 +
                Math.cos(step * 0.15 + i * 0.5) * 0.3;
              const normalized = Math.max(0.1, (harmonic + 1) / 2);
              barHeight = Math.max(4, normalized * (height - 6));
            }
          } else {
            // Idle ambient waveform
            barHeight = 4 + Math.sin(i * 0.4 + step * 0.02) * 2;
          }

          const x = i * (barWidth + spacing);
          const y = height - barHeight;

          const gradient = ctx.createLinearGradient(0, height, 0, 0);
          gradient.addColorStop(0, "#06B6D4"); // Cyan
          gradient.addColorStop(0.5, "#8B5CF6"); // Violet
          gradient.addColorStop(1, "#EC4899"); // Pink

          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, [2, 2, 0, 0]);
          ctx.fill();
        }
      } else {
        // Continuous Oscilloscope Waveform Line
        ctx.beginPath();
        ctx.lineWidth = 2.5;
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, "#06B6D4");
        gradient.addColorStop(0.5, "#8B5CF6");
        gradient.addColorStop(1, "#3B82F6");
        ctx.strokeStyle = gradient;

        const sliceWidth = width / 64;
        let x = 0;

        for (let i = 0; i < 64; i++) {
          let v = 0.5;
          if (isPlaying) {
            const wave = Math.sin(step * 0.15 + i * 0.25) * Math.cos(step * 0.1 - i * 0.15);
            v = 0.5 + wave * 0.35;
          } else {
            v = 0.5 + Math.sin(i * 0.1 + step * 0.02) * 0.05;
          }

          const y = v * height;
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }
        ctx.stroke();
      }

      step += 1;
      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, visualizerMode]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="my-4 rounded-2xl bg-card border border-border shadow-xl overflow-hidden backdrop-blur-md"
    >
      {/* Hidden Audio Tag */}
      {currentAudioUrl && (
        <audio
          ref={audioRef}
          src={currentAudioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
          loop={isLooping}
          preload="metadata"
        />
      )}

      {/* Header Bar */}
      <div className="px-4 py-3 bg-muted/40 border-b border-border/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
            <Music className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-xs text-foreground truncate">
                {currentGenre}
              </h4>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-500 border border-cyan-500/20 font-medium">
                {currentBpm} BPM
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              Key: <span className="text-foreground font-medium">{currentKey}</span> • Mood: <span className="text-foreground font-medium">{currentMood}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Visualizer Mode Toggle */}
          <button
            type="button"
            onClick={() => setVisualizerMode((prev) => (prev === "bars" ? "waveform" : "bars"))}
            title={`Switch to ${visualizerMode === "bars" ? "Waveform" : "Equalizer Bars"}`}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
          >
            {visualizerMode === "bars" ? <Sliders className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
          </button>

          {/* Prompt Copy */}
          <button
            type="button"
            onClick={handleCopyPrompt}
            title="Copy prompt text"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
          >
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {/* Spinning Vinyl Indicator */}
          <div className="pl-1">
            <Disc
              className={`w-5 h-5 text-purple-500 transition-transform ${
                isPlaying ? "animate-spin" : "opacity-60"
              }`}
              style={{ animationDuration: `${Math.max(1, 60 / currentBpm)}s` }}
            />
          </div>
        </div>
      </div>

      {/* Main Body */}
      <div className="p-4 space-y-3.5">
        {/* Prompt Quote Display */}
        <div className="px-3 py-2 rounded-xl bg-muted/30 border border-border/40 text-xs text-muted-foreground flex items-center justify-between gap-2">
          <span className="italic truncate">"{prompt}"</span>
          <span className="text-[10px] text-muted-foreground/70 shrink-0 font-mono">
            Seed #{currentSeed.toString().slice(-6)}
          </span>
        </div>

        {/* Waveform / Equalizer Canvas */}
        <div className="relative h-16 w-full bg-background/80 rounded-xl border border-border/50 p-2 flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            width={480}
            height={64}
            className="w-full h-full object-cover"
          />
          {isGeneratingVariation && (
            <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 text-cyan-500 animate-spin" />
              <span className="text-xs text-cyan-500 font-medium">Synthesizing variation...</span>
            </div>
          )}
        </div>

        {/* Interactive Scrub / Timeline Progress Bar */}
        <div className="space-y-1.5">
          <div
            ref={progressBarRef}
            onClick={handleSeek}
            className="relative h-2 w-full bg-muted/60 rounded-full cursor-pointer overflow-hidden group hover:h-2.5 transition-all"
          >
            <div
              className="h-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 rounded-full transition-all relative"
              style={{ width: `${progressPercent}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Controls Ribbon */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            {/* Play/Pause Button */}
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={togglePlay}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all ${
                isPlaying
                  ? "bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20"
                  : "bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-cyan-500/25"
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
            </motion.button>

            {/* Loop Toggle */}
            <button
              type="button"
              onClick={toggleLoop}
              title={isLooping ? "Looping enabled" : "Enable loop"}
              className={`p-2 rounded-xl transition-colors ${
                isLooping
                  ? "bg-cyan-500/15 text-cyan-500 border border-cyan-500/30"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>

            {/* Volume Control */}
            <div className="flex items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                className="w-16 h-1 bg-muted rounded-lg accent-cyan-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Action Buttons: Variation & Download */}
          <div className="flex items-center gap-2">
            {/* Create Variation / Re-generate Button */}
            <button
              type="button"
              onClick={handleCreateVariation}
              disabled={isGeneratingVariation}
              title="Generate a new variation of this track"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground border border-border/80 transition-all hover:border-cyan-500/40 disabled:opacity-50"
            >
              {isGeneratingVariation ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              )}
              <span className="hidden sm:inline">Variation</span>
            </button>

            {/* Download Button */}
            <button
              type="button"
              onClick={handleDownload}
              title="Download audio track (.wav)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-500 border border-cyan-500/30 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WAV</span>
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
