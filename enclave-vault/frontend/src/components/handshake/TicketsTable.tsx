import { useState } from 'react';
import { Ban, Plus, Ticket } from 'lucide-react';
import { motion } from 'motion/react';
import type { KerberosTicket, TicketStatus } from '../../types/vault';

interface TicketsTableProps {
  tickets: KerberosTicket[];
  searchQuery: string;
  revokingId: string | null;
  onRevoke: (ticketId: string) => void;
  onOpenIssueModal: () => void;
}

export function TicketsTable({
  tickets,
  searchQuery,
  revokingId,
  onRevoke,
  onOpenIssueModal,
}: TicketsTableProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | TicketStatus>('All');

  const q = searchQuery.trim().toLowerCase();
  const visibleTickets = tickets.filter((t) => {
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    const matchesQuery =
      !q ||
      t.id.toLowerCase().includes(q) ||
      t.guestName.toLowerCase().includes(q) ||
      t.guestEmail.toLowerCase().includes(q) ||
      t.roomCode.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.08 }}
      aria-label="Kerberos Access Tickets"
      className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
          <Ticket className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
          <span>KERBEROS ACCESS TICKETS ({visibleTickets.length})</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-[8px] border border-[#E6E8EC] bg-white p-0.5 dark:border-[#1B1F27] dark:bg-[#0E1117]">
            {(['All', 'Active', 'Revoked'] as const).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`relative rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'text-white dark:text-[#08090C]'
                      : 'text-[#6B7280] hover:text-[#14161A] dark:text-[#8A92A3] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="tickets-status-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-[6px] bg-[#1E2025] dark:bg-[#F4F5F7]"
                    />
                  )}
                  <span className="relative z-10">{status}</span>
                </button>
              );
            })}
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenIssueModal}
            className="flex h-[30px] items-center gap-1.5 rounded-[8px] bg-[#1E2025] px-3 text-[12px] font-medium text-white whitespace-nowrap transition-colors hover:bg-[#111317] dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Issue Ticket</span>
          </motion.button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#F1F2F5] text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:border-[#151821] dark:text-[#666E7F]">
              <th className="px-4 py-2.5">TICKET ID</th>
              <th className="px-3 py-2.5">GUEST</th>
              <th className="px-3 py-2.5">ROOM</th>
              <th className="px-3 py-2.5">TTL</th>
              <th className="px-3 py-2.5">DOWNLOADS</th>
              <th className="px-3 py-2.5">STATUS</th>
              <th className="px-4 py-2.5 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6] text-[12px] dark:divide-[#151821]">
            {visibleTickets.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#8E939D] dark:text-[#6F7685]">
                  No Kerberos access tickets match the current filter.
                </td>
              </tr>
            ) : (
              visibleTickets.map((ticket, idx) => (
                <motion.tr
                  key={ticket.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03, duration: 0.2 }}
                  className="hover:bg-[#FAFAFB] transition-colors dark:hover:bg-[#0F1219]"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-[#14161A] whitespace-nowrap dark:text-[#F4F5F7]">
                    {ticket.id}
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                      {ticket.guestName}
                    </div>
                    <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                      {ticket.guestEmail}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11.5px] font-medium text-[#374151] whitespace-nowrap dark:text-[#CBD5E1]">
                    {ticket.roomCode}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11.5px] text-[#374151] tabular-nums whitespace-nowrap dark:text-[#CBD5E1]">
                    {ticket.ttlRemaining}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11.5px] text-[#374151] tabular-nums whitespace-nowrap dark:text-[#CBD5E1]">
                    {ticket.downloadsUsed} / {ticket.maxDownloads}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold ${
                        ticket.status === 'Active'
                          ? 'text-[#15803D] dark:text-[#34D399]'
                          : 'text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          ticket.status === 'Active'
                            ? 'bg-[#16A34A] dark:bg-[#34D399]'
                            : 'bg-[#DC2626] dark:bg-[#F87171]'
                        }`}
                      />
                      {ticket.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {ticket.status === 'Active' ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        disabled={revokingId === ticket.id}
                        onClick={() => onRevoke(ticket.id)}
                        aria-label={`Revoke ticket ${ticket.id} for ${ticket.guestName}`}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2] disabled:opacity-50 dark:border-[#5C1D22] dark:bg-[#230E12] dark:text-[#F87171] dark:hover:bg-[#311318]"
                      >
                        <Ban className="h-3 w-3" />
                        <span>Revoke</span>
                      </motion.button>
                    ) : (
                      <span className="font-mono text-[11px] text-[#9CA3AF] dark:text-[#666E7F]">
                        Invalidated
                      </span>
                    )}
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
