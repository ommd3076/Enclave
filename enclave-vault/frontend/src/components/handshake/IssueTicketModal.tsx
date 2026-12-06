import { useEffect, useState, type FormEvent } from 'react';
import { Ticket, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { issueTicket } from '../../services/vaultApi';
import type { DealRoom, KerberosTicket } from '../../types/vault';
import { PremiumDropdown, type DropdownOption } from '../ui/PremiumDropdown';

interface IssueTicketModalProps {
  open: boolean;
  rooms: DealRoom[];
  defaultRoomId: string;
  onClose: () => void;
  onIssued: (ticket: KerberosTicket) => void;
}

const TTL_OPTIONS: DropdownOption[] = [
  { value: '1', label: '1 Hour', description: 'Short-lived inspection window' },
  { value: '4', label: '4 Hours', description: 'Standard counsel review' },
  { value: '24', label: '24 Hours', description: 'Full-day diligence pass' },
  { value: '72', label: '72 Hours', description: 'Extended syndicate session' },
];

export function IssueTicketModal({
  open,
  rooms,
  defaultRoomId,
  onClose,
  onIssued,
}: IssueTicketModalProps) {
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [roomId, setRoomId] = useState(defaultRoomId || rooms[0]?.id || 'room-04');
  const [ttlHours, setTtlHours] = useState(4);
  const [maxDownloads, setMaxDownloads] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultRoomId) setRoomId(defaultRoomId);
  }, [defaultRoomId, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const roomOptions: DropdownOption[] = rooms.map((room) => ({
    value: room.id,
    label: `${room.code} — ${room.name}`,
    badge: `${room.activeTickets} active`,
  }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!guestName.trim()) {
      setError('Please enter the guest recipient name.');
      return;
    }
    if (!guestEmail.trim() || !guestEmail.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await issueTicket({
        guestName,
        guestEmail,
        roomId,
        ttlHours,
        maxDownloads,
      });
      setGuestName('');
      setGuestEmail('');
      onIssued(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="issue-ticket-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px] dark:bg-black/75"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="w-full max-w-[440px] overflow-visible rounded-[14px] border border-[#EAECEF] bg-white shadow-2xl dark:border-[#222630] dark:bg-[#0D1016] dark:shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between rounded-t-[14px] border-b border-[#F1F2F5] bg-[#FAFAFB] px-5 py-3.5 dark:border-[#181C26] dark:bg-[#090B0F]">
              <div className="flex items-center gap-2">
                <Ticket className="h-4 w-4 text-[#181A1F] dark:text-[#F4F5F7]" />
                <h2
                  id="issue-ticket-title"
                  className="text-[14px] font-bold text-[#14161A] dark:text-[#F4F5F7]"
                >
                  Issue Kerberos Access Ticket
                </h2>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                aria-label="Close issue ticket modal"
                className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#6B7280] hover:bg-[#EFEFF3] hover:text-[#14161A] dark:text-[#8E95A5] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
              <div>
                <label
                  htmlFor="ticket-guest-name"
                  className="block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]"
                >
                  Guest Name
                </label>
                <input
                  id="ticket-guest-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Jordan Mercer"
                  className="mt-1 h-9 w-full rounded-[8px] border border-[#E2E4EA] bg-white px-3 text-[12.5px] text-[#14161A] placeholder:text-[#9CA3AF] focus:border-[#1E2025] focus:outline-none dark:border-[#1E232E] dark:bg-[#090B0F] dark:text-[#F4F5F7] dark:placeholder:text-[#5B6273] dark:focus:border-[#4B5563]"
                />
              </div>

              <div>
                <label
                  htmlFor="ticket-guest-email"
                  className="block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]"
                >
                  Guest Email
                </label>
                <input
                  id="ticket-guest-email"
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="j.mercer@counsel.com"
                  className="mt-1 h-9 w-full rounded-[8px] border border-[#E2E4EA] bg-white px-3 text-[12.5px] text-[#14161A] placeholder:text-[#9CA3AF] focus:border-[#1E2025] focus:outline-none dark:border-[#1E232E] dark:bg-[#090B0F] dark:text-[#F4F5F7] dark:placeholder:text-[#5B6273] dark:focus:border-[#4B5563]"
                />
              </div>

              <div>
                <span className="mb-1 block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]">
                  Target Deal Room
                </span>
                <PremiumDropdown
                  ariaLabel="Target Deal Room"
                  value={roomId}
                  options={roomOptions}
                  onChange={setRoomId}
                  size="md"
                  align="left"
                  fullWidth
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1 block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]">
                    Session TTL
                  </span>
                  <PremiumDropdown
                    ariaLabel="Session TTL"
                    value={String(ttlHours)}
                    options={TTL_OPTIONS}
                    onChange={(v) => setTtlHours(Number(v))}
                    size="md"
                    align="left"
                    fullWidth
                  />
                </div>

                <div>
                  <label
                    htmlFor="ticket-downloads"
                    className="block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]"
                  >
                    Download Quota
                  </label>
                  <input
                    id="ticket-downloads"
                    type="number"
                    min={1}
                    max={25}
                    value={maxDownloads}
                    onChange={(e) => setMaxDownloads(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-[8px] border border-[#E2E4EA] bg-white px-3 font-mono text-[12.5px] tabular-nums text-[#14161A] focus:border-[#1E2025] focus:outline-none dark:border-[#1E232E] dark:bg-[#090B0F] dark:text-[#F4F5F7] dark:focus:border-[#4B5563]"
                  />
                </div>
              </div>

              {error && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#B91C1C] dark:border-[#5C1D22] dark:bg-[#230E12] dark:text-[#FCA5A5]"
                >
                  {error}
                </motion.div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 rounded-[8px] border border-[#E6E8EC] bg-white px-4 text-[12px] font-semibold text-[#4B5563] hover:bg-[#F9FAFB] dark:border-[#1E232E] dark:bg-[#0F1219] dark:text-[#CBD5E1] dark:hover:bg-[#171C26]"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  disabled={submitting}
                  className="h-9 rounded-[8px] bg-[#1E2025] px-4 text-[12px] font-semibold text-white hover:bg-[#111317] disabled:opacity-60 dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
                >
                  {submitting ? 'Issuing...' : 'Issue Kerberos Ticket'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
