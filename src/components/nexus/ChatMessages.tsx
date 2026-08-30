import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Copy, Check, Sparkles } from "lucide-react";
import { showSuccess } from "@/utils/toast";
import { renderFormattedContent } from "@/components/nexus/ChatTab";

interface Message {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp?: string;
}

interface ChatMessagesProps {
  messages: Message[];
  onCopyMessage: (id: string) => void;
  onClearChat: () => void;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  onCopyMessage,
  onClearChat,
}) => {
  return (
    <div
      className="flex-1 overflow-y-scroll overscroll-y-contain space-y-4 pr-2 chat-workspace-scroll"
      style={{
        flex: "1 1 0%",
        overflowY: "scroll",
        WebkitOverflowScrolling: "touch",
        overscrollBehaviorY: "contain",
        minHeight: 0,
        touchAction: "pan-y",
        paddingBottom: "calc(5rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {messages.map((msg) => (
        <div key={msg.id} className={`flex gap-3 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
          {msg.sender === "ai" && (
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0 text-indigo-400 mt-1">
              <Bot className="w-4 h-4" />
            </div>
          )}
          <div
            className={`max-w-[85%] sm:max-w-[75%] p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
              msg.sender === "user"
                ? "bg-indigo-600 text-white font-medium rounded-tr-none shadow-md shadow-indigo-600/20"
                : "bg-slate-900/90 border border-slate-800 text-slate-200 rounded-tl-none"
            }`}
          >
            {msg.text ? (
              renderFormattedContent(msg.text)
            ) : (
              <div className="inline-flex items-center gap-1.5 py-1 text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse shrink-0" />
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
            {msg.text && (
              <div className="mt-2 flex items-center justify-between text-[10px] opacity-60 pt-1 border-t border-slate-800/40">
                <span>{msg.timestamp || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(msg.text);
                    showSuccess("Copied message!");
                    onCopyMessage(msg.id);
                  }}
                  className="hover:text-white ml-2 flex items-center gap-1"
                >
                  {onCopyMessage === msg.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
      <div className="h-16"></div>
    </div>
  );
};