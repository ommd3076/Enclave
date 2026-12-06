import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileCheck2,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { EnvelopeDetail, UnsealResult } from '../../types/vault';

interface EnvelopeInspectorProps {
  envelope: EnvelopeDetail | null;
  loading: boolean;
  busyAction: 'tamper' | 'restore' | 'unseal' | null;
  unsealResult: UnsealResult | null;
  onTamper: (fileId: string) => void;
  onRestore: (fileId: string) => void;
  onUnseal: (fileId: string) => void;
}

export function EnvelopeInspector({
  envelope,
  loading,
  busyAction,
  unsealResult,
  onTamper,
  onRestore,
  onUnseal,
}: EnvelopeInspectorProps) {
  const hmacBoxRef = useRef<HTMLDivElement | null>(null);
  const prevTamperedRef = useRef<boolean>(false);

  // GSAP tactile shake + crimson alert flash when 1-bit tamper is triggered
  useEffect(() => {
    const isNowTampered = Boolean(envelope?.tampered);
    if (isNowTampered && !prevTamperedRef.current && hmacBoxRef.current) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReduced) {
        const tl = gsap.timeline();
        tl.to(hmacBoxRef.current, { x: -5, duration: 0.05, ease: 'power2.inOut' })
          .to(hmacBoxRef.current, { x: 5, duration: 0.05 })
          .to(hmacBoxRef.current, { x: -4, duration: 0.05 })
          .to(hmacBoxRef.current, { x: 4, duration: 0.05 })
          .to(hmacBoxRef.current, { x: 0, duration: 0.07 });
      }
    }
    prevTamperedRef.current = isNowTampered;
  }, [envelope?.tampered, envelope?.fileId]);

  if (loading) {
    return (
      <section className="rounded-[12px] border border-[#EAECEF] bg-white p-4 dark:border-[#171B24] dark:bg-[#0B0D11]">
        <div className="h-5 w-44 animate-pulse rounded bg-[#F0F1F4] dark:bg-[#141821]" />
        <div className="mt-4 space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-[8px] bg-[#F7F8FA] dark:bg-[#10131B]" />
          ))}
        </div>
      </section>
    );
  }

  if (!envelope) {
    return (
      <section className="rounded-[12px] border border-[#EAECEF] bg-white p-6 text-center dark:border-[#171B24] dark:bg-[#0B0D11]">
        <Lock className="mx-auto h-7 w-7 text-[#9CA3AF] dark:text-[#666E7F]" />
        <p className="mt-2 text-[13px] font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
          Select a sealed .evlt envelope
        </p>
        <p className="mt-1 text-[12px] text-[#8E939D] dark:text-[#6F7685]">
          Click any file row to inspect its header, IV, wrapped DEK, HMAC-SHA256, and ElGamal signature.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Envelope Inspector"
      className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
        <div className="min-w-0">
          <div className="text-[10.5px] font-semibold tracking-[0.05em] text-[#6B7280] dark:text-[#7C8496]">
            ENVELOPE INSPECTOR
          </div>
          <h2 className="mt-0.5 truncate text-[13.5px] font-bold text-[#14161A] dark:text-[#F4F5F7]">
            {envelope.fileName}
          </h2>
        </div>

        <motion.span
          key={envelope.tampered ? 'tampered' : 'intact'}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 480, damping: 24 }}
          className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
            envelope.tampered
              ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1215] dark:text-[#F87171]'
              : 'bg-[#ECFDF3] text-[#15803D] dark:bg-[#0D2818] dark:text-[#34D399]'
          }`}
        >
          {envelope.tampered ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5" />
              Tamper Detected
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              Envelope Intact
            </>
          )}
        </motion.span>
      </div>

      {/* Cryptographic Fields with AnimatePresence on file switch */}
      <AnimatePresence mode="wait">
        <motion.div
          key={envelope.fileId}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="space-y-2.5 p-4"
        >
          {/* 1. Header */}
          <div className="rounded-[9px] border border-[#ECEEF2] bg-[#F9FAFB] p-3 dark:border-[#181C26] dark:bg-[#0F1219]">
            <div className="flex items-center justify-between text-[10.5px] font-semibold tracking-[0.04em] text-[#6B7280] dark:text-[#7C8496]">
              <span className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5" />
                HEADER
              </span>
              <span className="font-mono text-[#181A1F] dark:text-[#F4F5F7]">{envelope.header.magic}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px]">
              <div className="text-[#8E939D] dark:text-[#6F7685]">Cipher Suite</div>
              <div className="text-right font-mono font-medium text-[#181A1F] dark:text-[#E5E7EB]">
                {envelope.header.cipherSuite}
              </div>
              <div className="text-[#8E939D] dark:text-[#6F7685]">Key Exchange</div>
              <div className="text-right font-mono font-medium text-[#181A1F] dark:text-[#E5E7EB]">
                {envelope.header.keyExchange}
              </div>
              <div className="text-[#8E939D] dark:text-[#6F7685]">Entropy Source</div>
              <div className="text-right font-mono text-[11px] text-[#374151] truncate dark:text-[#CBD5E1]">
                {envelope.header.prngSource}
              </div>
            </div>
          </div>

          {/* 2. IV */}
          <div className="rounded-[9px] border border-[#ECEEF2] bg-[#F9FAFB] p-3 dark:border-[#181C26] dark:bg-[#0F1219]">
            <div className="flex items-center justify-between text-[10.5px] font-semibold tracking-[0.04em] text-[#6B7280] dark:text-[#7C8496]">
              <span>IV (128-BIT RANDOM NONCE)</span>
              <span className="font-mono text-[#8E939D] dark:text-[#6F7685]">16 bytes</span>
            </div>
            <div className="mt-1.5 break-all font-mono text-[11.5px] text-[#181A1F] tabular-nums dark:text-[#E5E7EB]">
              0x{envelope.ivHex}
            </div>
          </div>

          {/* 3. RSA-2048 Wrapped DEK */}
          <div className="rounded-[9px] border border-[#ECEEF2] bg-[#F9FAFB] p-3 dark:border-[#181C26] dark:bg-[#0F1219]">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold tracking-[0.04em] text-[#6B7280] dark:text-[#7C8496]">
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                RSA-2048 WRAPPED DEK
              </span>
              <span className="truncate font-mono text-[10.5px] text-[#8E939D] dark:text-[#6F7685]">
                {envelope.wrappedDekAlgo}
              </span>
            </div>
            <div
              className="mt-1.5 truncate font-mono text-[11px] text-[#181A1F] tabular-nums dark:text-[#E5E7EB]"
              title={envelope.wrappedDekHex}
            >
              0x{envelope.wrappedDekHex}
            </div>
          </div>

          {/* 4. HMAC-SHA256 (GSAP shake target on tamper) */}
          <div
            ref={hmacBoxRef}
            className={`rounded-[9px] border p-3 transition-colors duration-200 ${
              envelope.hmacValid
                ? 'border-[#ECEEF2] bg-[#F9FAFB] dark:border-[#181C26] dark:bg-[#0F1219]'
                : 'border-[#FCA5A5] bg-[#FEF2F2] shadow-[0_0_0_3px_rgba(220,38,38,0.08)] dark:border-[#7F1D1D] dark:bg-[#1C0D10] dark:shadow-[0_0_0_3px_rgba(239,68,68,0.16)]'
            }`}
          >
            <div className="flex items-center justify-between text-[10.5px] font-semibold tracking-[0.04em]">
              <span
                className={
                  envelope.hmacValid
                    ? 'text-[#6B7280] dark:text-[#7C8496]'
                    : 'text-[#B91C1C] dark:text-[#F87171]'
                }
              >
                HMAC-SHA256 (ENCRYPT-THEN-MAC)
              </span>
              <span
                className={`font-mono ${
                  envelope.hmacValid
                    ? 'text-[#15803D] dark:text-[#34D399]'
                    : 'text-[#DC2626] dark:text-[#F87171]'
                }`}
              >
                {envelope.hmacValid ? 'MATCH' : 'MISMATCH · BIT 0x004A'}
              </span>
            </div>
            <div className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex items-start justify-between gap-2">
                <span className="shrink-0 text-[#6B7280] dark:text-[#7C8496]">Stored:</span>
                <span className="break-all text-right text-[#181A1F] dark:text-[#E5E7EB]">
                  {envelope.storedHmacHex.slice(0, 40)}...
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="shrink-0 text-[#6B7280] dark:text-[#7C8496]">Computed:</span>
                <span
                  className={`break-all text-right font-semibold ${
                    envelope.hmacValid
                      ? 'text-[#15803D] dark:text-[#34D399]'
                      : 'text-[#DC2626] dark:text-[#F87171]'
                  }`}
                >
                  {envelope.computedHmacHex.slice(0, 40)}...
                </span>
              </div>
            </div>
          </div>

          {/* 5. ElGamal Signature */}
          <div
            className={`rounded-[9px] border p-3 transition-colors duration-200 ${
              envelope.elgamalSig.valid
                ? 'border-[#ECEEF2] bg-[#F9FAFB] dark:border-[#181C26] dark:bg-[#0F1219]'
                : 'border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#1B1409]'
            }`}
          >
            <div className="flex items-center justify-between text-[10.5px] font-semibold tracking-[0.04em] text-[#6B7280] dark:text-[#7C8496]">
              <span>ELGAMAL SIGNATURE</span>
              <span
                className={`font-mono ${
                  envelope.elgamalSig.valid
                    ? 'text-[#15803D] dark:text-[#34D399]'
                    : 'text-[#B45309] dark:text-[#FBBF24]'
                }`}
              >
                {envelope.elgamalSig.valid ? 'VERIFIED' : 'INVALIDATED'}
              </span>
            </div>
            <div className="mt-1.5 space-y-1 font-mono text-[11px] text-[#181A1F] tabular-nums dark:text-[#E5E7EB]">
              <div className="truncate">
                <span className="text-[#8E939D] dark:text-[#6F7685]">r: </span>
                {envelope.elgamalSig.rHex}
              </div>
              <div className="truncate">
                <span className="text-[#8E939D] dark:text-[#6F7685]">s: </span>
                {envelope.elgamalSig.sHex}
              </div>
              <div className="pt-0.5 font-sans text-[11px] text-[#6B7280] dark:text-[#7C8496]">
                Signer CN:{' '}
                <span className="font-medium text-[#181A1F] dark:text-[#F4F5F7]">
                  {envelope.elgamalSig.signerCn}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            {!envelope.tampered ? (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                disabled={busyAction !== null}
                onClick={() => onTamper(envelope.fileId)}
                className="flex items-center justify-center gap-1.5 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2] disabled:opacity-60 dark:border-[#5C1D22] dark:bg-[#230E12] dark:text-[#F87171] dark:hover:bg-[#311318]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Simulate 1-Bit Disk Tamper</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                disabled={busyAction !== null}
                onClick={() => onRestore(envelope.fileId)}
                className="flex items-center justify-center gap-1.5 rounded-[8px] border border-[#D1D5DB] bg-white px-3 py-2 text-[12px] font-semibold text-[#181A1F] transition-colors hover:bg-[#F9FAFB] disabled:opacity-60 dark:border-[#262C38] dark:bg-[#11151E] dark:text-[#F4F5F7] dark:hover:bg-[#191F2C]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Restore Clean Envelope</span>
              </motion.button>
            )}

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              disabled={busyAction !== null}
              onClick={() => onUnseal(envelope.fileId)}
              className="flex items-center justify-center gap-1.5 rounded-[8px] bg-[#1E2025] px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#111317] disabled:opacity-60 dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
            >
              <Unlock className="h-3.5 w-3.5 shrink-0" />
              <span>Verify &amp; Unseal</span>
            </motion.button>
          </div>

          {/* Choreographed Verification & Unseal Pipeline Output */}
          <AnimatePresence>
            {unsealResult && unsealResult.fileId === envelope.fileId && (
              <motion.div
                key={`${unsealResult.fileId}-${unsealResult.timestamp}-${unsealResult.success}`}
                role="status"
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className={`mt-2 rounded-[10px] border p-3 ${
                  unsealResult.success
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] dark:border-[#14532D] dark:bg-[#091C12]'
                    : 'border-[#FECACA] bg-[#FEF2F2] dark:border-[#5C1D22] dark:bg-[#1A0C0F]'
                }`}
              >
                <div className="flex items-center gap-2 text-[12px] font-bold">
                  {unsealResult.success ? (
                    <>
                      <FileCheck2 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                      <span className="text-[#14532D] dark:text-[#6EE7B7]">
                        Envelope Verified &amp; Unsealed
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" />
                      <span className="text-[#991B1B] dark:text-[#FCA5A5]">
                        Decryption Blocked — Integrity Failure
                      </span>
                    </>
                  )}
                </div>

                {unsealResult.errorMessage && (
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#991B1B] dark:text-[#FCA5A5]">
                    {unsealResult.errorMessage}
                  </p>
                )}

                <ul className="mt-2.5 space-y-1.5">
                  {unsealResult.steps.map((step, idx) => (
                    <motion.li
                      key={step.code}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 28,
                        delay: idx * 0.085,
                      }}
                      className="flex items-start justify-between gap-2 text-[11px]"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-[#181A1F] dark:text-[#F4F5F7]">
                        {step.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                        )}
                        <span className="font-mono font-semibold">{step.code}</span>
                      </span>
                      <span className="text-right text-[#4B5563] dark:text-[#A1A7B5]">
                        {step.detail}
                      </span>
                    </motion.li>
                  ))}
                </ul>

                {unsealResult.success && unsealResult.plaintextPreview && (
                  <motion.pre
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.34, duration: 0.25 }}
                    className="mt-3 max-h-[140px] overflow-auto rounded-[8px] border border-[#DCFCE7] bg-white p-2.5 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-[#1F2937] dark:border-[#193B28] dark:bg-[#080B0E] dark:text-[#D1D5DB]"
                  >
                    {unsealResult.plaintextPreview}
                  </motion.pre>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
