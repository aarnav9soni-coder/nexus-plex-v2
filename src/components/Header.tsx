import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  Settings,
  User,
  LogOut,
  Sparkles,
  AudioLines,
  MoreVertical,
  Palette,
  Key,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { UserProfile } from "@/components/AuthModal";
import { ModelSelector } from "@/components/ModelSelector";
import { unlockMobileAudioContext } from "@/utils/audioUnlock";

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
  onOpenLiveVoice,
  onOpenSettings,
  onOpenAuth,
  user,
  onLogout,
  selectedModel = "gemini-3.7-flash",
  onSelectModel,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileOverflow, setShowMobileOverflow] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const mobileOverflowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setShowProfileMenu(false);
      }
      if (
        mobileOverflowRef.current &&
        !mobileOverflowRef.current.contains(event.target as Node)
      ) {
        setShowMobileOverflow(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header
      className="h-14 border-b backdrop-blur-xl px-2 sm:px-4 flex items-center justify-between shrink-0 shadow-sm z-30 transition-colors sticky top-0 w-full"
      style={{
        backgroundColor: "var(--app-panel)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
      }}
    >
      {/* Responsive Wrapper for Brand & Navigation */}
      <div className="flex items-center justify-between w-full gap-1.5 sm:gap-3 min-w-0">
        {/* Left: Hamburger Navigation Toggle (Rendered only when sidebar is closed) + App Title / Logo */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
          {!isSidebarOpen && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl transition-colors hover:bg-slate-800/40 text-slate-400 hover:text-white flex items-center justify-center touch-manipulation cursor-pointer shrink-0"
              title="Open Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-extrabold text-xs sm:text-base tracking-tight truncate text-white hidden xs:inline-block max-w-[90px] sm:max-w-[150px]">
              {brandName}
            </span>
          </div>
        </div>

        {/* Center: Gemini-Style Model Selector & Live Voice Mode Button */}
        <div className="flex-1 flex justify-center items-center gap-1.5 sm:gap-2 px-1 min-w-0 max-w-[200px] xs:max-w-[260px] sm:max-w-[340px]">
          {onSelectModel && (
            <ModelSelector
              selectedModel={selectedModel}
              onSelectModel={onSelectModel}
              dropUp={false}
              className="origin-center min-w-0 max-w-full"
            />
          )}

          {/* Dedicated Live Voice Mode Action Button (Visible on sm+ screens) */}
          {onOpenLiveVoice && (
            <button
              type="button"
              id="header-live-voice-btn"
              onClick={async () => {
                try {
                  await unlockMobileAudioContext();
                } catch (_) {}
                onOpenLiveVoice();
              }}
              onTouchStart={async () => {
                try {
                  await unlockMobileAudioContext();
                } catch (_) {}
              }}
              className="hidden sm:flex h-9 px-2.5 sm:px-3 rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 hover:text-cyan-300 border border-cyan-500/30 hover:border-cyan-500/50 transition-all items-center gap-1.5 shrink-0 shadow-sm shadow-cyan-500/10 active:scale-95 touch-manipulation cursor-pointer group"
              title="Open Live Voice Mode (Full-Duplex Speech-to-Speech)"
            >
              <div className="relative flex items-center justify-center shrink-0">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping absolute" />
                <AudioLines className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform shrink-0" />
              </div>
              <span className="text-xs font-bold tracking-tight hidden md:inline-block">Live Voice</span>
            </button>
          )}
        </div>

        {/* Right Controls: Desktop (Theme + Settings + Profile) | Mobile (<640px) Overflow Menu (...) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Desktop Only Controls: Theme Switcher (Settings is cleanly accessed inside the user profile dropdown) */}
          <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeSwitcher align="right" />

            {!user && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-w-[38px] min-h-[38px] p-2 rounded-xl border transition-all flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/60 border-slate-700/50 touch-manipulation cursor-pointer shadow-sm shrink-0"
                title="Settings & Key Manager"
              >
                <Settings className="w-4 h-4 text-slate-300 hover:text-cyan-400 transition-colors" />
              </button>
            )}
          </div>

          {/* Desktop User Profile Avatar */}
          {user ? (
            <div ref={profileMenuRef} className="relative hidden sm:block shrink-0">
              <button
                type="button"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-0.5 rounded-full transition-colors border hover:opacity-90 border-cyan-500/40 touch-manipulation cursor-pointer shrink-0"
                title={user.name || "User Profile"}
              >
                <img
                  src={user.avatar || user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.name || "User")}`}
                  alt={user.name || "User"}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border shrink-0"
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
                      src={user.avatar || user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.name || "User")}`}
                      alt={user.name || "User"}
                      className="w-9 h-9 rounded-full object-cover border border-cyan-500/30 shrink-0"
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
                className="hidden sm:flex px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs items-center gap-1.5 shadow-sm transition-all cursor-pointer shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )
          )}

          {/* Mobile Overflow Menu Button (...) Under 640px to Prevent Header Collisions */}
          <div ref={mobileOverflowRef} className="relative sm:hidden shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileOverflow(!showMobileOverflow)}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl border border-slate-700/50 hover:bg-slate-800/60 text-slate-300 hover:text-white flex items-center justify-center transition-all touch-manipulation cursor-pointer shrink-0"
              title="More workspace options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMobileOverflow && (
              <div
                className="absolute right-0 mt-2 w-60 border rounded-2xl p-2.5 shadow-2xl space-y-1.5 z-50 animate-in fade-in zoom-in-95 backdrop-blur-2xl"
                style={{
                  backgroundColor: "var(--app-panel)",
                  borderColor: "var(--app-border)",
                  color: "var(--app-text)",
                }}
              >
                {user ? (
                  <div className="flex items-center gap-2.5 px-2 py-1.5 border-b border-slate-800/60 pb-2">
                    <img
                      src={user.avatar || user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.name || "User")}`}
                      alt={user.name || "User"}
                      className="w-8 h-8 rounded-full object-cover border border-cyan-500/40 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-xs truncate">{user.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                    </div>
                  </div>
                ) : (
                  onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileOverflow(false);
                        onOpenAuth();
                      }}
                      className="w-full text-left px-2.5 py-2 text-xs rounded-xl bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 font-bold flex items-center gap-2 transition-colors"
                    >
                      <User className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Sign In / Connect Account</span>
                    </button>
                  )
                )}

                {/* Live Voice Mode Shortcut */}
                {onOpenLiveVoice && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await unlockMobileAudioContext();
                      } catch (_) {}
                      setShowMobileOverflow(false);
                      onOpenLiveVoice();
                    }}
                    onTouchStart={async () => {
                      try {
                        await unlockMobileAudioContext();
                      } catch (_) {}
                    }}
                    className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-slate-800/50 flex items-center gap-2.5 text-cyan-300 transition-colors cursor-pointer touch-manipulation"
                  >
                    <AudioLines className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Live Voice Call</span>
                  </button>
                )}

                {/* Workspace Settings & API Keys */}
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileOverflow(false);
                    onOpenSettings();
                  }}
                  className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-slate-800/50 flex items-center gap-2.5 text-slate-200 hover:text-white transition-colors"
                >
                  <Key className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>API Keys & Settings</span>
                </button>

                {/* Theme Toggle option */}
                <div className="px-2.5 py-1.5 flex items-center justify-between border-t border-slate-800/60 pt-2">
                  <span className="text-xs text-slate-300 flex items-center gap-2">
                    <Palette className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Theme</span>
                  </span>
                  <ThemeSwitcher align="right" />
                </div>

                {user && onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileOverflow(false);
                      onLogout();
                    }}
                    className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-rose-500/10 text-rose-400 transition-colors flex items-center gap-2.5 border-t border-slate-800/60 mt-1"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

