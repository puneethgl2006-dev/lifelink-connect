import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, KeyRound, Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import { DEMO_ACCOUNTS } from '../data/seedData';
import { DemoAccount } from '../types/lifelink';
import { SPRING_APPLE } from '../utils/motionConfig';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAccount: DemoAccount;
  onSelectAccount: (account: DemoAccount) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  currentAccount,
  onSelectAccount,
}) => {
  const [email, setEmail] = useState(currentAccount.email || DEMO_ACCOUNTS[0].email);
  const [password, setPassword] = useState(DEMO_ACCOUNTS[0].password);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleQuickFill = (acc: DemoAccount) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const matched = DEMO_ACCOUNTS.find(
      (a) =>
        a.email.toLowerCase() === email.trim().toLowerCase() &&
        a.password === password.trim()
    );

    if (!matched) {
      setErrorMessage(
        'Invalid credentials. Choose one of the pre-loaded OrganFlow clinical accounts below.'
      );
      return;
    }

    onSelectAccount(matched);
    setSuccessMessage(`Authenticated as ${matched.name} (${matched.role})`);
    setTimeout(() => {
      setSuccessMessage(null);
      onClose();
    }, 500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_APPLE}
        className="command-surface w-full max-w-lg rounded-2xl p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 uppercase tracking-wider font-semibold">
              ASIP_143 · Offline Clinical Authentication
            </div>
            <h2
              id="login-modal-title"
              className="text-xl font-bold text-slate-900 dark:text-white mt-1"
            >
              LifeLink Connect Operator Sign-In
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pre-seeded localStorage authentication under Chief Surgeon Dr. Dhanush Kumar M.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Login Modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-Click Pre-Loaded Demo Auth Accounts */}
        <div className="mt-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2 flex items-center justify-between">
            <span>Pre-Loaded Demo Auth Accounts (Click to Auto-Fill):</span>
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              PW: OrganFlow@560076
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const isSelected = email.toLowerCase() === acc.email.toLowerCase();
              const isCurrent = currentAccount.id === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleQuickFill(acc)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/40'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span>{acc.name}</span>
                      <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                        {acc.badgeCode}
                      </span>
                      {isCurrent && (
                        <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
                          · Active
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {acc.email} · {acc.role}
                    </div>
                  </div>
                  <UserCheck
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-emerald-500' : 'text-slate-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="login-email-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Clinical Email Address
            </label>
            <input
              id="login-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="clinical-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="login-password-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Passkey / Token
            </label>
            <div className="relative">
              <input
                id="login-password-input"
                type="text"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="clinical-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono pr-10"
              />
              <KeyRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>100% browser localStorage auth</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
