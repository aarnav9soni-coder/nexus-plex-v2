/**
 * Audio Context Unlock & Keep-Alive Manager for Mobile Browsers
 * Bypasses mobile Safari / Chrome autoplay restrictions by resuming AudioContext
 * inside direct user touch/click gesture handlers and keeping streams alive.
 */

let globalAudioContext: AudioContext | null = null;
let keepAliveSource: AudioBufferSourceNode | OscillatorNode | null = null;
let isUnlocked = false;

export function getSharedAudioContext(desiredSampleRate = 24000): AudioContext {
  if (!globalAudioContext || globalAudioContext.state === "closed") {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    globalAudioContext = new AudioContextClass({
      sampleRate: desiredSampleRate,
      latencyHint: "interactive",
    });
  }
  return globalAudioContext;
}

/**
 * Directly called on user touch / click gesture to immediately unlock audio.
 */
export async function unlockAudioContext(): Promise<AudioContext> {
  const ctx = getSharedAudioContext();
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    // Play a tiny fraction of silence to satisfy iOS/WebKit strict gesture tokens
    if (!isUnlocked) {
      const silentBuffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = silentBuffer;
      source.connect(ctx.destination);
      source.start(0);
      isUnlocked = true;
    }
  } catch (err) {
    console.warn("[AudioUnlock] Gesture unlock warning:", err);
  }

  // Ensure persistent background keep-alive
  startAudioKeepAlive(ctx);

  return ctx;
}

/**
 * Maintains an inaudible keep-alive loop so mobile OS doesn't kill audio during backgrounding
 */
export function startAudioKeepAlive(ctx: AudioContext): void {
  try {
    if (keepAliveSource) return;

    // Create a 1-second silent buffer looping continuously at zero volume
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.00001, ctx.currentTime); // Micro gain to keep pipeline active
    source.connect(gain);
    gain.connect(ctx.destination);

    source.start();
    keepAliveSource = source;

    // Auto-resume on tab focus or screen unlock
    if (typeof document !== "undefined") {
      const handleVisibility = () => {
        if (!document.hidden && ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
      };
      document.addEventListener("visibilitychange", handleVisibility);
    }
  } catch (e) {
    console.warn("[AudioUnlock] Could not start keep-alive:", e);
  }
}

export function stopAudioKeepAlive(): void {
  try {
    if (keepAliveSource) {
      keepAliveSource.stop();
      keepAliveSource.disconnect();
      keepAliveSource = null;
    }
  } catch (_) {}
}

export const unlockMobileAudioContext = unlockAudioContext;
export const getUnlockedAudioContext = getSharedAudioContext;
