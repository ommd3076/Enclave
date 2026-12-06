import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import { runDhHandshake } from '../../services/vaultApi';
import type { DhHandshakeResult } from '../../types/vault';

interface DhHandshakePanelProps {
  onThreatLogged: () => void;
}

export function DhHandshakePanel({ onThreatLogged }: DhHandshakePanelProps) {
  const { isDark } = useTheme();
  const [mitmEnabled, setMitmEnabled] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(true);
  const [result, setResult] = useState<DhHandshakeResult | null>(null);
  const [running, setRunning] = useState(false);
  const [runCount, setRunCount] = useState(0);
  const conduitSvgRef = useRef<SVGSVGElement | null>(null);

  const executeHandshake = async (mitm: boolean, auth: boolean, notifyThreat = true) => {
    setRunning(true);
    try {
      const res = await runDhHandshake({ mitmEnabled: mitm, authEnabled: auth });
      setResult(res);
      setRunCount((c) => c + 1);
      if (notifyThreat && res.status === 'mitm_blocked') {
        onThreatLogged();
      }
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    executeHandshake(mitmEnabled, authEnabled, false);
  }, []);

  // GSAP continuous animated cryptographic packet conduit between Alice <-> Mallory <-> Bob
  useEffect(() => {
    const svg = conduitSvgRef.current;
    if (!svg || !result) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      if (result.status === 'verified' || result.status === 'unauthenticated') {
        gsap.fromTo(
          '.packet-forward',
          { attr: { cx: 64 }, opacity: 0 },
          {
            attr: { cx: 836 },
            keyframes: [
              { opacity: 1, duration: 0.2 },
              { opacity: 1, duration: 1.35 },
              { opacity: 0, duration: 0.25 },
            ],
            duration: 1.8,
            repeat: -1,
            ease: 'power1.inOut',
          }
        );
        gsap.fromTo(
          '.packet-return',
          { attr: { cx: 836 }, opacity: 0 },
          {
            attr: { cx: 64 },
            keyframes: [
              { opacity: 1, duration: 0.2 },
              { opacity: 1, duration: 1.35 },
              { opacity: 0, duration: 0.25 },
            ],
            duration: 1.8,
            delay: 0.9,
            repeat: -1,
            ease: 'power1.inOut',
          }
        );
      } else if (result.status === 'compromised') {
        // Split key interception loops: Alice <-> Mallory AND Mallory <-> Bob
        gsap.fromTo(
          '.packet-left',
          { attr: { cx: 64 }, opacity: 0.2 },
          {
            attr: { cx: 432 },
            opacity: 1,
            duration: 1.05,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }
        );
        gsap.fromTo(
          '.packet-right',
          { attr: { cx: 468 }, opacity: 0.2 },
          {
            attr: { cx: 836 },
            opacity: 1,
            duration: 1.05,
            delay: 0.35,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }
        );
      } else if (result.status === 'mitm_blocked') {
        // Alice -> Mallory intercepted, then forged packet hits shield barrier and deflects
        gsap.fromTo(
          '.packet-left',
          { attr: { cx: 64 }, opacity: 0.3 },
          {
            attr: { cx: 432 },
            opacity: 1,
            duration: 0.95,
            repeat: -1,
            repeatDelay: 0.65,
            ease: 'power2.out',
          }
        );
        gsap.fromTo(
          '.packet-forged',
          { attr: { cx: 472 }, opacity: 1 },
          {
            keyframes: [
              { attr: { cx: 648 }, opacity: 1, duration: 0.65, ease: 'power2.in' },
              { attr: { cx: 615 }, opacity: 0, duration: 0.35, ease: 'power2.out' },
            ],
            repeat: -1,
            repeatDelay: 0.6,
          }
        );
        gsap.fromTo(
          '.shield-ring',
          { attr: { r: 10 }, opacity: 0.85 },
          {
            attr: { r: 24 },
            opacity: 0,
            duration: 0.75,
            delay: 0.6,
            repeat: -1,
            repeatDelay: 0.85,
            ease: 'power2.out',
          }
        );
      }
    }, conduitSvgRef);

    return () => ctx.revert();
  }, [result?.status, runCount]);

  const handleToggleMitm = () => {
    const nextMitm = !mitmEnabled;
    setMitmEnabled(nextMitm);
    executeHandshake(nextMitm, authEnabled, true);
  };

  const handleToggleAuth = () => {
    const nextAuth = !authEnabled;
    setAuthEnabled(nextAuth);
    executeHandshake(mitmEnabled, nextAuth, true);
  };

  const bannerConfig = {
    verified: {
      container:
        'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D] dark:border-[#14532D] dark:bg-[#091C12] dark:text-[#6EE7B7]',
      icon: ShieldCheck,
    },
    mitm_blocked: {
      container:
        'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] dark:border-[#1E3A8A] dark:bg-[#0B162C] dark:text-[#93C5FD]',
      icon: ShieldCheck,
    },
    compromised: {
      container:
        'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#1C0C0F] dark:text-[#FCA5A5]',
      icon: ShieldAlert,
    },
    unauthenticated: {
      container:
        'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-[#78350F] dark:bg-[#1C1408] dark:text-[#FCD34D]',
      icon: AlertTriangle,
    },
  };

  const activeBanner = result ? bannerConfig[result.status] : null;
  const BannerIcon = activeBanner?.icon ?? ShieldCheck;

  const endpointFill = isDark ? '#F4F5F7' : '#1E2025';
  const endpointText = isDark ? '#08090C' : '#FFFFFF';
  const neutralTrack = isDark ? '#2B3242' : '#D1D5DB';
  const neutralLabel = isDark ? '#8A92A3' : '#6B7280';

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
      aria-label="Diffie-Hellman Key Exchange Simulation"
      className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
    >
      {/* Header + Live Spring Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
            <span>INTERACTIVE DIFFIE-HELLMAN HANDSHAKE (RFC 3526 · 2048-BIT)</span>
          </div>
          <p className="mt-0.5 text-[12px] text-[#6B7280] dark:text-[#7C8496]">
            Toggle an active MITM relay and X.509 + ElGamal authentication to observe live packet flow and key derivation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* MITM Relay Spring Switch */}
          <motion.button
            type="button"
            role="switch"
            whileTap={{ scale: 0.96 }}
            aria-checked={mitmEnabled}
            onClick={handleToggleMitm}
            className={`flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              mitmEnabled
                ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#230E12] dark:text-[#F87171]'
                : 'border-[#E6E8EC] bg-white text-[#4B5563] hover:bg-[#F9FAFB] dark:border-[#1E232E] dark:bg-[#10131B] dark:text-[#A1A7B5] dark:hover:bg-[#161B26]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                mitmEnabled ? 'justify-end bg-[#DC2626]' : 'justify-start bg-[#D1D5DB] dark:bg-[#2A303E]'
              }`}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 550, damping: 30 }}
                className="h-3 w-3 rounded-full bg-white shadow-sm"
              />
            </span>
            <span>MITM Relay</span>
          </motion.button>

          {/* X.509 + ElGamal Auth Spring Switch */}
          <motion.button
            type="button"
            role="switch"
            whileTap={{ scale: 0.96 }}
            aria-checked={authEnabled}
            onClick={handleToggleAuth}
            className={`flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              authEnabled
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-[#14532D] dark:bg-[#0B2216] dark:text-[#34D399]'
                : 'border-[#E6E8EC] bg-white text-[#4B5563] hover:bg-[#F9FAFB] dark:border-[#1E232E] dark:bg-[#10131B] dark:text-[#A1A7B5] dark:hover:bg-[#161B26]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                authEnabled ? 'justify-end bg-[#16A34A]' : 'justify-start bg-[#D1D5DB] dark:bg-[#2A303E]'
              }`}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 550, damping: 30 }}
                className="h-3 w-3 rounded-full bg-white shadow-sm"
              />
            </span>
            <span>X.509 + ElGamal Auth</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            disabled={running}
            onClick={() => executeHandshake(mitmEnabled, authEnabled, true)}
            className="flex h-[32px] items-center gap-1.5 rounded-[8px] bg-[#1E2025] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#111317] disabled:opacity-60 dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
            <span>Run Handshake</span>
          </motion.button>
        </div>
      </div>

      <div className="p-4">
        {result && (
          <>
            {/* GSAP Live Cryptographic Packet Wire Visualization */}
            <div className="mb-3 overflow-hidden rounded-[10px] border border-[#ECEEF2] bg-[#FAFAFB] px-3 py-2 dark:border-[#181C26] dark:bg-[#07090D]">
              <svg
                ref={conduitSvgRef}
                viewBox="0 0 900 54"
                className="h-[46px] w-full"
                role="img"
                aria-label="Live Diffie-Hellman packet exchange conduit"
              >
                {/* Base Track Lines */}
                <line
                  x1="64"
                  y1="27"
                  x2="430"
                  y2="27"
                  stroke={
                    result.status === 'compromised'
                      ? isDark
                        ? '#991B1B'
                        : '#FCA5A5'
                      : result.status === 'mitm_blocked'
                        ? isDark
                          ? '#2563EB'
                          : '#93C5FD'
                        : neutralTrack
                  }
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />
                <line
                  x1="470"
                  y1="27"
                  x2="836"
                  y2="27"
                  stroke={
                    result.status === 'compromised' || result.status === 'mitm_blocked'
                      ? isDark
                        ? '#991B1B'
                        : '#FCA5A5'
                      : neutralTrack
                  }
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />

                {/* Alice Endpoint */}
                <circle cx="54" cy="27" r="14" fill={endpointFill} />
                <text
                  x="54"
                  y="31"
                  textAnchor="middle"
                  fill={endpointText}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  A
                </text>

                {/* Mallory Center Node */}
                <circle
                  cx="450"
                  cy="27"
                  r="14"
                  fill={
                    !mitmEnabled
                      ? isDark
                        ? '#1B202C'
                        : '#E5E7EB'
                      : result.status === 'compromised'
                        ? '#DC2626'
                        : '#2563EB'
                  }
                />
                <text
                  x="450"
                  y="31"
                  textAnchor="middle"
                  fill={!mitmEnabled ? (isDark ? '#8A92A3' : '#6B7280') : '#FFFFFF'}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  M
                </text>

                {/* Bob Endpoint */}
                <circle cx="846" cy="27" r="14" fill={endpointFill} />
                <text
                  x="846"
                  y="31"
                  textAnchor="middle"
                  fill={endpointText}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  B
                </text>

                {/* Animated Packets based on Handshake State */}
                {(result.status === 'verified' || result.status === 'unauthenticated') && (
                  <>
                    <circle
                      className="packet-forward"
                      cx="64"
                      cy="27"
                      r="5.5"
                      fill={result.status === 'verified' ? '#10B981' : '#F59E0B'}
                    />
                    <circle
                      className="packet-return"
                      cx="836"
                      cy="27"
                      r="5.5"
                      fill={isDark ? '#60A5FA' : '#3B82F6'}
                    />
                    <text
                      x="252"
                      y="15"
                      textAnchor="middle"
                      fill={neutralLabel}
                      fontSize="9.5"
                      fontFamily="var(--font-mono)"
                    >
                      {result.status === 'verified'
                        ? 'g^a mod p + ElGamal(X.509)'
                        : 'g^a mod p (unsigned)'}
                    </text>
                    <text
                      x="648"
                      y="46"
                      textAnchor="middle"
                      fill={neutralLabel}
                      fontSize="9.5"
                      fontFamily="var(--font-mono)"
                    >
                      {result.status === 'verified'
                        ? 'g^b mod p + ElGamal(X.509)'
                        : 'g^b mod p (unsigned)'}
                    </text>
                  </>
                )}

                {result.status === 'compromised' && (
                  <>
                    <circle className="packet-left" cx="64" cy="27" r="5.5" fill="#EF4444" />
                    <circle className="packet-right" cx="468" cy="27" r="5.5" fill="#EF4444" />
                    <text
                      x="252"
                      y="15"
                      textAnchor="middle"
                      fill={isDark ? '#F87171' : '#B91C1C'}
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      K_AM Intercepted
                    </text>
                    <text
                      x="648"
                      y="15"
                      textAnchor="middle"
                      fill={isDark ? '#F87171' : '#B91C1C'}
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      K_MB Spoofed Relay
                    </text>
                  </>
                )}

                {result.status === 'mitm_blocked' && (
                  <>
                    <circle
                      className="packet-left"
                      cx="64"
                      cy="27"
                      r="5"
                      fill={isDark ? '#60A5FA' : '#3B82F6'}
                    />
                    <circle className="packet-forged" cx="472" cy="27" r="5.5" fill="#EF4444" />
                    {/* X.509 Shield Deflection Barrier */}
                    <line
                      x1="658"
                      y1="8"
                      x2="658"
                      y2="46"
                      stroke={isDark ? '#60A5FA' : '#2563EB'}
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle
                      className="shield-ring"
                      cx="658"
                      cy="27"
                      r="10"
                      fill="none"
                      stroke={isDark ? '#60A5FA' : '#2563EB'}
                      strokeWidth="2"
                    />
                    <text
                      x="658"
                      y="49"
                      textAnchor="middle"
                      fill={isDark ? '#93C5FD' : '#1D4ED8'}
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      X.509 BLOCK
                    </text>
                  </>
                )}
              </svg>
            </div>

            {/* 3-Node Cards */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {/* Alice Node */}
              <motion.div
                layout
                className="rounded-[10px] border border-[#EAECEF] bg-[#FAFAFB] p-3.5 dark:border-[#181C26] dark:bg-[#0F1219]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#1E2025] text-white dark:bg-[#F4F5F7] dark:text-[#08090C]">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-[#14161A] dark:text-[#F4F5F7]">
                        Alice
                      </div>
                      <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                        Custodian · Dr. Elena Vance
                      </div>
                    </div>
                  </div>
                  {authEnabled && (
                    <span className="font-mono text-[10px] font-semibold text-[#15803D] dark:text-[#34D399]">
                      X.509 Signed
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1.5 border-t border-[#ECEEF2] pt-2.5 text-[11px] dark:border-[#181C26]">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#8E939D] dark:text-[#6F7685]">Public (g^a mod p)</span>
                    <span className="font-mono text-[#181A1F] truncate dark:text-[#E5E7EB]">
                      0x{result.alicePublicHex.slice(0, 14)}...
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0 text-[#8E939D] dark:text-[#6F7685]">Derived Key</span>
                    <span
                      title={result.aliceSharedSecretHex}
                      className={`font-mono font-semibold truncate ${
                        result.status === 'compromised'
                          ? 'text-[#DC2626] dark:text-[#F87171]'
                          : result.status === 'mitm_blocked'
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#15803D] dark:text-[#34D399]'
                      }`}
                    >
                      {result.status === 'mitm_blocked'
                        ? 'ABORTED (NO KEY)'
                        : `${result.aliceSharedSecretHex.slice(0, 18)}...`}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Mallory (MITM Relay) Node */}
              <motion.div
                layout
                animate={{
                  scale: mitmEnabled ? 1 : 0.99,
                }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className={`rounded-[10px] border p-3.5 transition-colors ${
                  !mitmEnabled
                    ? 'border-dashed border-[#D8DBE2] bg-[#FCFCFD] opacity-75 dark:border-[#242936] dark:bg-[#090B0F]'
                    : result.status === 'compromised'
                      ? 'border-[#FCA5A5] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#1C0C0F]'
                      : 'border-[#93C5FD] bg-[#EFF6FF] dark:border-[#1E3A8A] dark:bg-[#0B162C]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-[8px] transition-colors ${
                        !mitmEnabled
                          ? 'bg-[#E5E7EB] text-[#6B7280] dark:bg-[#1A1F2B] dark:text-[#8A92A3]'
                          : result.status === 'compromised'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#1D4ED8] text-white'
                      }`}
                    >
                      <UserX className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-[#14161A] dark:text-[#F4F5F7]">
                        Mallory (MITM Relay)
                      </div>
                      <div className="text-[11px] text-[#6B7280] dark:text-[#8A92A3]">
                        {!mitmEnabled
                          ? 'Bypassed · Direct TLS Link'
                          : result.status === 'compromised'
                            ? 'Active Interception · Reading Plaintext'
                            : 'Intercept Rejected by ElGamal Verify'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-black/5 pt-2.5 text-[11px] dark:border-white/10">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280] dark:text-[#8A92A3]">Injected (g^m mod p)</span>
                    <span className="font-mono text-[#181A1F] truncate dark:text-[#E5E7EB]">
                      {result.malloryPublicHex
                        ? `0x${result.malloryPublicHex.slice(0, 14)}...`
                        : 'None (Passive)'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280] dark:text-[#8A92A3]">Relay Verdict</span>
                    <span
                      className={`font-mono font-semibold ${
                        !mitmEnabled
                          ? 'text-[#6B7280] dark:text-[#8A92A3]'
                          : result.mallorySignatureRejected
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      {!mitmEnabled
                        ? 'IDLE'
                        : result.mallorySignatureRejected
                          ? 'SIG REJECTED'
                          : 'KEY SPLIT'}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Bob Node */}
              <motion.div
                layout
                className="rounded-[10px] border border-[#EAECEF] bg-[#FAFAFB] p-3.5 dark:border-[#181C26] dark:bg-[#0F1219]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#1E2025] text-white dark:bg-[#F4F5F7] dark:text-[#08090C]">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-[#14161A] dark:text-[#F4F5F7]">
                        Bob
                      </div>
                      <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                        Guest · Hannah Sterling
                      </div>
                    </div>
                  </div>
                  {authEnabled && (
                    <span className="font-mono text-[10px] font-semibold text-[#15803D] dark:text-[#34D399]">
                      X.509 Signed
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1.5 border-t border-[#ECEEF2] pt-2.5 text-[11px] dark:border-[#181C26]">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#8E939D] dark:text-[#6F7685]">Public (g^b mod p)</span>
                    <span className="font-mono text-[#181A1F] truncate dark:text-[#E5E7EB]">
                      0x{result.bobPublicHex.slice(0, 14)}...
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0 text-[#8E939D] dark:text-[#6F7685]">Derived Key</span>
                    <span
                      title={result.bobSharedSecretHex}
                      className={`font-mono font-semibold truncate ${
                        result.status === 'compromised'
                          ? 'text-[#DC2626] dark:text-[#F87171]'
                          : result.status === 'mitm_blocked'
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#15803D] dark:text-[#34D399]'
                      }`}
                    >
                      {result.status === 'mitm_blocked'
                        ? 'ABORTED (NO KEY)'
                        : `${result.bobSharedSecretHex.slice(0, 18)}...`}
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Exchange Transcript Steps */}
            <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-3">
              {result.steps.map((step, i) => (
                <motion.div
                  key={`${runCount}-${step.id}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    type: 'spring',
                    stiffness: 400,
                    damping: 28,
                    delay: i * 0.08,
                  }}
                  className="rounded-[8px] border border-[#F0F1F4] bg-[#FAFAFB] px-3 py-2 text-[11.5px] dark:border-[#171B24] dark:bg-[#0F1219]"
                >
                  <div className="flex items-center justify-between font-mono text-[10.5px] font-semibold">
                    <span className="text-[#6B7280] dark:text-[#7C8496]">
                      0{i + 1}. {step.from} → {step.to}
                    </span>
                    <span
                      className={
                        step.state === 'ok'
                          ? 'text-[#15803D] dark:text-[#34D399]'
                          : step.state === 'blocked'
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#DC2626] dark:text-[#F87171]'
                      }
                    >
                      {step.state.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-1 font-medium text-[#181A1F] dark:text-[#F4F5F7]">
                    {step.label}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10.5px] text-[#6B7280] dark:text-[#7C8496]">
                    {step.payload}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Outcome Banner */}
            <AnimatePresence mode="wait">
              {activeBanner && (
                <motion.div
                  key={`${result.status}-${runCount}`}
                  role="status"
                  initial={{ opacity: 0, y: 6, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className={`mt-3 flex items-start justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 ${activeBanner.container}`}
                >
                  <div className="flex items-start gap-2.5">
                    <BannerIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="text-[12.5px] font-bold">{result.headline}</div>
                      <p className="mt-0.5 text-[11.5px] opacity-90">{result.summary}</p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-semibold whitespace-nowrap tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {result.latencyMs} ms
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </motion.section>
  );
}
