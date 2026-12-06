import { useEffect, useState } from 'react';
import { FileClock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { getAuditLogs } from '../../services/vaultApi';
import type { AuditLogEntry } from '../../types/vault';

interface AuditLedgerViewProps {
  searchQuery: string;
  refreshToken: number;
}

type LogFilter = 'all' | 'blocked' | 'envelopes' | 'tickets' | 'pki';

export function AuditLedgerView({ searchQuery, refreshToken }: AuditLedgerViewProps) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [filter, setFilter] = useState<LogFilter>('all');

  useEffect(() => {
    let active = true;
    getAuditLogs().then((data) => {
      if (active) setLogs(data);
    });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  const q = searchQuery.trim().toLowerCase();
  const visibleLogs = logs.filter((entry) => {
    const matchesCategory =
      filter === 'all' ||
      (filter === 'blocked' && entry.outcome === 'Blocked') ||
      (filter === 'envelopes' && (entry.eventType === 'SEAL' || entry.eventType === 'UNSEAL')) ||
      (filter === 'tickets' &&
        (entry.eventType === 'TICKET_ISSUED' || entry.eventType === 'TICKET_REVOKED')) ||
      (filter === 'pki' &&
        (entry.eventType === 'PKI_VERIFY' || entry.eventType === 'DES_UPGRADE'));

    const matchesQuery =
      !q ||
      entry.id.toLowerCase().includes(q) ||
      entry.target.toLowerCase().includes(q) ||
      entry.actor.toLowerCase().includes(q) ||
      entry.roomCode.toLowerCase().includes(q) ||
      entry.detail.toLowerCase().includes(q);

    return matchesCategory && matchesQuery;
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
      aria-label="Audit Ledger"
      className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
          <FileClock className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
          <span>IMMUTABLE AUDIT LEDGER ({visibleLogs.length})</span>
        </div>

        <div className="flex flex-wrap items-center rounded-[8px] border border-[#E6E8EC] bg-white p-0.5 dark:border-[#1B1F2A] dark:bg-[#0B0D11]">
          {(
            [
              ['all', 'All Events'],
              ['blocked', 'Blocked Threats'],
              ['envelopes', 'Seal / Unseal'],
              ['tickets', 'Tickets'],
              ['pki', 'PKI & Migration'],
            ] as const
          ).map(([id, label]) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`relative whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-white dark:text-[#08090C]'
                    : 'text-[#6B7280] hover:text-[#14161A] dark:text-[#8E95A5] dark:hover:text-[#F4F5F7]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="audit-filter-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-[6px] bg-[#1E2025] dark:bg-[#F4F5F7]"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#F1F2F5] text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:border-[#151821] dark:text-[#6F7685]">
              <th className="px-4 py-2.5">TIMESTAMP</th>
              <th className="px-3 py-2.5">EVENT</th>
              <th className="px-3 py-2.5">ACTOR</th>
              <th className="px-3 py-2.5">ROOM</th>
              <th className="px-3 py-2.5">TARGET &amp; DETAIL</th>
              <th className="px-3 py-2.5">PROOF HASH</th>
              <th className="px-4 py-2.5 text-right">OUTCOME</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6] text-[12px] dark:divide-[#151821]">
            {visibleLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#8E939D] dark:text-[#6F7685]">
                  No audit events match this filter.
                </td>
              </tr>
            ) : (
              visibleLogs.map((log, idx) => (
                <motion.tr
                  key={log.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.025, duration: 0.2 }}
                  className="transition-colors hover:bg-[#FAFAFB] dark:hover:bg-[#0F1219]"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-[#6B7280] dark:text-[#8E95A5]">
                    <div>{log.timestamp}</div>
                    <div className="text-[10px] text-[#9CA3AF] dark:text-[#5B6273]">{log.id}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                    {log.eventType}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-medium text-[#374151] dark:text-[#CBD5E1]">
                    {log.actor}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-[#4B5563] dark:text-[#A1A7B5]">
                    {log.roomCode}
                  </td>
                  <td className="max-w-[340px] px-3 py-3">
                    <div className="truncate font-semibold text-[#14161A] dark:text-[#F4F5F7]">
                      {log.target}
                    </div>
                    <div className="leading-snug text-[11px] text-[#6B7280] dark:text-[#8E95A5]">
                      {log.detail}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-[#6B7280] dark:text-[#7C8496]">
                    {log.proofHash}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <span
                      className={`inline-flex items-center gap-1 text-[11.5px] font-semibold ${
                        log.outcome === 'Blocked'
                          ? 'text-[#DC2626] dark:text-[#F87171]'
                          : 'text-[#15803D] dark:text-[#34D399]'
                      }`}
                    >
                      {log.outcome === 'Blocked' ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {log.outcome}
                    </span>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}
