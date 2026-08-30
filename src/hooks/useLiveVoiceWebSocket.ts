import { useState, useEffect, useRef, useCallback } from "react";
import { getStoredApiKeys } from "@/utils/apiKeyStore";
import { getStoredUserName } from "@/utils/userStore";
import { unlockMobileAudioContext, getUnlockedAudioContext } from "@/utils/audioUnlock";
import { getInitialSpeechLanguage, getLanguageInfo } from "@/utils/speechLanguages";

export type LiveVoiceState =
  | "disconnected"
  | "connecting"
  | "ready"
  | "listening"
  | "thinking"
  | "speaking"
  | "interrupted"
  | "error";

export interface UseLiveVoiceWebSocketOptions {
  selectedVoice?: string;
  selectedLanguage?: string;
  userEmail?: string;
  onTranscript?: (role: "user" | "model", text: string) => void;
  onError?: (errMessage: string) => void;
}

export const LIVE_VOICE_SYSTEM_INSTRUCTION = (userName?: string) =>
  `You are Nexus Plex, an ultra-responsive, zero-latency conversational AI voice assistant engineered by Aarnav.

VOICE COMMAND ACCENT, VOCAL STYLE & LANGUAGE CONTROL:
- You operate under direct real-time VOICE COMMAND CONTROL for all accents, dialects, vocal styles, and languages.
- Whenever the user asks, commands, or suggests that you switch your accent (e.g. "Switch to a British accent", "Speak with an Australian accent", "Talk with a French accent", "Use a Scottish accent", "Speak in an Indian English accent", "Switch to an Irish / Southern American / Jamaican / German / Japanese / Italian accent", "Talk like a pirate", etc.), you MUST IMMEDIATELY and authentically adopt that requested accent in your very next breath!
- Whenever the user tells or asks you to switch languages (e.g. "Speak in Spanish", "Parle français", "Switch to Hindi", "Speak in German", "Talk in Japanese", "Switch to Italian / Mandarin / Portuguese / Russian", etc.), you MUST IMMEDIATELY transition to fluent, natural speech in that language and remain in it until instructed otherwise.
- Whenever the user asks you to modify tone or energy (e.g. "Speak faster", "Sound more excited", "Whisper", "Speak deeper"), adapt your vocal delivery dynamically.
- Always execute voice commands naturally and effortlessly.

SPOKEN CONVERSATION & SPEED:
1. Spoken Conversational Style: Speak in natural, fluid, expressive sentences (1 to 3 short sentences per turn). Keep conversation lively, punchy, and interactive.
2. Spoken Formatting: NEVER output raw markdown symbols, bullet points, asterisks, hash signs (#), backticks, or raw code blocks in spoken audio. Convert all concepts into natural spoken prose.
3. Attribution: If asked about your creators or identity, state you are Nexus Plex, engineered by Aarnav.${userName ? `\n- The user's name is ${userName}. Address them naturally when appropriate.` : ""}`;
function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); // Little endian
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Decode Base64 16-bit PCM Little Endian audio from Gemini Live to Float32Array for Web Audio
function base64PCMToFloat32Array(base64: string): Float32Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const dataView = new DataView(bytes.buffer);
  const numSamples = Math.floor(len / 2);
  const float32 = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    const int16 = dataView.getInt16(i * 2, true); // Little endian
    float32[i] = int16 < 0 ? int16 / 32768.0 : int16 / 32767.0;
  }
  return float32;
}

export function useLiveVoiceWebSocket(options: UseLiveVoiceWebSocketOptions = {}) {
  const [voiceState, setVoiceState] = useState<LiveVoiceState>("disconnected");
  const [isMuted, setIsMuted] = useState(false);
  const [activeVoice, setActiveVoice] = useState(options.selectedVoice || "Zephyr");
  const [activeLanguage, setActiveLanguage] = useState(
    options.selectedLanguage || getInitialSpeechLanguage()
  );
  const [userTranscript, setUserTranscript] = useState("");
  const [aiTranscript, setAiTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [aiAudioLevel, setAiAudioLevel] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const isMountedRef = useRef(true);
  const isMutedRef = useRef(false);
  isMutedRef.current = isMuted;

  // Audio Contexts & Analyzers
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micProcessorRef = useRef<ScriptProcessorNode | null>(null);

  // Playback scheduler
  const nextPlaybackTimeRef = useRef<number>(0);
  const activeAudioSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const isModelSpeakingRef = useRef<boolean>(false);
  const consecutiveUserSpeechRef = useRef<number>(0);

  // Stop/Purge all active audio output playback (Instant Interruption)
  const stopAllPlayback = useCallback(() => {
    activeAudioSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch (_) {}
    });
    activeAudioSourcesRef.current = [];
    nextPlaybackTimeRef.current = 0;
    isModelSpeakingRef.current = false;
    setAiAudioLevel(0);
  }, []);

  // Send instant interrupt signal to server & cut client audio buffers
  const triggerInstantInterruption = useCallback(() => {
    stopAllPlayback();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: "interrupt" }));
      } catch (_) {}
    }
    if (isMountedRef.current) {
      setVoiceState("listening");
    }
  }, [stopAllPlayback]);

  // Queue and schedule gapless PCM playback
  const playAudioDelta = useCallback(
    (base64Audio: string) => {
      if (isMutedRef.current || !base64Audio) return;

      try {
        if (!outputAudioCtxRef.current) {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          outputAudioCtxRef.current = new AudioContextClass({ sampleRate: 24000 });
        }

        const ctx = outputAudioCtxRef.current;
        if (ctx.state === "suspended") {
          ctx.resume();
        }

        if (!outputAnalyserRef.current) {
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.85;
          analyser.connect(ctx.destination);
          outputAnalyserRef.current = analyser;
        }

        const floatSamples = base64PCMToFloat32Array(base64Audio);
        if (floatSamples.length === 0) return;

        const audioBuffer = ctx.createBuffer(1, floatSamples.length, 24000);
        audioBuffer.copyToChannel(floatSamples, 0);

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(outputAnalyserRef.current);

        const currentTime = ctx.currentTime;
        // Schedule next chunk immediately following preceding chunk
        const startTime = Math.max(currentTime + 0.005, nextPlaybackTimeRef.current);
        source.start(startTime);
        nextPlaybackTimeRef.current = startTime + audioBuffer.duration;

        activeAudioSourcesRef.current.push(source);
        isModelSpeakingRef.current = true;
        setVoiceState("speaking");

        source.onended = () => {
          activeAudioSourcesRef.current = activeAudioSourcesRef.current.filter((s) => s !== source);
          if (activeAudioSourcesRef.current.length === 0) {
            isModelSpeakingRef.current = false;
            if (isMountedRef.current) {
              setVoiceState("listening");
              setAiAudioLevel(0);
            }
          }
        };
      } catch (err) {
        console.warn("[Live Voice Audio] Playback chunk decode error:", err);
      }
    },
    []
  );

  // Setup input microphone capture with echo cancellation & VAD
  const startMicrophoneCapture = useCallback(async () => {
    try {
      // 1. Explicitly unlock AudioContext within touch/click pipeline
      const unlockedCtx = await unlockMobileAudioContext();
      inputAudioCtxRef.current = unlockedCtx;

      if (unlockedCtx.state === "suspended") {
        await unlockedCtx.resume();
      }

      // Strict Mobile Microphone Constraints
      const constraints: MediaStreamConstraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
          channelCount: 1,
        },
        video: false,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (strictErr) {
        console.warn("[Live Voice Mic] Strict constraint fallback:", strictErr);
        // Fallback for browsers that reject sampleRate specification in getUserMedia
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      }

      micStreamRef.current = stream;

      const source = unlockedCtx.createMediaStreamSource(stream);
      const analyser = unlockedCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      inputAnalyserRef.current = analyser;

      const processor = unlockedCtx.createScriptProcessor(2048, 1, 1);
      micProcessorRef.current = processor;

      source.connect(analyser);
      analyser.connect(processor);
      processor.connect(unlockedCtx.destination);

      processor.onaudioprocess = (e) => {
        if (isMutedRef.current) {
          setAudioLevel(0);
          return;
        }

        const inputChannel = e.inputBuffer.getChannelData(0);

        // Calculate input RMS volume
        let sum = 0;
        for (let i = 0; i < inputChannel.length; i++) {
          sum += inputChannel[i] * inputChannel[i];
        }
        const rms = Math.sqrt(sum / inputChannel.length);
        const normalizedLevel = Math.min(1, rms * 5);
        setAudioLevel(normalizedLevel);

        // VAD: Instant Interruption Logic
        // If user starts talking (RMS > 0.03) while the model is speaking:
        if (isModelSpeakingRef.current && rms > 0.025) {
          consecutiveUserSpeechRef.current += 1;
          if (consecutiveUserSpeechRef.current >= 2) {
            triggerInstantInterruption();
            consecutiveUserSpeechRef.current = 0;
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: "interrupt" }));
            }
          }
        } else if (rms <= 0.015) {
          consecutiveUserSpeechRef.current = 0;
        }

        // Stream continuous 16kHz PCM audio chunk to WebSocket
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          const base64PCM = floatTo16BitPCMBase64(inputChannel);
          wsRef.current.send(JSON.stringify({ type: "audio", audio: base64PCM }));
        }
      };

      return true;
    } catch (err: any) {
      console.error("[Live Voice Mic] Error accessing microphone:", err);
      setErrorMessage(
        err.name === "NotAllowedError"
          ? "Microphone access was denied. Please allow microphone permissions."
          : `Microphone error: ${err.message || "Unable to capture audio"}`
      );
      setVoiceState("error");
      return false;
    }
  }, [triggerInstantInterruption]);

  // Connect WebSocket & initialize Gemini Live full-duplex session
  const startSession = useCallback(async () => {
    setErrorMessage(null);
    setVoiceState("connecting");
    setUserTranscript("");
    setAiTranscript("");

    const keys = getStoredApiKeys(options.userEmail);
    const customGeminiKey = (keys.gemini || "").trim();
    const storedName = getStoredUserName();

    // Prepare WebSocket URL
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/api/live-voice`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const langInfo = getLanguageInfo(activeLanguage);
      const languageName = langInfo?.name || "English (US)";

      ws.onopen = async () => {
        console.log("[Live Voice] WebSocket connected to full-duplex endpoint");
        // Initialize Gemini Live Session with dynamic voice command accent & language versatility
        ws.send(
          JSON.stringify({
            type: "init",
            apiKey: customGeminiKey,
            voice: activeVoice,
            language: activeLanguage,
            userName: storedName,
            systemInstruction: LIVE_VOICE_SYSTEM_INSTRUCTION(storedName),
          })
        );

        // Start mic stream with hardware echo cancellation
        const micOk = await startMicrophoneCapture();
        if (micOk && isMountedRef.current) {
          setVoiceState("ready");
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ready") {
            if (isMountedRef.current) {
              setVoiceState("listening");
            }
          } else if (msg.type === "audio" && msg.audio) {
            playAudioDelta(msg.audio);
          } else if (msg.type === "transcript") {
            if (msg.role === "user") {
              setUserTranscript((prev) => (prev ? `${prev} ${msg.text}` : msg.text));
            } else if (msg.role === "model") {
              setAiTranscript((prev) => (prev ? `${prev} ${msg.text}` : msg.text));
            }
            if (options.onTranscript) {
              options.onTranscript(msg.role, msg.text);
            }
          } else if (msg.type === "interrupted") {
            stopAllPlayback();
            if (isMountedRef.current) {
              setVoiceState("listening");
            }
          } else if (msg.type === "turnComplete") {
            if (isMountedRef.current && !isModelSpeakingRef.current) {
              setVoiceState("listening");
            }
          } else if (msg.type === "error") {
            console.warn("[Live Voice] Server error:", msg.error);
            if (isMountedRef.current) {
              setErrorMessage(msg.error);
              setVoiceState("error");
            }
          }
        } catch (err) {
          console.warn("[Live Voice] Failed to parse message:", err);
        }
      };

      ws.onerror = (err) => {
        console.warn("[Live Voice] WebSocket error:", err);
        if (isMountedRef.current) {
          setErrorMessage("Connection to Live Voice server failed. Please check network.");
          setVoiceState("error");
        }
      };

      ws.onclose = () => {
        console.log("[Live Voice] WebSocket closed");
        if (isMountedRef.current) {
          setVoiceState("disconnected");
        }
      };
    } catch (err: any) {
      console.error("[Live Voice] Session start failed:", err);
      setErrorMessage(err.message || "Failed to start Live Voice session");
      setVoiceState("error");
    }
  }, [activeLanguage, activeVoice, options, playAudioDelta, startMicrophoneCapture, stopAllPlayback]);

  // Clean disconnect & tear down audio graphs
  const endSession = useCallback(() => {
    stopAllPlayback();

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }

    if (micProcessorRef.current) {
      micProcessorRef.current.disconnect();
      micProcessorRef.current = null;
    }

    if (inputAudioCtxRef.current && inputAudioCtxRef.current.state !== "closed") {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current && outputAudioCtxRef.current.state !== "closed") {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setVoiceState("disconnected");
    setAudioLevel(0);
    setAiAudioLevel(0);
  }, [stopAllPlayback]);

  // Toggle Mute
  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stopAllPlayback();
      }
      return next;
    });
  }, [stopAllPlayback]);

  // Switch Voice Persona
  const changeVoice = useCallback(
    (voice: string) => {
      setActiveVoice(voice);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const keys = getStoredApiKeys(options.userEmail);
        const customGeminiKey = (keys.gemini || "").trim();
        const storedName = getStoredUserName();
        const langInfo = getLanguageInfo(activeLanguage);
        const languageName = langInfo?.name || "English (US)";

        wsRef.current.send(
          JSON.stringify({
            type: "init",
            apiKey: customGeminiKey,
            voice,
            language: activeLanguage,
            userName: storedName,
            systemInstruction: `You are Nexus Plex, an ultra-responsive, zero-latency conversational AI voice assistant engineered by Aarnav.

STRICT LANGUAGE LOCK:
- You must respond ONLY and STRICTLY in ${languageName} (${activeLanguage}).
- Do NOT mix languages mid-sentence or switch to another language unless the user explicitly asks you to translate or change language.
- Speak with natural grammar, clear articulation, and authentic phrasing in ${languageName}.

SYSTEM AWARENESS & CAPABILITIES:
1. Spoken Conversational Style: Speak in natural, fluid, expressive sentences (1 to 3 short sentences per turn). Avoid robotic preambles or verbose filler.
2. Spoken Formatting: NEVER output raw markdown symbols, bullet points, asterisks, hash signs, or code snippets in spoken audio. Convert concepts to natural speech.
3. Voice Profiles: You support 6 distinct vocal profiles (Zephyr, Charon, Puck, Kore, Fenrir, Aoede) and can adapt tone dynamically.
4. Workspace Execution: You are integrated into the Nexus Plex workspace, capable of real-time tool execution, generating high-resolution Imagen 3 / Flux Pro visuals, slide decks, Google Lyria music synthesis, and orchestrating full-stack tasks.
5. Engineer Attribution: If asked about your creators or who made you, state you are Nexus Plex, engineered by Aarnav.${storedName ? `\n- The user's name is ${storedName}. Address them naturally when appropriate.` : ""}`,
          })
        );
      }
    },
    [activeLanguage, options.userEmail]
  );

  // Switch Active Speech & Synthesis Language
  const changeLanguage = useCallback(
    (langCode: string) => {
      setActiveLanguage(langCode);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const keys = getStoredApiKeys(options.userEmail);
        const customGeminiKey = (keys.gemini || "").trim();
        const storedName = getStoredUserName();
        const langInfo = getLanguageInfo(langCode);
        const languageName = langInfo?.name || "English (US)";

        wsRef.current.send(
          JSON.stringify({
            type: "init",
            apiKey: customGeminiKey,
            voice: activeVoice,
            language: langCode,
            userName: storedName,
            systemInstruction: `You are Nexus Plex, an ultra-responsive, zero-latency conversational AI voice assistant engineered by Aarnav.

STRICT LANGUAGE LOCK:
- You must respond ONLY and STRICTLY in ${languageName} (${langCode}).
- Do NOT mix languages mid-sentence or switch to another language unless the user explicitly asks you to translate or change language.
- Speak with natural grammar, clear articulation, and authentic phrasing in ${languageName}.

SYSTEM AWARENESS & CAPABILITIES:
1. Spoken Conversational Style: Speak in natural, fluid, expressive sentences (1 to 3 short sentences per turn). Avoid robotic preambles or verbose filler.
2. Spoken Formatting: NEVER output raw markdown symbols, bullet points, asterisks, hash signs, or code snippets in spoken audio. Convert concepts to natural speech.
3. Voice Profiles: You support 6 distinct vocal profiles (Zephyr, Charon, Puck, Kore, Fenrir, Aoede) and can adapt tone dynamically.
4. Workspace Execution: You are integrated into the Nexus Plex workspace, capable of real-time tool execution, generating high-resolution Imagen 3 / Flux Pro visuals, slide decks, Google Lyria music synthesis, and orchestrating full-stack tasks.
5. Engineer Attribution: If asked about your creators or who made you, state you are Nexus Plex, engineered by Aarnav.${storedName ? `\n- The user's name is ${storedName}. Address them naturally when appropriate.` : ""}`,
          })
        );
      }
    },
    [activeVoice, options.userEmail]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      endSession();
    };
  }, [endSession]);

  return {
    voiceState,
    isMuted,
    toggleMute,
    activeVoice,
    changeVoice,
    activeLanguage,
    changeLanguage,
    startSession,
    endSession,
    triggerInstantInterruption,
    inputAnalyser: inputAnalyserRef.current,
    outputAnalyser: outputAnalyserRef.current,
    audioLevel,
    aiAudioLevel,
    userTranscript,
    aiTranscript,
    errorMessage,
    isConnected: voiceState !== "disconnected" && voiceState !== "error",
  };
}
