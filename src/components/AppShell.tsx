import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Box,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Radio,
  Search,
  Sun,
  Users,
} from 'lucide-react';
import { DemoAccount, RoutePath } from '../types/lifelink';
import { SPRING_APPLE } from '../utils/motionConfig';

interface AppShellProps {
  activeRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  currentUser: DemoAccount;
  onOpenLoginModal: () => void;
  onOpenCommandPalette: () => void;
  unreadAlertsCount: number;
  v2iActive: boolean;
  hardwareOnline?: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  children: React.ReactNode;
}

const SURGEON_PORTRAIT_URL = '/src/assets/images/surgeon_avatar_portrait_1794403697461.jpg';

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  currentUser,
  onOpenLoginModal,
  onOpenCommandPalette,
  unreadAlertsCount,
  v2iActive,
  hardwareOnline = false,
  theme,
  onToggleTheme,
  children,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(false);

  const navItems: {
    id: string;
    testId: string;
    label: string;
    mobileLabel: string;
    route: RoutePath;
    active: boolean;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
    liveDot?: boolean;
  }[] = [
    {
      id: 'mission',
      testId: 'nav-/dashboard',
      label: 'Mission Control',
      mobileLabel: 'Mission',
      route: '/dashboard',
      active: activeRoute === '/dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'corridor',
      testId: 'nav-/logistics',
      label: 'Green Corridor',
      mobileLabel: 'Corridor',
      route: '/logistics',
      active: activeRoute === '/logistics',
      icon: Radio,
      liveDot: v2iActive || hardwareOnline,
    },
    {
      id: 'recipients',
      testId: 'nav-/patients',
      label: 'Recipients & Match',
      mobileLabel: 'Match',
      route: '/patients',
      active: ['/patients', '/patients/new', '/matching', '/inventory'].includes(activeRoute),
      icon: Users,
    },
    {
      id: 'system-3d',
      testId: 'nav-/system-3d',
      label: '3D System',
      mobileLabel: '3D Twin',
      route: '/system-3d',
      active: activeRoute === '/system-3d',
      icon: Box,
    },
    {
      id: 'comms',
      testId: 'nav-/messages',
      label: 'Comms & Alerts',
      mobileLabel: 'Comms',
      route: '/messages',
      active: ['/messages', '/alerts'].includes(activeRoute),
      icon: MessageSquare,
      badgeCount: unreadAlertsCount > 0 ? unreadAlertsCount : undefined,
    },
  ];

  const isLive = v2iActive || hardwareOnline;

  return (
    <div className="min-h-screen flex bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100 command-backdrop">
      {/* DESKTOP COLLAPSIBLE LEFT SIDEBAR */}
      <motion.aside
        aria-label="Primary Sidebar Navigation"
        initial={false}
        animate={{ width: collapsed ? 76 : 256 }}
        transition={SPRING_APPLE}
        className="hidden md:flex flex-col shrink-0 sticky top-0 h-screen z-30 bg-white/85 dark:bg-[#0C0C0E]/90 backdrop-blur-xl border-r border-zinc-200/80 dark:border-white/[0.08] select-none"
      >
        {/* Brand Header */}
        <div
          className={`border-b border-zinc-200/80 dark:border-white/[0.08] ${
            collapsed
              ? 'py-3 px-2 flex flex-col items-center gap-2'
              : 'h-16 px-4 flex items-center justify-between gap-2'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left shrink-0"
          >
            <div className="relative w-8 h-8 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0 shadow-xs">
              <Activity className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
              <span
                title={isLive ? 'Live Corridor Telemetry Active' : 'Command Server Online'}
                className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#0C0C0E] ${
                  isLive
                    ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.9)]'
                    : 'bg-emerald-500/85'
                }`}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display text-sm font-bold tracking-tight text-zinc-950 dark:text-white truncate">
                  LifeLink Connect
                </div>
                <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                  ASIP_143 · COMMAND
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            data-testid="sidebar-collapse-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* 5 Clean Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Operations
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={item.testId}
                title={collapsed ? item.label : undefined}
                onClick={() => onNavigate(item.route)}
                className={`relative w-full flex items-center ${
                  collapsed ? 'justify-center px-2' : 'justify-between px-3'
                } py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer group ${
                  item.active
                    ? 'text-zinc-950 dark:text-white font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                {item.active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={SPRING_APPLE}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-[#18181C] border border-zinc-200/90 dark:border-white/[0.1] shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_0_rgba(255,255,255,0.05)_inset]"
                  />
                )}

                <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      item.active
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!collapsed && item.liveDot && (
                  <span className="relative z-10 flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                )}

                {!collapsed && item.badgeCount !== undefined && (
                  <span className="relative z-10 px-1.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-mono text-[10px] font-semibold tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Search + Theme Toggle + Operator Profile */}
        <div className="p-3 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-2">
          <div className={`flex ${collapsed ? 'flex-col items-center gap-2' : 'items-center gap-2'}`}>
            <button
              type="button"
              data-testid="open-command-palette-btn"
              onClick={onOpenCommandPalette}
              title="Command Palette (⌘K)"
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/20 text-xs transition-colors cursor-pointer ${
                collapsed ? 'w-10 justify-center px-0' : 'flex-1'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                {!collapsed && <span className="truncate">Quick Search</span>}
              </span>
              {!collapsed && (
                <kbd className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">⌘K</kbd>
              )}
            </button>

            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-label="Toggle Light or Dark Clinical Theme"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`p-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/20 transition-colors cursor-pointer shrink-0 ${
                collapsed ? 'w-10 flex justify-center' : ''
              }`}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-zinc-600" />
              )}
            </button>
          </div>

          <button
            type="button"
            data-testid="open-login-modal-btn"
            onClick={onOpenLoginModal}
            title={`${currentUser.name} · Switch Operator`}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'
            } rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer text-left`}
          >
            <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 ring-1 ring-zinc-300 dark:ring-white/15 shrink-0">
              <img
                src={SURGEON_PORTRAIT_URL}
                alt="Dr. Dhanush Kumar M"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                  Dr. Dhanush Kumar M
                </div>
                <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                  Chief Surgeon · {currentUser.badgeCode}
                </div>
              </div>
            )}
          </button>
        </div>
      </motion.aside>

      {/* MAIN COLUMN: SLIM MOBILE HEADER + VIEWPORT + CAPACITOR MOBILE BOTTOM TAB BAR */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Slim Top Header */}
        <header className="md:hidden sticky top-0 z-30 safe-pt bg-white/85 dark:bg-[#09090B]/85 backdrop-blur-xl border-b border-zinc-200/80 dark:border-white/[0.08] px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <div className="relative w-7 h-7 rounded-lg bg-zinc-950 dark:bg-white flex items-center justify-center shrink-0">
              <Activity className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
              <span
                className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-[#09090B] ${
                  isLive ? 'bg-emerald-500 animate-pulse' : 'bg-emerald-500/85'
                }`}
              />
            </div>
            <span className="font-display text-sm font-bold tracking-tight text-zinc-950 dark:text-white truncate">
              LifeLink Connect
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="Quick Search"
              className="p-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle Theme"
              className="p-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-600" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenLoginModal}
              aria-label="Operator Profile"
              className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-zinc-300 dark:ring-white/15 cursor-pointer"
            >
              <img
                src={SURGEON_PORTRAIT_URL}
                alt="Dr. Dhanush Kumar M"
                className="w-full h-full object-cover"
              />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
          {children}
        </main>

        {/* MOBILE NATIVE BOTTOM TAB BAR (Capacitor Safe Area Ready) */}
        <nav
          aria-label="Mobile Bottom Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 safe-pb bg-white/90 dark:bg-[#0C0C0E]/92 backdrop-blur-xl border-t border-zinc-200/80 dark:border-white/[0.08]"
        >
          <div className="grid grid-cols-5 h-16 px-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                    item.active
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {item.active && (
                    <motion.span
                      layoutId="mobile-tab-pill"
                      transition={SPRING_APPLE}
                      className="absolute top-1 w-10 h-1 rounded-full bg-emerald-500"
                    />
                  )}
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {item.badgeCount !== undefined && (
                      <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                        {item.badgeCount}
                      </span>
                    )}
                    {item.liveDot && (
                      <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                  </div>
                  <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
