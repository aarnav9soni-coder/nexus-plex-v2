/**
 * Nexus Plex Voice Engine & Audio Processing Infrastructure
 * Lead Architect & Developer: Aarnav
 * High-Fidelity Speech Recognition, Audio Buffer Recording, and Noise/Silence Activity Detection.
 */

import { getStoredCustomKey } from "./apiKeyStore";

export interface AudioFrequencyData {
  audioLevel: number;
  frequencyBands: number[];
}

export interface TranscriptionResult {
  text: string;
  transcript: string;
  language?: string;
  model?: string;
  confidence?: number;
}

export interface VoiceEngineOptions {
  silenceThresholdMs?: number;
  language?: string;
  userEmail?: string;
  onAudioLevel?: (data: AudioFrequencyData) => void;
  onSilenceDetected?: () => void;
}

/**
 * Formats and normalizes speech transcript text:
 * - Trims dead air / excessive whitespace
 * - Fixes detached punctuation (e.g. "hello ," -> "hello,")
 * - Capitalizes sentence beginnings and first words
 */
export function formatSpeechTranscript(raw: string): string {
  if (!raw) return "";

  // Trim and collapse multiple spaces/tabs
  let text = raw.trim().replace(/[ \t]+/g, " ");

  if (!text) return "";

  // Fix detached punctuation spacing: "word , next" -> "word, next", "word ?" -> "word?"
  text = text
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/([.,!?;:])([a-zA-Z0-9])/g, "$1 $2");

  // Capitalize the first letter
  text = text.charAt(0).toUpperCase() + text.slice(1);

  // Capitalize letter after period, exclamation mark, or question mark followed by space
  text = text.replace(/([.!?]\s+)([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase());

  return text;
}

/**
 * Converts a Blob to a Base64 string
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      resolve(base64String);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Sends a raw audio blob to the high-fidelity server transcription endpoint
 */
export async function transcribeAudioBlob(
  audioBlob: Blob,
  options: { language?: string; userEmail?: string } = {}
): Promise<TranscriptionResult> {
  try {
    if (!audioBlob || audioBlob.size === 0) {
      return { text: "", transcript: "" };
    }

    const base64Audio = await blobToBase64(audioBlob);
    const customKey = options.userEmail ? getStoredCustomKey("gemini", options.userEmail) : "";

    const response = await fetch("/api/transcribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio: base64Audio,
        mimeType: audioBlob.type || "audio/webm",
        language: options.language || "en",
        customApiKey: customKey,
      }),
    });

    if (!response.ok) {
      throw new Error(`Transcription request failed with status ${response.status}`);
    }

    const data = await response.json();
    const cleanText = formatSpeechTranscript(data.text || data.transcript || "");

    return {
      text: cleanText,
      transcript: cleanText,
      language: data.language || options.language || "en",
      model: data.model || "Nexus Speech Engine",
      confidence: 0.98,
    };
  } catch (error) {
    console.error("[Nexus Voice Engine] Server transcription error:", error);
    throw error;
  }
}

/**
 * In-Memory Audio Buffer Recorder with Acoustic Noise Suppression & Voice Activity Detection (VAD)
 */
export class AudioBufferRecorder {
  private mediaStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private animFrameId: number | null = null;
  private silenceTimer: NodeJS.Timeout | null = null;
  private hasSpoken = false;
  private isRecording = false;
  private options: VoiceEngineOptions;

  constructor(options: VoiceEngineOptions = {}) {
    this.options = {
      silenceThresholdMs: 3000,
      language: "en-US",
      ...options,
    };
  }

  /**
   * Request microphone stream with high-fidelity acoustic processing
   */
  async requestMicStream(): Promise<MediaStream> {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone API not supported in this browser environment.");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 48000,
      },
    });

    this.mediaStream = stream;
    return stream;
  }

  /**
   * Start recording raw audio into private buffer
   */
  async start(stream?: MediaStream): Promise<void> {
    if (this.isRecording) {
      return;
    }

    const activeStream = stream || (await this.requestMicStream());
    this.mediaStream = activeStream;
    this.audioChunks = [];
    this.hasSpoken = false;

    // Detect supported MIME type
    let mimeType = "audio/webm;codecs=opus";
    if (typeof MediaRecorder !== "undefined") {
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        if (MediaRecorder.isTypeSupported("audio/webm")) {
          mimeType = "audio/webm";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
          mimeType = "audio/ogg";
        } else {
          mimeType = "";
        }
      }
    }

    try {
      this.mediaRecorder = mimeType
        ? new MediaRecorder(activeStream, { mimeType })
        : new MediaRecorder(activeStream);
    } catch (recErr) {
      console.warn("Falling back to default MediaRecorder constructor:", recErr);
      this.mediaRecorder = new MediaRecorder(activeStream);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };

    this.mediaRecorder.start(100); // 100ms chunk interval
    this.isRecording = true;

    // Setup Web Audio Analyser for smooth audio visualization and VAD
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
        const source = this.audioContext.createMediaStreamSource(activeStream);
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        this.analyser = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const trackLevels = () => {
          if (!this.analyser || !this.isRecording) return;
          this.analyser.getByteFrequencyData(dataArray);

          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const average = sum / dataArray.length;
          const normalizedLevel = Math.min(1, average / 128);

          // Split into 6 visual bands
          const bands: number[] = [0, 0, 0, 0, 0, 0];
          const step = Math.max(1, Math.floor(dataArray.length / 6));
          for (let b = 0; b < 6; b++) {
            let bandSum = 0;
            for (let k = 0; k < step; k++) {
              bandSum += dataArray[b * step + k] || 0;
            }
            bands[b] = Math.min(1, bandSum / step / 110);
          }

          if (this.options.onAudioLevel) {
            this.options.onAudioLevel({
              audioLevel: normalizedLevel,
              frequencyBands: bands,
            });
          }

          // Voice Activity Detection: user has started speaking
          if (normalizedLevel > 0.08) {
            this.hasSpoken = true;
            if (this.silenceTimer) {
              clearTimeout(this.silenceTimer);
              this.silenceTimer = null;
            }
          } else if (this.hasSpoken && normalizedLevel < 0.04) {
            // Silence detected after speech
            if (!this.silenceTimer) {
              this.silenceTimer = setTimeout(() => {
                if (this.isRecording && this.options.onSilenceDetected) {
                  this.options.onSilenceDetected();
                }
              }, this.options.silenceThresholdMs || 3000);
            }
          }

          this.animFrameId = requestAnimationFrame(trackLevels);
        };

        trackLevels();
      }
    } catch (e) {
      console.warn("AudioContext visualization setup skipped:", e);
    }
  }

  /**
   * Stop recording and return the finalized single audio Blob
   */
  async stop(): Promise<Blob | null> {
    this.isRecording = false;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === "inactive") {
        this.cleanup();
        resolve(this.audioChunks.length > 0 ? new Blob(this.audioChunks) : null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || "audio/webm";
        const finalBlob = new Blob(this.audioChunks, { type: mimeType });
        this.cleanup();
        resolve(finalBlob);
      };

      try {
        this.mediaRecorder.stop();
      } catch (e) {
        this.cleanup();
        resolve(this.audioChunks.length > 0 ? new Blob(this.audioChunks) : null);
      }
    });
  }

  /**
   * Cancel and cleanup recording resources
   */
  cleanup(): void {
    this.isRecording = false;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      this.mediaStream = null;
    }

    if (this.audioContext && this.audioContext.state !== "closed") {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    this.analyser = null;
    this.mediaRecorder = null;
  }
}
