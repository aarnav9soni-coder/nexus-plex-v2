import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  Settings,
  User,
  LogOut,
  Sparkles,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { UserProfile } from "@/components/AuthModal";
import { ModelSelector } from "@/components/ModelSelector";

export interface HeaderProps {
  brandName?: string;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenCapabilities: () => void;
  onOpenWorkspaceTools?: () => void;
  onOpenLiveVoice: () => void;
  onOpenSettings: () => void;
  onOpenAbout?: () => void;
  onOpenAuth?: () => void;
  onCreateNewSession?: () => void;
  user: UserProfile | null;
  onLogout?: () => void;
  selectedModel?: string;
  onSelectModel?: (modelId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  brandName = "Nexus Plex",
  isSidebarOpen,
  onToggleSidebar,
  onOpenSettings,
  onOpenAuth,
  user,
  onLogout,
  selectedModel = "gemini-3.7-flash",
  onSelectModel,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header
      className="h-14 border-b backdrop-blur-xl px-3 sm:px-5 flex items-center justify-between shrink-0 shadow-sm z-30 transition-colors sticky top-0 w-full"
      style={{
        backgroundColor: "var(--app-panel)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
      }}
    >
      {/* Left: Hamburger Navigation Toggle + App Title / Logo */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="min-w-[40px] min-h-[40px] p-2 rounded-xl transition-colors hover:bg-slate-800/40 text-slate-400 hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
          title="Toggle Sidebar Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-extrabold text-sm sm:text-base tracking-tight truncate text-white">
            {brandName}
          </span>
        </div>
      </div>

      {/* Center: Gemini-Style Model Selector (Always centered & responsive) */}
      <div className="flex-1 flex justify-center items-center px-2 min-w-0 max-w-[220px] sm:max-w-[280px]">
        {onSelectModel && (
          <ModelSelector
            selectedModel={selectedModel}
            onSelectModel={onSelectModel}
            dropUp={false}
            className="origin-center"
          />
        )}
      </div>

      {/* Right Controls: Decluttered with single Settings icon & User Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <ThemeSwitcher align="right" />

        <button
          type="button"
          onClick={onOpenSettings}
          className="min-w-[40px] min-h-[40px] p-2 rounded-xl border transition-all flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/60 border-slate-700/50 touch-manipulation cursor-pointer shadow-sm"
          title="Settings & Key Manager"
        >
          <Settings className="w-4 h-4 text-slate-300 hover:text-cyan-400 transition-colors" />
        </button>

        {/* User Profile Menu / Avatar */}
        {user ? (
          <div ref={profileMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center p-0.5 rounded-full transition-colors border hover:opacity-90 border-cyan-500/40 touch-manipulation cursor-pointer"
              title={user.name || "User Profile"}
            >
              <img
                src={user.avatar}
                alt={user.name}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border"
                style={{ borderColor: "var(--app-accent-border)" }}
              />
            </button>

            {showProfileMenu && (
              <div
                className="absolute right-0 mt-2 w-56 border rounded-2xl p-3 shadow-2xl space-y-2 z-50 animate-in fade-in zoom-in-95 backdrop-blur-2xl"
                style={{
                  backgroundColor: "var(--app-panel)",
                  borderColor: "var(--app-border)",
                  color: "var(--app-text)",
                }}
              >
                <div
                  className="flex items-center gap-2.5 px-2 py-1.5 border-b pb-2"
                  style={{ borderColor: "var(--app-border)" }}
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-9 h-9 rounded-full object-cover border border-cyan-500/30"
                  />
                  <div className="min-w-0">
                    <p
                      className="font-bold text-xs truncate"
                      style={{ color: "var(--app-text)" }}
                    >
                      {user.name}
                    </p>
                    <p
                      className="text-[10px] truncate"
                      style={{ color: "var(--app-text-muted)" }}
                    >
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="pt-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenSettings();
                    }}
                    className="w-full text-left px-2.5 py-1.5 text-xs rounded-xl hover:bg-slate-800/40 transition-colors flex items-center gap-2 text-slate-300 hover:text-white"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    <span>Workspace Settings</span>
                  </button>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onLogout();
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-xs rounded-xl hover:bg-rose-500/10 text-rose-400 transition-colors flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )
        )}
      </div>
    </header>
  );
};

