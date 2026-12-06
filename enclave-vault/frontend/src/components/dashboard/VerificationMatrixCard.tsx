import { ArrowUpRight, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import type { VerificationMatrixRow } from '../../types/vault';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface VerificationMatrixCardProps {
  passRate: number;
  deltaPct: string;
  counts: {
    enc: number;
    hmac: number;
    sigX509: number;
    hmacFailures: number;
  };
  matrix: VerificationMatrixRow[];
  onInspectRoom: (roomCode: string) => void;
  onInspectPki: () => void;
}

const COLUMNS: { key: 'enc' | 'hmac' | 'sig' | 'x509'; label: string }[] = [
  { key: 'enc', label: 'ENC' },
  { key: 'hmac', label: 'HMAC' },
  { key: 'sig', label: 'SIG' },
  { key: 'x509', label: 'X.509' },
];

export function VerificationMatrixCard({
  passRate,
  deltaPct,
  counts,
  matrix,
  onInspectRoom,
  onInspectPki,
}: VerificationMatrixCardProps) {
  const isHealthy = counts.hmacFailures === 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.18 }}
      className="rounded-[12px] border border-[#EAECEF] bg-white p-4 transition-shadow hover:shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-[#171B24] dark:bg-[#0B0D11] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.6)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
          <span>VERIFICATION MATRIX</span>
        </div>
        <motion.button
          type="button"
          whileHover={{ x: 1, y: -1 }}
          whileTap={{ scale: 0.92 }}
          onClick={onInspectPki}
          aria-label="Open X.509 PKI Verification"
          className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#EAECEF] bg-white text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#14161A] dark:border-[#1D222D] dark:bg-[#10131A] dark:text-[#8A92A3] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </motion.button>
      </div>

      {/* Headline Pass Rate */}
      <div className="mt-2.5 flex items-center gap-2">
        <span className="text-[24px] font-bold tracking-tight text-[#14161A] tabular-nums dark:text-[#F4F5F7]">
          <AnimatedNumber
            value={passRate}
            decimals={passRate % 1 === 0 ? 0 : 1}
            suffix="%"
          />
        </span>
        <span
          className={`inline-flex items-center gap-0.5 rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
            isHealthy
              ? 'bg-[#ECFDF3] text-[#15803D] dark:bg-[#0D2818] dark:text-[#34D399]'
              : 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1215] dark:text-[#F87171]'
          }`}
        >
          {isHealthy ? (
            <TrendingUp className="h-3 w-3" />
          ) : (
            <TrendingDown className="h-3 w-3" />
          )}
          {deltaPct}
        </span>
        <span className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">Integrity</span>
      </div>

      {/* 3 Compact Summary Rows */}
      <div className="mt-2.5 space-y-1.5 text-[11.5px]">
        <div className="flex items-center justify-between">
          <span className="text-[#8E939D] dark:text-[#6F7685]">ENC (AES-256) :</span>
          <span className="flex items-center gap-1.5 font-mono font-medium text-[#181A1F] tabular-nums dark:text-[#E5E7EB]">
            {counts.enc} envelopes
            <span className="h-2 w-2 rounded-full bg-[#16A34A] dark:bg-[#34D399]" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#8E939D] dark:text-[#6F7685]">HMAC-SHA256 :</span>
          <span className="flex items-center gap-1.5 font-mono font-medium text-[#181A1F] tabular-nums dark:text-[#E5E7EB]">
            {counts.hmac}/{counts.enc} valid
            <span
              className={`h-2 w-2 rounded-full ${
                counts.hmacFailures > 0 ? 'bg-[#E54D2E]' : 'bg-[#16A34A] dark:bg-[#34D399]'
              }`}
              aria-hidden="true"
            />
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#8E939D] dark:text-[#6F7685]">SIG + X.509 Chain :</span>
          <span className="flex items-center gap-1.5 font-mono font-medium text-[#181A1F] tabular-nums dark:text-[#E5E7EB]">
            {counts.sigX509} verified
            <span className="h-2 w-2 rounded-full bg-[#16A34A] dark:bg-[#34D399]" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* 4-column Verification Heatmap Grid with staggered spring wave */}
      <div className="mt-3.5 pt-2.5 border-t border-[#F2F3F6] dark:border-[#151821]">
        <div className="grid grid-cols-[64px_repeat(4,minmax(0,1fr))] items-center gap-1.5">
          <div />
          {COLUMNS.map((col) => (
            <div
              key={col.key}
              className="text-center text-[10px] font-semibold tracking-wider text-[#8E939D] dark:text-[#6F7685]"
            >
              {col.label}
            </div>
          ))}

          {matrix.map((row, rowIdx) => (
            <div key={row.roomCode} className="contents">
              <button
                type="button"
                onClick={() => onInspectRoom(row.roomCode)}
                className="text-left font-mono text-[10.5px] font-medium text-[#6B7280] hover:text-[#14161A] truncate dark:text-[#8A92A3] dark:hover:text-[#F4F5F7]"
              >
                {row.roomCode}
              </button>
              {COLUMNS.map((col, colIdx) => {
                const cell = row[col.key];
                const isFail = cell.status === 'fail';
                const isWarn = cell.status === 'warn';
                const isHighlight = rowIdx === 0 && colIdx === 1 && !isFail;

                let cellStyle =
                  'bg-[#E7E9EE] text-[#4B5563] dark:bg-[#141821] dark:text-[#8A92A3]';
                if (isFail) {
                  cellStyle = 'bg-[#DC2626] text-white shadow-[0_0_0_2px_rgba(220,38,38,0.25)]';
                } else if (isWarn) {
                  cellStyle = 'bg-[#F59E0B] text-white dark:text-[#08090C]';
                } else if (
                  isHighlight ||
                  (rowIdx === 0 && colIdx === 0) ||
                  (rowIdx === 2 && colIdx === 3)
                ) {
                  cellStyle = 'bg-[#22252A] text-white dark:bg-[#E5E7EB] dark:text-[#08090C]';
                } else if ((rowIdx + colIdx) % 2 === 0) {
                  cellStyle = 'bg-[#A6ACB8] text-white dark:bg-[#2B3242] dark:text-[#E5E7EB]';
                }

                return (
                  <motion.button
                    key={col.key}
                    type="button"
                    initial={{ opacity: 0, scale: 0.78 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 26,
                      delay: 0.16 + (rowIdx * 4 + colIdx) * 0.025,
                    }}
                    whileHover={{ scale: 1.07, y: -1 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onInspectRoom(row.roomCode)}
                    title={`${row.roomCode} ${col.label}: ${cell.passed}/${cell.total} verified`}
                    className={`flex h-7 items-center justify-center rounded-[6px] font-mono text-[10px] font-semibold tabular-nums transition-colors ${cellStyle}`}
                  >
                    {isFail ? 'FAIL' : `${cell.passed}/${cell.total}`}
                  </motion.button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
