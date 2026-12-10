import React from 'react';
import {
  Search,
  Sun,
  Moon,
  RotateCcw,
  LogIn,
  Layers,
} from 'lucide-react';
import { DemoAccount, RoutePath } from '../types/lifelink';

interface SidebarProps {
  activeRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  currentUser: DemoAccount;
  onOpenLoginModal: () => void;
  onOpenCommandPalette: () => void;
  onResetDemoData: () => void;
  unreadAlertsCount: number;
  v2iActive: boolean;
  containerTempC: number;
  isAnomaly: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const SURGEON_PORTRAIT_URL = '/src/assets/images/surgeon_avatar_portrait_1794403697461.jpg';

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  currentUser,
  onOpenLoginModal,
  onOpenCommandPalette,
  onResetDemoData,
  unreadAlertsCount,
  v2iActive,
  containerTempC,
  isAnomaly,
  theme,
  onToggleTheme,
}) => {
  const isRouteGroupActive = (routes: RoutePath[]) => routes.includes(activeRoute);

  return (
    <div className="sticky top-0 z-30 bg-white/95 dark:bg-[#090A0F]/95 backdrop-blur-md">
      {/* STRICT 3-ZONE TOP BAR CONTRACT (frontend-design §2) */}
      <header className="max-w-[1440px] mx-auto flex items-center justify-between gap-8 px-6 lg:px-10 h-16 border-b border-neutral-200 dark:border-neutral-800">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer text-left"
        >
          LifeLink Connect
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary Clinical Navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-neutral-600 dark:text-neutral-400"
        >
          <button
            type="button"
            data-testid="nav-/dashboard"
            onClick={() => onNavigate('/dashboard')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeRoute === '/dashboard'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            01. Mission Control
          </button>
          <button
            type="button"
            data-testid="nav-/patients"
            onClick={() => onNavigate('/patients')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRouteGroupActive(['/patients', '/patients/new'])
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            02. Recipients
          </button>
          <button
            type="button"
            data-testid="nav-/matching"
            onClick={() => onNavigate('/matching')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRouteGroupActive(['/matching', '/inventory'])
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            03. Crossmatch
          </button>
          <button
            type="button"
            data-testid="nav-/logistics"
            onClick={() => onNavigate('/logistics')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeRoute === '/logistics'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            04. Green Corridor
          </button>
          <button
            type="button"
            data-testid="nav-/system-3d"
            onClick={() => onNavigate('/system-3d')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
              activeRoute === '/system-3d'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>3D System Working</span>
          </button>
          <button
            type="button"
            data-testid="nav-/messages"
            onClick={() => onNavigate('/messages')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRouteGroupActive(['/messages', '/alerts'])
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            05. Comms
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            data-testid="nav-/patients/new"
            onClick={() => onNavigate('/patients/new')}
            className="px-4 py-2 text-xs font-semibold text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register Recipient
          </button>
        </div>
      </header>

      {/* EBISAWA ARCHITECTURAL UTILITY & CHIEF SURGEON COMMAND STRIP */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-[#0D0F17]">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          {/* Left: Chief Surgeon Identity & Active Operator */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-neutral-200 dark:bg-neutral-800 shrink-0 border border-neutral-300 dark:border-neutral-700">
                <img
                  src={SURGEON_PORTRAIT_URL}
                  alt="Dr. Dhanush Kumar M (Chief Surgeon)"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-neutral-900 dark:text-neutral-100">
                <span className="font-semibold">Dr. Dhanush Kumar M (Chief Surgeon)</span>
                <span className="text-neutral-400" aria-hidden="true">·</span>
                <span className="text-neutral-500 dark:text-neutral-400">
                  ASIP_143 Bengaluru South Command
                </span>
              </div>
            </div>

            <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700" aria-hidden="true">|</span>

            <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
              <span>
                Operator: <strong className="font-medium text-neutral-900 dark:text-neutral-200">{currentUser.name}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                data-testid="open-login-modal-btn"
                onClick={onOpenLoginModal}
                className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3 h-3" />
                Switch Account
              </button>
            </div>
          </div>

          {/* Center/Right: Sub-module Segmented Switcher & Telemetry Strip */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Tactile Apple-style segmented module bar */}
            <div
              role="group"
              aria-label="Workspace Module Selector"
              className="flex items-center gap-0.5 p-1 bg-neutral-200/75 dark:bg-neutral-900 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/dashboard'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/patients')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/patients'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                Registry
              </button>
              <button
                type="button"
                data-testid="nav-/inventory"
                onClick={() => onNavigate('/inventory')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/inventory'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                Organ Vaults
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/matching')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/matching'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                Matching Engine
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/logistics')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/logistics'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                V2I Corridor
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/system-3d')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/system-3d'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                3D System Working
              </button>
              <button
                type="button"
                data-testid="nav-/alerts"
                onClick={() => onNavigate('/alerts')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/alerts'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                Alerts ({unreadAlertsCount})
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/messages')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRoute === '/messages'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                E2EE Chat
              </button>
            </div>

            {/* Live unboxed telemetry summary */}
            <div className="hidden xl:flex items-center gap-2 font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
              <span className={v2iActive ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : ''}>
                {v2iActive ? '● V2I Green Wave (-35%)' : '▲ V2I Standby'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={isAnomaly ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                {isAnomaly ? `✖ ${containerTempC.toFixed(1)} °C Alert` : `● ${containerTempC.toFixed(1)} °C Vault`}
              </span>
            </div>

            {/* Command Palette, Theme Toggle & Reset */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="open-command-palette-btn"
                onClick={onOpenCommandPalette}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-neutral-400" />
                <span>Search</span>
                <kbd className="font-mono text-[10px] text-neutral-400">⌘K</kbd>
              </button>

              <button
                type="button"
                data-testid="theme-toggle-btn"
                onClick={onToggleTheme}
                aria-label="Toggle Light or Dark Clinical Theme"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-neutral-600" />
                    <span>Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="reset-demo-data-btn"
                onClick={onResetDemoData}
                title="Reset Seed Database"
                aria-label="Reset Seed Database to Initial State"
                className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
