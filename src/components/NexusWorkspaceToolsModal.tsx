import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Sparkles,
  FileText,
  Search,
  Code,
  Image,
  Video,
  Music,
  Presentation,
  Check,
  Send,
  Zap,
  Bot,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface NexusWorkspaceToolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertToChat: (prompt: string) => void;
}

interface WorkspaceTool {
  id: string;
  name: string;
  category: "Creation" | "Analysis" | "Coding" | "Media";
  icon: React.ElementType;
  description: string;
  promptTemplate: string;
  color: string;
}

const WORKSPACE_TOOLS: WorkspaceTool[] = [
  {
    id: "doc-summary",
    name: "Document & PDF Analysis",
    category: "Analysis",
    icon: FileText,
    description: "Extract insights, key takeaways, and structured outlines from documents.",
    promptTemplate: "Please analyze the following document and provide an executive summary, key bullet points, and action items:\n\n[Paste text or document details here]",
    color: "#3B82F6",
  },
  {
    id: "web-research",
    name: "Deep Web Research",
    category: "Analysis",
    icon: Search,
    description: "Synthesize comprehensive real-time findings with source breakdown.",
    promptTemplate: "Conduct a thorough research overview on the topic: [Topic]. Include latest developments, pros/cons, and key citations.",
    color: "#06B6D4",
  },
  {
    id: "code-architect",
    name: "Full-Stack Code Builder",
    category: "Coding",
    icon: Code,
    description: "Generate production-ready TypeScript, Python, or React components.",
    promptTemplate: "Write a clean, production-ready TypeScript implementation for [describe feature]. Include proper types, error handling, and unit test examples.",
    color: "#8B5CF6",
  },
  {
    id: "presentation-deck",
    name: "Slide Deck Outline",
    category: "Creation",
    icon: Presentation,
    description: "Generate structured slide decks with titles, bullets, and speaker notes.",
    promptTemplate: "/ppt Create a 6-slide presentation pitch deck for [Topic/Product Name] covering Problem, Solution, Market, Tech Architecture, Roadmap, and Call to Action.",
    color: "#EC4899",
  },
  {
    id: "image-studio",
    name: "High-Res Image Synth",
    category: "Media",
    icon: Image,
    description: "Create photorealistic visuals, UI mockups, and illustrative artwork.",
    promptTemplate: "/art Create a photorealistic 8K render of [Subject description], cinematic lighting, ultra-detailed, octane render style",
    color: "#10B981",
  },
  {
    id: "video-creator",
    name: "Cinematic Video Prompt",
    category: "Media",
    icon: Video,
    description: "Produce dynamic animated clips and camera movement loops.",
    promptTemplate: "/video Cinematic drone shot flying smoothly over [Scene description], golden hour lighting, 4K 60fps slow motion",
    color: "#F43F5E",
  },
  {
    id: "audio-synth",
    name: "Music & Beat Synthesizer",
    category: "Media",
    icon: Music,
    description: "Generate custom synthesizer melodies, ambient loops, and beats.",
    promptTemplate: "/music Generate an energetic cyberpunk synthwave soundtrack bpm:128 genre:Synthwave key:Am",
    color: "#F59E0B",
  },
  {
    id: "smart-task-planner",
    name: "Sprint & Task Planner",
    category: "Creation",
    icon: Zap,
    description: "Break complex technical goals into ordered execution tickets.",
    promptTemplate: "Break down the project '[Project Name]' into an agile sprint backlog with prioritized milestones, acceptance criteria, and time estimates.",
    color: "#6366F1",
  },
];

export const NexusWorkspaceToolsModal: React.FC<NexusWorkspaceToolsModalProps> = ({
  isOpen,
  onClose,
  onInsertToChat,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const categories = ["All", "Creation", "Analysis", "Coding", "Media"];

  const filteredTools = WORKSPACE_TOOLS.filter((tool) => {
    const matchesCat = selectedCategory === "All" || tool.category === selectedCategory;
    const matchesSearch =
      tool.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative w-full max-w-3xl max-h-[85vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden z-10"
            style={{
              backgroundColor: "var(--app-panel, #0D111A)",
              borderColor: "var(--app-border, #1E2638)",
              color: "var(--app-text, #E2E8F0)",
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0A0D14]/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                    <span>Nexus Workspace Tools</span>
                    <Badge className="bg-indigo-500/15 text-indigo-400 border-indigo-500/30 text-[10px] font-mono">
                      Integrated
                    </Badge>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Productivity accelerators & creative generators ready for your workflow
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="p-4 border-b border-slate-800/70 bg-[#080B11]/50 flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                      selectedCategory === cat
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter workspace tools..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {/* Tool Cards Grid */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-3 custom-scrollbar max-h-[55vh]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <motion.div
                      key={tool.id}
                      whileHover={{ scale: 1.01 }}
                      className="p-4 rounded-2xl border border-slate-800/80 bg-slate-950/60 hover:bg-slate-900/60 transition-all flex flex-col justify-between gap-3 group"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-8 h-8 rounded-xl flex items-center justify-center shadow-md shrink-0"
                              style={{ backgroundColor: `${tool.color}20`, color: tool.color }}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <h3 className="font-bold text-sm text-slate-100">{tool.name}</h3>
                              <span className="text-[10px] text-slate-400">{tool.category}</span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-400 line-clamp-2">
                          {tool.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 font-mono truncate max-w-[160px]">
                          {tool.promptTemplate.slice(0, 30)}...
                        </span>
                        <Button
                          size="sm"
                          onClick={() => onInsertToChat(tool.promptTemplate)}
                          className="h-7 px-3 rounded-xl text-xs font-bold shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1"
                        >
                          <span>Insert</span>
                          <Send className="w-3 h-3" />
                        </Button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {filteredTools.length === 0 && (
                <div className="text-center py-10 text-slate-500 text-xs">
                  No workspace tools found matching "{searchTerm}".
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-3.5 border-t border-slate-800 bg-[#0A0D14] flex items-center justify-between text-xs text-slate-400 px-6">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-indigo-400" />
                <span>Select any tool to automatically fill and format your prompt.</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
