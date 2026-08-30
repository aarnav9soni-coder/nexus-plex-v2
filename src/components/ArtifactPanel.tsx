import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Code2,
  Layout,
  Video,
  Music,
  Image as ImageIcon,
  FileText,
  Copy,
  Check,
  Download,
  Sparkles,
  Maximize2,
  ExternalLink,
  ChevronRight,
  Layers,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlideDeckViewer } from "@/components/SlideDeckViewer";
import { CodeBlock } from "@/components/CodeBlock";
import { VideoPlayerCard, AudioPlayerCard, ImageArtCard } from "@/components/MediaGenerators";
import { ChatMessageData } from "@/utils/GeminiClient";
import { showSuccess } from "@/utils/toast";

export type ArtifactType = "deck" | "code" | "video" | "audio" | "image" | "document";

export interface ArtifactItem {
  id: string;
  type: ArtifactType;
  title: string;
  subtitle?: string;
  messageId?: string;
  timestamp?: string;
  data: any;
}

export function extractArtifactsFromMessages(messages: ChatMessageData[]): ArtifactItem[] {
  const artifacts: ArtifactItem[] = [];

  messages.forEach((msg, mIdx) => {
    if (!msg) return;

    // 1. Slide Decks
    if (msg.generatedSlideDeck && Array.isArray(msg.generatedSlideDeck.slides) && msg.generatedSlideDeck.slides.length > 0) {
      artifacts.push({
        id: `deck-${msg.id || mIdx}`,
        type: "deck",
        title: msg.generatedSlideDeck.title || msg.generatedSlideDeck.topic || "Interactive Slide Deck",
        subtitle: `${msg.generatedSlideDeck.slides.length} Slides • ${msg.generatedSlideDeck.theme || "Modern"}`,
        messageId: msg.id,
        timestamp: msg.timestamp,
        data: msg.generatedSlideDeck,
      });
    }

    // 2. Videos
    if (msg.generatedVideo && (msg.generatedVideo.videoUrl || msg.generatedVideo.url)) {
      artifacts.push({
        id: `video-${msg.id || mIdx}`,
        type: "video",
        title: msg.generatedVideo.topic || "AI Generated Video",
        subtitle: msg.generatedVideo.model || "Dynamic Video Engine",
        messageId: msg.id,
        timestamp: msg.timestamp,
        data: msg.generatedVideo,
      });
    }

    // 3. Audio / Music
    if (msg.generatedAudio && (msg.generatedAudio.audioUrl || msg.generatedAudio.url)) {
      artifacts.push({
        id: `audio-${msg.id || mIdx}`,
        type: "audio",
        title: msg.generatedAudio.title || "Synthesized Ambient Audio",
        subtitle: msg.generatedAudio.genre || "Audio Track",
        messageId: msg.id,
        timestamp: msg.timestamp,
        data: msg.generatedAudio,
      });
    }

    // 4. Images / Vision
    if (msg.generatedImage && (msg.generatedImage.imageUrl || msg.generatedImage.url)) {
      artifacts.push({
        id: `image-${msg.id || mIdx}`,
        type: "image",
        title: "AI Vision Artwork",
        subtitle: msg.generatedImage.prompt ? msg.generatedImage.prompt.slice(0, 45) + "..." : "Image Artifact",
        messageId: msg.id,
        timestamp: msg.timestamp,
        data: msg.generatedImage,
      });
    }

    // 5. Code Blocks inside markdown text
    if (msg.text && typeof msg.text === "string") {
      const codeBlockRegex = /```([a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g;
      let match;
      let codeIdx = 0;
      while ((match = codeBlockRegex.exec(msg.text)) !== null) {
        const lang = match[1] || "typescript";
        const code = match[2].trim();
        if (code.length > 30) {
          codeIdx++;
          artifacts.push({
            id: `code-${msg.id || mIdx}-${codeIdx}`,
            type: "code",
            title: `${lang.toUpperCase()} Source Code`,
            subtitle: `${code.split("\n").length} lines • Code Artifact`,
            messageId: msg.id,
            timestamp: msg.timestamp,
            data: {
              language: lang,
              code,
              filename: `artifact_${codeIdx}.${lang === "typescript" ? "ts" : lang === "javascript" ? "js" : lang === "python" ? "py" : lang === "html" ? "html" : "txt"}`,
            },
          });
        }
      }
    }
  });

  return artifacts;
}

interface ArtifactPanelProps {
  messages: ChatMessageData[];
  isOpen: boolean;
  onClose: () => void;
  activeArtifactId?: string | null;
  onSelectArtifact?: (id: string) => void;
  onSendPreset?: (prompt: string) => void;
}

export const ArtifactPanel: React.FC<ArtifactPanelProps> = ({
  messages,
  isOpen,
  onClose,
  activeArtifactId,
  onSelectArtifact,
  onSendPreset,
}) => {
  const artifacts = useMemo(() => extractArtifactsFromMessages(messages), [messages]);

  const [selectedId, setSelectedId] = useState<string | null>(activeArtifactId || null);
  const [copied, setCopied] = useState(false);

  // Sync active artifact if changed
  React.useEffect(() => {
    if (activeArtifactId) {
      setSelectedId(activeArtifactId);
    } else if (artifacts.length > 0) {
      setSelectedId((prev) => prev || artifacts[artifacts.length - 1].id);
    }
  }, [activeArtifactId, artifacts]);

  const currentArtifact = useMemo(() => {
    if (!selectedId && artifacts.length > 0) return artifacts[artifacts.length - 1];
    return artifacts.find((a) => a.id === selectedId) || artifacts[artifacts.length - 1] || null;
  }, [selectedId, artifacts]);

  if (!isOpen) return null;

  const handleCopyArtifact = () => {
    if (!currentArtifact) return;
    let content = "";
    if (currentArtifact.type === "code") {
      content = currentArtifact.data.code;
    } else if (currentArtifact.type === "deck") {
      content = JSON.stringify(currentArtifact.data, null, 2);
    } else {
      content = JSON.stringify(currentArtifact.data, null, 2);
    }
    navigator.clipboard.writeText(content);
    setCopied(true);
    showSuccess("Artifact copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const getArtifactIcon = (type: ArtifactType) => {
    switch (type) {
      case "deck":
        return <Layout className="w-4 h-4 text-indigo-400" />;
      case "code":
        return <Code2 className="w-4 h-4 text-emerald-400" />;
      case "video":
        return <Video className="w-4 h-4 text-cyan-400" />;
      case "audio":
        return <Music className="w-4 h-4 text-rose-400" />;
      case "image":
        return <ImageIcon className="w-4 h-4 text-purple-400" />;
      default:
        return <FileText className="w-4 h-4 text-amber-400" />;
    }
  };

  return (
    <div
      className="flex flex-col h-full border-l shadow-2xl transition-all z-30 overflow-hidden"
      style={{
        backgroundColor: "var(--app-panel)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
      }}
    >
      {/* Top Header Bar */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b shrink-0"
        style={{ borderColor: "var(--app-border)" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold truncate flex items-center gap-1.5">
              <span>Artifact Canvas</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                {artifacts.length} {artifacts.length === 1 ? "Artifact" : "Artifacts"}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {currentArtifact ? currentArtifact.title : "Live workspace previews"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {currentArtifact && (
            <button
              type="button"
              onClick={handleCopyArtifact}
              className="p-1.5 rounded-lg border text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
              style={{ borderColor: "var(--app-border)" }}
              title="Copy Artifact content"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            style={{ borderColor: "var(--app-border)" }}
            title="Close Artifact Canvas"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Artifacts Tabs / Selector Pill Strip (if multiple artifacts) */}
      {artifacts.length > 1 && (
        <div
          className="flex items-center gap-1.5 px-3 py-2 border-b overflow-x-auto scrollbar-none shrink-0"
          style={{ borderColor: "var(--app-border)", backgroundColor: "var(--app-bg)" }}
        >
          {artifacts.map((art) => {
            const isSelected = art.id === currentArtifact?.id;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => {
                  setSelectedId(art.id);
                  onSelectArtifact?.(art.id);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border shrink-0 ${
                  isSelected
                    ? "bg-indigo-600/20 text-indigo-300 border-indigo-500/50 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 border-transparent hover:bg-slate-800/60"
                }`}
              >
                {getArtifactIcon(art.type)}
                <span className="truncate max-w-[140px]">{art.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Artifact Canvas Content */}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin space-y-4">
        {currentArtifact ? (
          <div className="space-y-4">
            {/* Artifact Type Renderer */}
            {currentArtifact.type === "deck" && (
              <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <SlideDeckViewer
                  title={currentArtifact.data.title || currentArtifact.data.topic || "Interactive Pitch Deck"}
                  description={currentArtifact.data.description}
                  theme={currentArtifact.data.theme || "McKinsey Corporate"}
                  slides={currentArtifact.data.slides || []}
                />
              </div>
            )}

            {currentArtifact.type === "code" && (
              <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <CodeBlock
                  language={currentArtifact.data.language || "typescript"}
                  code={currentArtifact.data.code || ""}
                  filename={currentArtifact.data.filename}
                />
              </div>
            )}

            {currentArtifact.type === "video" && (
              <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <VideoPlayerCard
                  prompt={currentArtifact.data.prompt || currentArtifact.data.topic || "AI Video"}
                  videoUrl={currentArtifact.data.videoUrl || currentArtifact.data.url}
                  model={currentArtifact.data.model}
                />
              </div>
            )}

            {currentArtifact.type === "audio" && (
              <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <AudioPlayerCard
                  title={currentArtifact.data.title || "Synthesized Audio"}
                  audioUrl={currentArtifact.data.audioUrl || currentArtifact.data.url}
                  genre={currentArtifact.data.genre}
                />
              </div>
            )}

            {currentArtifact.type === "image" && (
              <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <ImageArtCard
                  imageUrl={currentArtifact.data.imageUrl || currentArtifact.data.url}
                  prompt={currentArtifact.data.prompt || "AI Artwork"}
                  aspectRatio={currentArtifact.data.aspectRatio || "16:9"}
                />
              </div>
            )}
          </div>
        ) : (
          /* Empty State when no artifacts in session yet */
          <div className="flex flex-col items-center justify-center text-center h-full min-h-[300px] p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-slate-200">No Artifacts in this chat yet</h4>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                Generate presentation slides, live code, AI videos, synth audio, or artwork to render them side-by-side here.
              </p>
            </div>

            {onSendPreset && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-sm pt-2">
                <button
                  type="button"
                  onClick={() => onSendPreset("/ppt Create a 5-slide pitch deck on AI Cloud Platform Architecture")}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-indigo-500/50 text-left transition-all group"
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs text-indigo-400 group-hover:text-indigo-300">
                    <Layout className="w-3.5 h-3.5" />
                    <span>Create Slide Deck</span>
                  </div>
                  <p className="text-[10px] text-slate-400">/ppt presentation</p>
                </button>

                <button
                  type="button"
                  onClick={() => onSendPreset("/code Write a complete TypeScript React interactive chart component")}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/50 text-left transition-all group"
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-400 group-hover:text-emerald-300">
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Write React Code</span>
                  </div>
                  <p className="text-[10px] text-slate-400">/code generator</p>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
