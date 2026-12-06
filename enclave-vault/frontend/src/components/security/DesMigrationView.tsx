import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getLegacyDesFiles, upgradeDesFile } from '../../services/vaultApi';
import type { LegacyDesFile } from '../../types/vault';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface DesMigrationViewProps {
  searchQuery: string;
  refreshToken: number;
  onVaultChanged: () => void;
}

export function DesMigrationView({
  searchQuery,
  refreshToken,
  onVaultChanged,
}: DesMigrationViewProps) {
  const [items, setItems] = useState<LegacyDesFile[]>([]);
  const [upgradingId, setUpgradingId] = useState<string | null>(null);
  const [lastUpgraded, setLastUpgraded] = useState<LegacyDesFile | null>(null);

  useEffect(() => {
    let active = true;
    getLegacyDesFiles().then((data) => {
      if (active) setItems(data);
    });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  const handleUpgrade = async (fileId: string) => {
    setUpgradingId(fileId);
    try {
      const upgraded = await upgradeDesFile(fileId);
      setLastUpgraded(upgraded);
      setItems(await getLegacyDesFiles());
      onVaultChanged();
    } finally {
      setUpgradingId(null);
    }
  };

  const pendingCount = items.filter((i) => !i.migrated).length;
  const migratedCount = items.filter((i) => i.migrated).length;
  const q = searchQuery.trim().toLowerCase();
  const visibleItems = q
    ? items.filter(
        (i) =>
          i.fileName.toLowerCase().includes(q) ||
          i.roomCode.toLowerCase().includes(q)
      )
    : items;

  return (
    <div className="space-y-4">
      {/* Entropy & Avalanche Comparison Summary Row */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="rounded-[12px] border border-[#EAECEF] bg-white p-4 dark:border-[#171B24] dark:bg-[#0B0D11]"
        >
          <div className="text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:text-[#6F7685]">
            LEGACY 56-BIT DES REMAINING
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[24px] font-bold tabular-nums text-[#14161A] dark:text-[#F4F5F7]">
              <AnimatedNumber value={pendingCount} />
            </span>
            <span className="text-[12px] text-[#6B7280] dark:text-[#8E95A5]">
              files pending · {migratedCount} upgraded
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30, delay: 0.05 }}
          className="rounded-[12px] border border-[#EAECEF] bg-white p-4 dark:border-[#171B24] dark:bg-[#0B0D11]"
        >
          <div className="text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:text-[#6F7685]">
            SHANNON ENTROPY GAIN
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[16px] font-semibold text-[#DC2626] dark:text-[#F87171]">
              6.14
            </span>
            <span className="text-[#9CA3AF] dark:text-[#5B6273]">→</span>
            <span className="text-[22px] font-bold text-[#15803D] dark:text-[#34D399]">
              <AnimatedNumber value={7.99} decimals={2} />
            </span>
            <span className="font-sans text-[11.5px] text-[#6B7280] dark:text-[#8E95A5]">
              bits / byte
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30, delay: 0.1 }}
          className="rounded-[12px] border border-[#EAECEF] bg-white p-4 dark:border-[#171B24] dark:bg-[#0B0D11]"
        >
          <div className="text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:text-[#6F7685]">
            AVALANCHE DIFFUSION GAIN
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[16px] font-semibold text-[#DC2626] dark:text-[#F87171]">
              31.4%
            </span>
            <span className="text-[#9CA3AF] dark:text-[#5B6273]">→</span>
            <span className="text-[22px] font-bold text-[#15803D] dark:text-[#34D399]">
              <AnimatedNumber value={50.2} decimals={1} suffix="%" />
            </span>
            <span className="font-sans text-[11.5px] text-[#6B7280] dark:text-[#8E95A5]">
              ideal 50%
            </span>
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {lastUpgraded && (
          <motion.div
            key={lastUpgraded.id}
            role="status"
            initial={{ opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-[12px] text-[#14532D] dark:border-[#14532D] dark:bg-[#0B2216] dark:text-[#6EE7B7]"
          >
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              Upgraded <strong>{lastUpgraded.fileName}</strong> to AES-256-CBC + HMAC-SHA256.
            </span>
            <span className="font-mono text-[11.5px] font-semibold tabular-nums">
              Entropy: {lastUpgraded.entropyBitsPerByte} bits/B · Avalanche:{' '}
              {lastUpgraded.avalancheScorePct}%
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legacy DES Files Table */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.12 }}
        className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
      >
        <div className="flex items-center justify-between border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
            <RefreshCw className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
            <span>DES → AES-256 MIGRATION QUEUE ({visibleItems.length})</span>
          </div>
          <span className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
            Re-seals envelope with fresh 256-bit DEK &amp; HMAC-SHA256
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#F1F2F5] text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:border-[#151821] dark:text-[#6F7685]">
                <th className="px-4 py-2.5">DOCUMENT</th>
                <th className="px-3 py-2.5">ROOM</th>
                <th className="px-3 py-2.5">CIPHER</th>
                <th className="px-3 py-2.5">ENTROPY</th>
                <th className="px-3 py-2.5">AVALANCHE</th>
                <th className="px-3 py-2.5">STATUS</th>
                <th className="px-4 py-2.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6] text-[12px] dark:divide-[#151821]">
              {visibleItems.map((item, idx) => (
                <motion.tr
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.035, duration: 0.2 }}
                  className="transition-colors hover:bg-[#FAFAFB] dark:hover:bg-[#0F1219]"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#14161A] dark:text-[#F4F5F7]">
                      {item.fileName}
                    </div>
                    <div className="font-mono text-[10.5px] tabular-nums text-[#8E939D] dark:text-[#6F7685]">
                      {item.sizeKb} KB
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11.5px] text-[#374151] dark:text-[#CBD5E1]">
                    {item.roomCode}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11.5px]">
                    <span
                      className={
                        item.migrated
                          ? 'font-semibold text-[#15803D] dark:text-[#34D399]'
                          : 'font-semibold text-[#DC2626] dark:text-[#F87171]'
                      }
                    >
                      {item.currentCipher}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11.5px] tabular-nums text-[#181A1F] dark:text-[#E5E7EB]">
                    <AnimatedNumber value={item.entropyBitsPerByte} decimals={2} suffix=" bits/B" />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11.5px] tabular-nums text-[#181A1F] dark:text-[#E5E7EB]">
                    <AnimatedNumber value={item.avalancheScorePct} decimals={1} suffix="%" />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    {item.migrated ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#15803D] dark:text-[#34D399]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        AES-256 Migrated
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Legacy DES Risk
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {!item.migrated ? (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.95 }}
                        disabled={upgradingId === item.id}
                        onClick={() => handleUpgrade(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#1E2025] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#111317] disabled:opacity-50 dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        <span>
                          {upgradingId === item.id ? 'Upgrading...' : 'Upgrade to AES-256'}
                        </span>
                      </motion.button>
                    ) : (
                      <span className="font-mono text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                        Completed
                      </span>
                    )}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.section>
    </div>
  );
}
