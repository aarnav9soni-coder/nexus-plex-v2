import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  Compass,
  Radio,
  Settings,
  Plus,
  User,
  LogOut,
  MoreVertical,
  Zap,
  Key,
  Shield,
  Moon,
  Sun,
  Sparkles,
  Info,
  HelpCircle,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { UserProfile } from "@/components/AuthModal";
import { ModelSelector } from "@/components/ModelSelector";
import {
  getExecutionMode,
  setExecutionMode,
  ExecutionMode,
} from "@/utils/executionStore";
import { showSuccess } from "@/utils/toast";

export interface HeaderProps {
  brandName?: string;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenCapabilities: () => void;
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
  onOpenCapabilities,
  onOpenWorkspaceTools,
  onOpenLiveVoice,
  onOpenSettings,
  onOpenAbout,
  onOpenAuth,
  onCreateNewSession,
  user,
  onLogout,
  selectedModel = "gemini-3.7-flash",
  onSelectModel,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [executionMode, setExecModeState] = useState<ExecutionMode>(getExecutionMode);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleModeChange = (e: any) => {
      if (e.detail?.mode) setExecModeState(e.detail.mode);
    };
    window.addEventListener("nexus-execution-mode-change" as any, handleModeChange);
    return () => {
      window.removeEventListener("nexus-execution-mode-change" as any, handleModeChange);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(event.target as Node)
      ) {
        setShowMoreMenu(false);
      }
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

  const handleToggleMode = (mode: ExecutionMode) => {
    setExecutionMode(mode);
    setExecModeState(mode);
    showSuccess(
      mode === "byok"
        ? "BYOK Mode: Custom user API keys active"
        : "Standard Mode: Platform failover active"
    );
  };

  return (
    <header
      className="h-14 border-b backdrop-blur-xl px-3 sm:px-4 flex items-center justify-between shrink-0 shadow-sm z-30 transition-colors sticky top-0 w-full"
      style={{
        backgroundColor: "var(--app-panel)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
      }}
    >
      {/* Left: Hamburger Navigation Toggle + App Title */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl transition-colors hover:bg-slate-800/40 text-slate-400 hover:text-white flex items-center justify-center touch-manipulation"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <span
          className="font-extrabold text-sm sm:text-base tracking-tight truncate max-w-[110px] sm:max-w-none text-[#06B6D4]"
        >
          {brandName}
        </span>
      </div>

      {/* Center: Gemini-Style Model Selector (Always centered & responsive) */}
      <div className="flex-1 flex justify-center items-center px-1 sm:px-2 min-w-0 max-w-[190px] sm:max-w-[240px] md:max-w-[280px]">
        {onSelectModel && (
          <ModelSelector
            selectedModel={selectedModel}
            onSelectModel={onSelectModel}
            dropUp={false}
            className="origin-center"
          />
        )}
      </div>

      {/* Right Controls: Full Desktop Row vs Tablet/Mobile Collapsed Menu */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Desktop-Only Expanded Action Rail (lg: 1024px+) */}
        <div className="hidden lg:flex items-center gap-2">
          {/* Execution Mode Pill */}
          <div className="flex items-center gap-0.5 bg-slate-900/90 p-1 rounded-full border border-slate-800 text-[11px]">
            <button
              type="button"
              onClick={() => handleToggleMode("standard")}
              className={`px-3 py-1.5 min-h-[32px] rounded-full flex items-center gap-1.5 font-bold transition-all touch-manipulation ${
                executionMode === "standard"
                  ? "bg-[#06B6D4] text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title="Standard Mode: Central environment keys & public failover"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Standard</span>
            </button>
            <button
              type="button"
              onClick={() => handleToggleMode("byok")}
              className={`px-3 py-1.5 min-h-[32px] rounded-full flex items-center gap-1.5 font-bold transition-all touch-manipulation ${
                executionMode === "byok"
                  ? "bg-[#8B5CF6] text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title="BYOK Mode: Bring Your Own Key"
            >
              <Key className="w-3.5 h-3.5" />
              <span>BYOK</span>
            </button>
          </div>

          {onOpenWorkspaceTools && (
            <button
              type="button"
              onClick={onOpenWorkspaceTools}
              className="px-3.5 py-2 min-h-[40px] rounded-full border transition-all flex items-center gap-1.5 text-xs font-bold hover:bg-[#10B981]/10 text-[#10B981] border-[#10B981]/30 shadow-sm touch-manipulation"
              title="Google Workspace Tools (Docs, Slides, Sheets, Calendar, Gmail)"
            >
              <Layers className="w-4 h-4" />
              <span>Workspace</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCapabilities}
            className="px-3.5 py-2 min-h-[40px] rounded-full border transition-all flex items-center gap-1.5 text-xs font-bold hover:bg-[#8B5CF6]/10 text-[#8B5CF6] border-[#8B5CF6]/30 shadow-sm touch-manipulation"
            title="Explore Nexus Multi-Modal Capabilities"
          >
            <Compass className="w-4 h-4" />
            <span>Capabilities</span>
          </button>

          <ThemeSwitcher align="right" />

          {/* Synchronized Nexus Live Voice Header Toggle */}
          <button
            type="button"
            onClick={onOpenLiveVoice}
            className="px-3.5 py-2 min-h-[40px] rounded-full border transition-all flex items-center gap-1.5 text-xs font-bold hover:bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40 shadow-sm ring-1 ring-[#06B6D4]/20 touch-manipulation"
            title="Launch Nexus Live Real-Time Hands-Free Voice Mode"
          >
            <Radio className="w-4 h-4 animate-pulse text-[#06B6D4]" />
            <span className="hidden xl:inline">Nexus Live Voice</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-w-[40px] min-h-[40px] p-2 rounded-full border transition-all flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/50 border-slate-800/60 touch-manipulation"
            title="BYOK & Workspace Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Desktop User Profile Menu */}
          {user ? (
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center p-0.5 rounded-full transition-colors border hover:opacity-90 border-slate-700/60 touch-manipulation"
              >
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-8 h-8 rounded-full object-cover border"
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
                      className="w-9 h-9 rounded-full object-cover border"
                      style={{ borderColor: "var(--app-accent-border)" }}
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

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenSettings();
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-xs rounded-xl hover:bg-slate-800/40 transition-colors flex items-center gap-2"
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
                className="px-3.5 py-1.5 rounded-full bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
              >
                <User className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )
          )}
        </div>

        {/* Tablet & Mobile Clean Toolbar (< 1024px) */}
        <div className="flex lg:hidden items-center gap-1">
          {/* Quick Voice Mode Button */}
          <button
            type="button"
            onClick={onOpenLiveVoice}
            className="min-w-[40px] min-h-[40px] p-2 rounded-xl transition-colors hover:bg-cyan-500/15 text-[#06B6D4] flex items-center justify-center touch-manipulation"
            title="Nexus Live Voice"
          >
            <Radio className="w-4 h-4 animate-pulse text-[#06B6D4]" />
          </button>

          {/* Collapsed Options Drawer (...) */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl transition-colors hover:bg-slate-800/40 text-slate-300 hover:text-white flex items-center justify-center touch-manipulation border border-transparent hover:border-slate-700/60"
              title="More Actions & Settings"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMoreMenu && (
              <div
                className="absolute right-0 mt-2 w-64 rounded-2xl border p-2.5 shadow-2xl space-y-2.5 z-50 animate-in fade-in zoom-in-95 backdrop-blur-2xl"
                style={{
                  backgroundColor: "var(--app-panel)",
                  borderColor: "var(--app-border)",
                  color: "var(--app-text)",
                }}
              >
                {/* Account / User Header */}
                {user ? (
                  <div
                    className="flex items-center gap-2.5 px-2 py-1.5 border-b pb-2.5"
                    style={{ borderColor: "var(--app-border)" }}
                  >
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-8 h-8 rounded-full object-cover border border-cyan-500/30 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs truncate" style={{ color: "var(--app-text)" }}>
                        {user.name}
                      </p>
                      <p className="text-[10px] truncate text-slate-400">
                        {user.email}
                      </p>
                    </div>
                  </div>
                ) : (
                  onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onOpenAuth();
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#8B5CF6] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Sign In with Google</span>
                    </button>
                  )
                )}

                {/* Execution Mode Switcher */}
                <div className="px-1.5 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Execution Mode
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleToggleMode("standard")}
                      className={`py-1 rounded-lg flex items-center justify-center gap-1 font-bold transition-all ${
                        executionMode === "standard"
                          ? "bg-[#06B6D4] text-slate-950 shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Zap className="w-3 h-3" />
                      <span>Standard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleMode("byok")}
                      className={`py-1 rounded-lg flex items-center justify-center gap-1 font-bold transition-all ${
                        executionMode === "byok"
                          ? "bg-[#8B5CF6] text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Key className="w-3 h-3" />
                      <span>BYOK</span>
                    </button>
                  </div>
                </div>

                {/* Collapsed Actions List */}
                <div className="space-y-1 pt-1 border-t" style={{ borderColor: "var(--app-border)" }}>
                  {onOpenWorkspaceTools && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onOpenWorkspaceTools();
                      }}
                      className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-slate-800/40 transition-colors flex items-center gap-2 text-slate-300 hover:text-white"
                    >
                      <Layers className="w-4 h-4 text-emerald-400" />
                      <span>Google Workspace Tools</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenCapabilities();
                    }}
                    className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-slate-800/40 transition-colors flex items-center gap-2 text-slate-300 hover:text-white"
                  >
                    <Compass className="w-4 h-4 text-[#8B5CF6]" />
                    <span>Capabilities Explorer</span>
                  </button>

                  <div className="px-2.5 py-1.5 flex items-center justify-between text-xs text-slate-300">
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>Theme Color</span>
                    </span>
                    <ThemeSwitcher align="right" />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenSettings();
                    }}
                    className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-slate-800/40 transition-colors flex items-center gap-2 text-slate-300 hover:text-white"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>Workspace Settings & Keys</span>
                  </button>

                  {user && onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onLogout();
                      }}
                      className="w-full text-left px-2.5 py-2 text-xs rounded-xl hover:bg-rose-500/10 text-rose-400 transition-colors flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

