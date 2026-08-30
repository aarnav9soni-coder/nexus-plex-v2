import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Play,
  Pause,
  Download,
  Copy,
  Check,
  Video,
  Music,
  Image as ImageIcon,
  Sparkles,
  Volume2,
  VolumeX,
  Maximize2,
  RefreshCw,
  Disc,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { showSuccess } from "@/utils/toast";
import { MediaCard } from "./MediaCard";

/* -------------------------------------------------------------------------- */
/*                                VIDEO PLAYER CARD                            */
/* -------------------------------------------------------------------------- */

export interface VideoMediaProps {
  prompt: string;
  videoUrl?: string;
  url?: string;
  animatedUrl?: string;
  seed?: number;
  aspectRatio?: string;
  durationSeconds?: number;
  motion?: string;
  fps?: number;
  model?: string;
  status?: "completed" | "processing" | "failed";
  progress?: number;
  stage?: string;
}

export const VideoPlayerCard: React.FC<VideoMediaProps> = (props) => {
  return (
    <MediaCard
      prompt={props.prompt}
      videoUrl={props.videoUrl || props.url}
      animatedUrl={props.animatedUrl}
      seed={props.seed}
      aspectRatio={props.aspectRatio || "16:9"}
      durationSeconds={props.durationSeconds || 15}
      motion={props.motion || "high"}
      fps={props.fps || 60}
      model={props.model || "Nexus Sora 2.0 / Kling HD Motion Engine"}
      status={props.status || "completed"}
      progress={props.progress || 100}
      stage={props.stage}
    />
  );
};

export const DeprecatedVideoPlayerCard: React.FC<VideoMediaProps> = (props) => {
  return <VideoPlayerCard {...props} />;
};

/* -------------------------------------------------------------------------- */
/*                                AUDIO PLAYER CARD                            */
/* -------------------------------------------------------------------------- */

export { AudioPlayerCard } from "@/components/AudioPlayerCard";
export type { AudioMediaProps } from "@/components/AudioPlayerCard";

/* -------------------------------------------------------------------------- */
/*                                IMAGE ART CARD                               */
/* -------------------------------------------------------------------------- */

import { ImageGeneratorCard } from "@/components/ImageGeneratorCard";

export { ImageGeneratorCard };

export interface ImageMediaProps {
  prompt: string;
  imageUrl: string;
  model?: string;
  userEmail?: string;
}

export const ImageArtCard: React.FC<ImageMediaProps> = (props) => {
  return <ImageGeneratorCard {...props} />;
};
