import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  KeyRound,
  MessageSquare,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  DemoAccount,
  PriorityAlert,
  PriorityLevel,
  RoutePath,
  SecureMessage,
} from '../types/lifelink';
import { decryptMessageWebCrypto } from '../utils/clinicalMath';
import { SPRING_APPLE } from '../utils/motionConfig';

interface AlertsMessagesViewProps {
  alerts: PriorityAlert[];
  messages: SecureMessage[];
  currentUser: DemoAccount;
  activeTab: 'alerts' | 'messages';
  onNavigate: (route: RoutePath) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onSendMessage: (recipientGroup: string, caseId: string, plaintext: string) => void;
}

export const AlertsMessagesView: React.FC<AlertsMessagesViewProps> = ({
  alerts,
  messages,
  currentUser,
  activeTab,
  onNavigate,
  onAcknowledgeAlert,
  onSendMessage,
}) => {
  const [alertSort, setAlertSort] = useState<'priority' | 'time'>('priority');
  const [selectedCaseRef, setSelectedCaseRef] = useState<string>('All');
  const [recipientChannel, setRecipientChannel] = useState<string>(
    'Dr. Emily Chen (Transplant Coordinator)'
  );
  const [draftText, setDraftText] = useState<string>('');
  const [showCipherInspector, setShowCipherInspector] = useState<boolean>(true);
  const [verifiedMessagesMap, setVerifiedMessagesMap] = useState<
    Record<string, { decryptedPlaintext: string; algorithm: string }>
  >({});

  const priorityOrder: Record<PriorityLevel, number> = { P1: 1, P2: 2, P3: 3 };
  const unreadAlertsCount = alerts.filter((a) => !a.acknowledged).length;

  const sortedAlerts = useMemo(() => {
    return [...alerts].sort((a, b) => {
      if (alertSort === 'priority') {
        const diff = priorityOrder[a.priority] - priorityOrder[b.priority];
        if (diff !== 0) return diff;
      }
      return b.timestampIso.localeCompare(a.timestampIso);
    });
  }, [alerts, alertSort]);

  const filteredMessages = useMemo(() => {
    if (selectedCaseRef === 'All') return messages;
    return messages.filter((m) => m.caseId.includes(selectedCaseRef));
  }, [messages, selectedCaseRef]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    const caseTag = selectedCaseRef === 'All' ? 'CASE-8821' : selectedCaseRef;
    onSendMessage(recipientChannel, caseTag, draftText.trim());
    setDraftText('');
  };

  const handleVerifyWebCrypto = async (msg: SecureMessage) => {
    const res = await decryptMessageWebCrypto(
      msg.ciphertextBase64 || '',
      msg.ivHex,
      msg.plaintext
    );
    setVerifiedMessagesMap((prev) => ({
      ...prev,
      [msg.id]: {
        decryptedPlaintext: res.decryptedPlaintext,
        algorithm: res.algorithm,
      },
    }));
  };

  const TopCommsSwitch = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label="Comms and Alerts Switcher"
        className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08]"
      >
        {(
          [
            { id: 'messages', label: 'E2EE Dispatch', route: '/messages' as RoutePath, icon: MessageSquare, testId: 'subnav-messages' },
            { id: 'alerts', label: `System Alerts (${unreadAlertsCount})`, route: '/alerts' as RoutePath, icon: Bell, testId: 'nav-/alerts' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={tab.testId}
              aria-selected={isSelected}
              onClick={() => onNavigate(tab.route)}
              className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'text-zinc-950 dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="comms-alerts-subtab"
                  transition={SPRING_APPLE}
                  className="absolute inset-0 rounded-lg bg-white dark:bg-zinc-800 shadow-xs border border-zinc-200/70 dark:border-white/[0.08]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5 text-emerald-500" />
                <span>{tab.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (activeTab === 'alerts') {
    return (
      <div className="space-y-6">
        {TopCommsSwitch}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-5">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Real-Time Clinical &amp; Hardware Event Feed
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white mt-1">
              System Alerts &amp; Thermal Excursion Log
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08] rounded-xl self-start">
            <button
              type="button"
              data-testid="sort-alerts-priority"
              onClick={() => setAlertSort('priority')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                alertSort === 'priority'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Priority
            </button>
            <button
              type="button"
              data-testid="sort-alerts-time"
              onClick={() => setAlertSort('time')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                alertSort === 'time'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Latest
            </button>
          </div>
        </div>

        <section className="command-surface rounded-2xl divide-y divide-zinc-200/80 dark:divide-white/[0.08] overflow-hidden">
          {sortedAlerts.map((alert) => (
            <div
              key={alert.id}
              data-testid={`alert-item-${alert.id}`}
              className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span
                    className={`font-semibold ${
                      alert.priority === 'P1'
                        ? 'text-rose-500'
                        : alert.priority === 'P2'
                          ? 'text-amber-500'
                          : 'text-sky-500'
                    }`}
                  >
                    {alert.priority === 'P1'
                      ? '✖ P1 Critical'
                      : alert.priority === 'P2'
                        ? '▲ P2 Urgent'
                        : '● P3 Info'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-500 dark:text-zinc-400">{alert.category}</span>
                  {alert.caseId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Ref {alert.caseId}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-400 tabular-nums">{alert.timestampIso}</span>
                </div>

                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  {alert.title}
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {alert.description}
                </p>
              </div>

              <div className="shrink-0">
                {alert.acknowledged ? (
                  <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                    ● Acknowledged
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(alert.id)}
                    className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-white transition-colors cursor-pointer"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {TopCommsSwitch}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            End-to-End Encrypted Coordination · WebCrypto AES-256-GCM
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white mt-1">
            Surgeon &amp; Traffic Control Secure Dispatch
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowCipherInspector((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-xs font-mono text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/20 transition-colors cursor-pointer self-start"
        >
          <KeyRound className="w-3.5 h-3.5" />
          {showCipherInspector ? 'Hide AES-GCM Envelopes' : 'Show AES-GCM Envelopes'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 command-surface rounded-2xl divide-y divide-zinc-200/80 dark:divide-white/[0.08]">
          <div className="p-5 space-y-3">
            <h2 className="text-xs font-semibold text-zinc-950 dark:text-white">
              Surgical Case Channels
            </h2>
            <div className="space-y-1.5">
              {[
                { id: 'All', label: 'All Active Corridor Channels', sub: '3 Verified Nodes' },
                {
                  id: 'CASE-8821',
                  label: 'Case #8821 · Rajesh Kumar',
                  sub: '#309 Heart (O+) · Apollo → Sri Jayadeva',
                },
                {
                  id: 'CASE-8904',
                  label: 'Case #8904 · Priya Sharma',
                  sub: '#402 Kidney (A+) · Fortis → Apollo',
                },
              ].map((ctx) => (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => setSelectedCaseRef(ctx.id)}
                  className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    selectedCaseRef === ctx.id
                      ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                      : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200/80 dark:border-white/[0.06] text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  <div className="text-xs font-semibold">{ctx.label}</div>
                  <div className="text-[11px] font-mono opacity-75 mt-0.5">{ctx.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-2 text-xs">
            <div className="font-semibold text-zinc-950 dark:text-white">
              Verified WebCrypto Key Roster
            </div>
            <div className="space-y-1.5 font-mono text-zinc-600 dark:text-zinc-400 text-[11px]">
              <div>● Dr. Dhanush Kumar M (Chief Surgeon)</div>
              <div>● Dr. Emily Chen (Coordinator)</div>
              <div>● Traffic Control (VAC Bengaluru South)</div>
            </div>
          </div>
        </aside>

        <section className="lg:col-span-8 command-surface rounded-2xl flex flex-col overflow-hidden">
          <div className="p-5 border-b border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-semibold text-zinc-950 dark:text-white">
                Dr. Dhanush Kumar M ⇄ Dr. Emily Chen ⇄ Traffic Control
              </span>
              <span className="mx-2 text-zinc-400">·</span>
              <span className="font-mono text-zinc-500">Operator: {currentUser.name}</span>
            </div>
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
              ● AES-256-GCM
            </span>
          </div>

          <div
            data-testid="e2ee-message-list"
            className="p-5 sm:p-6 space-y-4 max-h-[460px] overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.06]"
          >
            {filteredMessages.map((msg) => {
              const verification = verifiedMessagesMap[msg.id];
              return (
                <div key={msg.id} className="pt-4 first:pt-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-zinc-950 dark:text-white">
                        {msg.senderName} ({msg.senderRole})
                      </span>
                      <span className="text-zinc-400">→</span>
                      <span className="text-zinc-500">{msg.recipientGroup}</span>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                      {msg.caseId} · {msg.timestampIso}
                    </span>
                  </div>

                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    {msg.plaintext}
                  </p>

                  {showCipherInspector && (
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-zinc-500">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Cipher: {msg.ciphertextPreview}</span>
                        <span>·</span>
                        <span>IV: {msg.ivHex}</span>
                        <span>·</span>
                        <span>Tag: {msg.authTagHex}</span>
                      </div>

                      <button
                        type="button"
                        data-testid={`verify-cipher-${msg.id}`}
                        onClick={() => handleVerifyWebCrypto(msg)}
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verify Ciphertext
                      </button>
                    </div>
                  )}

                  {verification && (
                    <div className="mt-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 space-y-0.5">
                      <div className="font-semibold">✓ {verification.algorithm}</div>
                      <div>Decrypted: &ldquo;{verification.decryptedPlaintext}&rdquo;</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSend}
            className="p-5 bg-zinc-50/70 dark:bg-zinc-900/40 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-zinc-500">Recipient:</span>
              {[
                'Dr. Emily Chen (Transplant Coordinator)',
                'Dr. Dhanush Kumar M (Chief Surgeon)',
                'Traffic Control (VAC Bengaluru South)',
              ].map((rec) => (
                <button
                  key={rec}
                  type="button"
                  onClick={() => setRecipientChannel(rec)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    recipientChannel === rec
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-white/[0.08]'
                  }`}
                >
                  {rec.split(' (')[0]}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                data-testid="e2ee-message-input"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Transmit AES-256-GCM encrypted directive..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-emerald-500/60"
              />
              <button
                type="submit"
                data-testid="e2ee-send-btn"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
