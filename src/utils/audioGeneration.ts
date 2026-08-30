export interface AudioGenerationResult {
  url: string;
  audioUrl?: string;
  prompt: string;
  model: string;
  bpm: number;
  genre?: string;
  mood: string;
  key?: string;
  durationSeconds?: number;
  seed?: number;
  lyrics?: string;
}

export function hashPrompt(prompt: string): number {
  let hash = 5381;
  const str = prompt.toLowerCase();
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
  }
  return Math.abs(hash);
}

// Scale interval frequencies in Hz (across multiple octaves)
export const SCALE_FREQUENCIES: Record<string, number[]> = {
  synthwave: [110.00, 130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00], // A Minor
  lofi: [130.81, 146.83, 164.81, 174.61, 196.00, 220.00, 246.94, 261.63, 293.66, 329.63], // C Major 7th
  cyberpunk: [82.41, 87.31, 98.00, 110.00, 123.47, 130.81, 146.83, 164.81, 174.61, 196.00], // E Dark Phrygian
  ambient: [174.61, 196.00, 220.00, 261.63, 293.66, 349.23, 392.00, 440.00, 523.25], // F Pentatonic
  cinematic: [146.83, 164.81, 174.61, 196.00, 220.00, 233.08, 277.18, 293.66, 349.23, 392.00], // D Dorian
  edm: [185.00, 207.65, 220.00, 246.94, 277.18, 293.66, 329.63, 369.99, 440.00], // F# Minor
  rock: [164.81, 185.00, 196.00, 220.00, 246.94, 261.63, 293.66, 329.63, 392.00], // E Minor Rock
  jazz: [174.61, 207.65, 233.08, 246.94, 261.63, 311.13, 349.23, 415.30], // F Blues
  "8bit": [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], // C Major Chiptune
  upbeat: [146.83, 164.81, 185.00, 196.00, 220.00, 246.94, 293.66, 329.63], // D Major
};

export interface AudioSynthParams {
  seed: number;
  bpm: number;
  genre: string;
  mood: string;
  keyName: string;
  notes: number[];
  chords: number[][];
  drumStyle: string;
}

export interface AudioOptions {
  seed?: number;
  genre?: string;
  tempo?: number;
  mood?: string;
  duration?: number;
  vocalStyle?: string;
}

export function deriveSynthParamsFromPrompt(prompt: string, options?: AudioOptions): AudioSynthParams {
  const dynamicSeed = options?.seed || (hashPrompt(prompt) + Date.now()) % 1000000;
  const lower = prompt.toLowerCase();

  // Extract or derive BPM
  let bpm = options?.tempo || 120;
  if (!options?.tempo) {
    const matchBpm = lower.match(/(\d{2,3})\s*(?:bpm|tempo)/i);
    if (matchBpm) {
      bpm = Math.max(60, Math.min(180, parseInt(matchBpm[1], 10)));
    } else {
      if (lower.includes("lofi") || lower.includes("chill") || lower.includes("relax")) bpm = 80 + (dynamicSeed % 8);
      else if (lower.includes("ambient") || lower.includes("sleep")) bpm = 65 + (dynamicSeed % 8);
      else if (lower.includes("synthwave") || lower.includes("80s")) bpm = 124 + (dynamicSeed % 6);
      else if (lower.includes("cyberpunk") || lower.includes("darksynth")) bpm = 134 + (dynamicSeed % 6);
      else if (lower.includes("edm") || lower.includes("dance") || lower.includes("house")) bpm = 128;
      else if (lower.includes("cinematic") || lower.includes("epic")) bpm = 95 + (dynamicSeed % 12);
      else if (lower.includes("rock") || lower.includes("metal")) bpm = 142 + (dynamicSeed % 12);
      else if (lower.includes("jazz") || lower.includes("blues")) bpm = 106 + (dynamicSeed % 10);
      else if (lower.includes("8bit") || lower.includes("chiptune")) bpm = 148 + (dynamicSeed % 10);
      else bpm = 118 + (dynamicSeed % 16);
    }
  }

  // Determine genre & mood
  let genreKey = options?.genre ? options.genre.toLowerCase() : "synthwave";
  let genreName = options?.genre || "80s Retro Synthwave";
  let mood = options?.mood || "Energetic & Driving";
  let keyName = "A Minor";
  let drumStyle = "synthwave";

  if (lower.includes("lofi") || lower.includes("chill") || lower.includes("relax") || lower.includes("study") || genreKey.includes("lofi")) {
    genreKey = "lofi";
    genreName = "Lo-Fi Chill Hop";
    mood = "Warm & Nostalgic";
    keyName = "C Major 7th";
    drumStyle = "lofi";
  } else if (lower.includes("cyberpunk") || lower.includes("dark") || lower.includes("industrial") || genreKey.includes("cyber")) {
    genreKey = "cyberpunk";
    genreName = "Cyberpunk Darksynth";
    mood = "Dark & Gritty";
    keyName = "E Phrygian";
    drumStyle = "cyberpunk";
  } else if (lower.includes("cinematic") || lower.includes("epic") || lower.includes("orchestral") || genreKey.includes("cinematic")) {
    genreKey = "cinematic";
    genreName = "Cinematic Orchestral Score";
    mood = "Dramatic & Majestic";
    keyName = "D Dorian";
    drumStyle = "cinematic";
  } else if (lower.includes("ambient") || lower.includes("space") || lower.includes("meditation") || genreKey.includes("ambient")) {
    genreKey = "ambient";
    genreName = "Ethereal Ambient";
    mood = "Dreamy & Meditative";
    keyName = "F Major Pentatonic";
    drumStyle = "ambient";
  } else if (lower.includes("edm") || lower.includes("dance") || lower.includes("house") || genreKey.includes("edm")) {
    genreKey = "edm";
    genreName = "Electronic Dance (EDM)";
    mood = "Euphoric & High Energy";
    keyName = "F# Minor";
    drumStyle = "edm";
  } else if (lower.includes("rock") || lower.includes("metal") || lower.includes("guitar") || genreKey.includes("rock")) {
    genreKey = "rock";
    genreName = "Heavy Alternative Rock";
    mood = "Aggressive & Driving";
    keyName = "E Minor";
    drumStyle = "rock";
  } else if (lower.includes("jazz") || lower.includes("blues") || genreKey.includes("jazz")) {
    genreKey = "jazz";
    genreName = "Midnight Jazz & Blues";
    mood = "Smooth & Soulful";
    keyName = "F Blues Scale";
    drumStyle = "jazz";
  } else if (lower.includes("8bit") || lower.includes("chiptune") || lower.includes("game") || genreKey.includes("8bit")) {
    genreKey = "8bit";
    genreName = "8-Bit Retro Chiptune";
    mood = "Playful & Nostalgic";
    keyName = "C Major";
    drumStyle = "8bit";
  }

  const scale = SCALE_FREQUENCIES[genreKey] || SCALE_FREQUENCIES.synthwave;

  // PRNG
  let rngState = dynamicSeed;
  const nextRng = () => {
    rngState = (rngState * 1664525 + 1013904223) % 4294967296;
    return rngState / 4294967296;
  };

  const notes: number[] = [];
  for (let i = 0; i < 32; i++) {
    const idx = Math.floor(nextRng() * scale.length);
    notes.push(scale[idx]);
  }

  const chords: number[][] = [];
  for (let c = 0; c < 4; c++) {
    const rootIdx = Math.floor(nextRng() * Math.max(1, scale.length - 4));
    const root = scale[rootIdx] || 220;
    const third = scale[rootIdx + 2] || root * 1.25;
    const fifth = scale[rootIdx + 4] || root * 1.5;
    chords.push([root, third, fifth]);
  }

  return { seed: dynamicSeed, bpm, genre: genreName, mood, keyName, notes, chords, drumStyle };
}

export async function generateAudio(prompt: string, options?: AudioOptions): Promise<AudioGenerationResult> {
  const dynamicSeed = options?.seed || Math.floor(Math.random() * 1000000) + Date.now();
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const audioContext = new AudioCtx();
  
  const params = deriveSynthParamsFromPrompt(prompt, { ...options, seed: dynamicSeed });
  const duration = 12; // seconds
  const sampleRate = audioContext.sampleRate;
  const length = sampleRate * duration;
  const buffer = audioContext.createBuffer(2, length, sampleRate);
  
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    generatePromptAudio(data, sampleRate, params, channel);
  }
  
  const wavBlob = bufferToWav(buffer);
  const rawUrl = URL.createObjectURL(wavBlob);
  const url = `${rawUrl}?t=${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  
  return {
    url,
    prompt,
    model: `WebSynth Suno Engine (${params.mood.toUpperCase()} • ${params.bpm} BPM)`,
    bpm: params.bpm,
    mood: params.mood,
  };
}

function generatePromptAudio(data: Float32Array, sampleRate: number, params: AudioSynthParams, channel: number) {
  const beatInterval = (60 / params.bpm) * sampleRate;
  const noteDurationSeconds = 60 / (params.bpm * 2); // 8th note duration
  
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate;
    const beatPhase = (i % beatInterval) / beatInterval;
    
    // Determine active note from prompt-derived sequence
    const step = Math.floor(t / noteDurationSeconds) % params.notes.length;
    const freq = params.notes[step];
    
    // Determine active chord from prompt-derived progression
    const chordIdx = Math.floor(t / 2) % params.chords.length;
    const chord = params.chords[chordIdx];
    
    let sample = 0;
    
    // Main Lead Oscillator derived from prompt note
    const notePhase = (t % noteDurationSeconds) / noteDurationSeconds;
    const noteEnv = Math.exp(-notePhase * 4); // Fast decay
    sample += Math.sin(2 * Math.PI * freq * t) * 0.25 * noteEnv;
    sample += Math.sin(2 * Math.PI * (freq * 1.005) * t) * 0.15 * noteEnv; // Detune chorus
    
    // Sub-Bass Pad
    const bassFreq = chord[0] / 2;
    sample += Math.sin(2 * Math.PI * bassFreq * t) * 0.2;
    
    // Chord Pad Swell
    const chordPad = (Math.sin(2 * Math.PI * chord[0] * t) + Math.sin(2 * Math.PI * chord[1] * t) + Math.sin(2 * Math.PI * chord[2] * t)) / 3;
    const padEnv = Math.sin(2 * Math.PI * 0.25 * t) * 0.3 + 0.5;
    sample += chordPad * 0.15 * padEnv;
    
    // Beat pulse / Kick drum simulation
    if (beatPhase < 0.02) {
      const kickEnv = 1 - beatPhase / 0.02;
      sample += Math.sin(2 * Math.PI * 55 * t) * 0.4 * kickEnv;
    }
    
    // Stereo Pan
    if (channel === 1) {
      sample *= 0.85 + Math.sin(t * 2) * 0.15;
    } else {
      sample *= 0.85 - Math.sin(t * 2) * 0.15;
    }
    
    // Fade in / out envelopes
    const attack = sampleRate * 0.1;
    const release = sampleRate * 1.5;
    if (i < attack) sample *= i / attack;
    else if (i > data.length - release) sample *= (data.length - i) / release;
    
    data[i] = Math.max(-1, Math.min(1, sample));
  }
}

function bufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const arrayBuffer = new ArrayBuffer(length);
  const view = new DataView(arrayBuffer);
  
  writeString(view, 0, "RIFF");
  view.setUint32(4, length - 8, true);
  writeString(view, 8, "WAVE");
  
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  
  writeString(view, 36, "data");
  view.setUint32(40, length - 44, true);
  
  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let channel = 0; channel < numChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
      view.setInt16(offset, sample * 0x7FFF, true);
      offset += 2;
    }
  }
  
  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}