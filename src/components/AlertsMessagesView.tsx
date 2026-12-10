import React, { useState, useMemo } from 'react';
import {
  Send,
  KeyRound,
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
    const caseTag =
      selectedCaseRef === 'All' ? 'CASE-8821' : selectedCaseRef;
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

  if (activeTab === 'alerts') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div>
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              05. Real-Time Clinical & Telemetry Event Feed
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
              Priority Alerts & Thermal Excursion Log
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-0.5 p-1 bg-neutral-200/75 dark:bg-neutral-900 rounded-lg">
              <button
                type="button"
                data-testid="sort-alerts-priority"
                onClick={() => setAlertSort('priority')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  alertSort === 'priority'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Sort by Priority
              </button>
              <button
                type="button"
                data-testid="sort-alerts-time"
                onClick={() => setAlertSort('time')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  alertSort === 'time'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Sort by Time
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/messages')}
              className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              Open E2EE Comms →
            </button>
          </div>
        </div>

        <section className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800">
          {sortedAlerts.map((alert) => (
            <div
              key={alert.id}
              data-testid={`alert-item-${alert.id}`}
              className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span
                    className={`font-semibold ${
                      alert.priority === 'P1'
                        ? 'text-rose-600 dark:text-rose-400'
                        : alert.priority === 'P2'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {alert.priority === 'P1' ? '✖ P1 Critical' : alert.priority === 'P2' ? '▲ P2 Urgent' : '● P3 Info'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-neutral-600 dark:text-neutral-400">{alert.category}</span>
                  {alert.caseId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Ref {alert.caseId}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="text-neutral-400">{alert.timestampIso}</span>
                </div>

                <h2 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                  {alert.title}
                </h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {alert.description}
                </p>
              </div>

              <div className="shrink-0">
                {alert.acknowledged ? (
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                    ● Acknowledged
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(alert.id)}
                    className="px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-neutral-900 dark:text-white transition-colors cursor-pointer"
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

  // E2EE Secure Messages View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            05. End-to-End Encrypted Coordination · WebCrypto API (AES-256-GCM)
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
            Surgeon & Traffic Control Secure Dispatch Channel
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowCipherInspector((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-mono text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" />
          {showCipherInspector ? 'Hide AES-GCM Envelopes' : 'Show AES-GCM Envelopes'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Case Context & Channel Roster */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800">
          <div className="p-5 space-y-3">
            <h2 className="text-xs font-semibold text-neutral-900 dark:text-white">
              Filter by Surgical Case Context
            </h2>
            <div className="space-y-1.5">
              {[
                { id: 'All', label: 'All Active Corridor Channels', sub: '3 Verified Nodes' },
                {
                  id: 'CASE-8821',
                  label: 'Case #8821 · Rajesh Kumar (P-2026-00001)',
                  sub: '#309 Heart (O+) · Apollo → Sri Jayadeva',
                },
                {
                  id: 'CASE-8904',
                  label: 'Case #8904 · Priya Sharma (P-2026-00002)',
                  sub: '#402 Kidney (A+) · Fortis → Apollo',
                },
              ].map((ctx) => (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => setSelectedCaseRef(ctx.id)}
                  className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    selectedCaseRef === ctx.id
                      ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                      : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200'
                  }`}
                >
                  <div className="text-xs font-semibold">{ctx.label}</div>
                  <div className="text-[11px] font-mono opacity-75 mt-0.5">{ctx.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-2.5 text-xs">
            <div className="font-semibold text-neutral-900 dark:text-white">
              Verified ECDH & WebCrypto Key Roster
            </div>
            <div className="space-y-2 font-mono text-neutral-600 dark:text-neutral-400">
              <div>● Dr. Dhanush Kumar M (Chief Surgeon · OR-2)</div>
              <div>● Dr. Emily Chen (Transplant Coordinator)</div>
              <div>● Traffic Control (VAC Bengaluru South)</div>
              <div className="pt-1 text-[10px] text-neutral-500">
                Key Fingerprint: SHA256:4153-4950-3134-334C-GCM256
              </div>
            </div>
          </div>
        </aside>

        {/* Right: Encrypted Message Stream & Composer */}
        <section className="lg:col-span-8 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col overflow-hidden">
          <div className="p-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-neutral-950 dark:text-white">
                Channel: Dr. Dhanush Kumar M ⇄ Dr. Emily Chen ⇄ Traffic Control
              </span>
              <span className="mx-2 text-neutral-400">·</span>
              <span className="font-mono text-neutral-500">
                Operator: {currentUser.name}
              </span>
            </div>
            <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
              ● WebCrypto AES-256-GCM
            </span>
          </div>

          <div
            data-testid="e2ee-message-list"
            className="p-6 space-y-4 max-h-[460px] overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/60"
          >
            {filteredMessages.map((msg) => {
              const verification = verifiedMessagesMap[msg.id];
              return (
                <div key={msg.id} className="pt-4 first:pt-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-neutral-950 dark:text-white">
                        {msg.senderName} ({msg.senderRole})
                      </span>
                      <span className="text-neutral-400">→</span>
                      <span className="text-neutral-500">{msg.recipientGroup}</span>
                    </div>
                    <span className="font-mono text-[11px] text-neutral-500">
                      {msg.caseId} · {msg.timestampIso}
                    </span>
                  </div>

                  <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    {msg.plaintext}
                  </p>

                  {showCipherInspector && (
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-neutral-500">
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
                        className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verify & Decrypt Ciphertext
                      </button>
                    </div>
                  )}

                  {verification && (
                    <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-mono text-emerald-800 dark:text-emerald-300 space-y-0.5">
                      <div className="font-semibold">
                        ✓ {verification.algorithm}
                      </div>
                      <div>
                        Decrypted Output: &ldquo;{verification.decryptedPlaintext}&rdquo;
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSend}
            className="p-5 bg-neutral-50 dark:bg-neutral-900/50 border-t border-neutral-200 dark:border-neutral-800 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-neutral-500">Recipient:</span>
              {[
                'Dr. Emily Chen (Transplant Coordinator)',
                'Dr. Dhanush Kumar M (Chief Surgeon)',
                'Traffic Control (VAC Bengaluru South)',
              ].map((rec) => (
                <button
                  key={rec}
                  type="button"
                  onClick={() => setRecipientChannel(rec)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    recipientChannel === rec
                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                      : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700'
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
                placeholder="Transmit WebCrypto AES-256-GCM encrypted surgical or V2I directive..."
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-900 dark:focus:border-white"
              />
              <button
                type="submit"
                data-testid="e2ee-send-btn"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Encrypt & Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
