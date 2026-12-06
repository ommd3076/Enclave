import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { FileLock2, Lock, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { sealFile } from '../../services/vaultApi';
import type { DealRoom, KeyExchangeMethod, VaultFile } from '../../types/vault';
import { PremiumDropdown, type DropdownOption } from '../ui/PremiumDropdown';

interface SealFileModalProps {
  open: boolean;
  rooms: DealRoom[];
  defaultRoomId: string;
  onClose: () => void;
  onSealed: (file: VaultFile) => void;
}

const SAMPLE_DOCS = [
  { name: 'SeriesA_SideLetter_v4.pdf', sizeKb: 684 },
  { name: 'Closing_Wire_Instructions.docx', sizeKb: 312 },
  { name: 'Patent_Claims_ExhibitC.pdf', sizeKb: 1840 },
];

export function SealFileModal({
  open,
  rooms,
  defaultRoomId,
  onClose,
  onSealed,
}: SealFileModalProps) {
  const [fileName, setFileName] = useState('');
  const [fileSizeKb, setFileSizeKb] = useState(640);
  const [roomId, setRoomId] = useState(defaultRoomId || rooms[0]?.id || 'room-04');
  const [keyExchange, setKeyExchange] = useState<KeyExchangeMethod>('RSA-2048 Wrap');
  const [useRsaPrng, setUseRsaPrng] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultRoomId) {
      setRoomId(defaultRoomId);
    }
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
    description: room.cipherPolicy,
    badge: `${room.fileCount} files`,
  }));

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setFileSizeKb(Math.max(12, Math.round(file.size / 1024)));
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fileName.trim()) {
      setError('Select a document file or pick a sample document before sealing.');
      return;
    }

    setSubmitting(true);
    try {
      const sealed = await sealFile({
        fileName,
        sizeKb: fileSizeKb,
        roomId,
        keyExchange,
        useRsaPrng,
      });
      setFileName('');
      onSealed(sealed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to seal file.');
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
          aria-labelledby="seal-file-title"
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
            className="w-full max-w-[480px] overflow-visible rounded-[14px] border border-[#EAECEF] bg-white shadow-2xl dark:border-[#222630] dark:bg-[#0D1016] dark:shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between rounded-t-[14px] border-b border-[#F1F2F5] bg-[#FAFAFB] px-5 py-3.5 dark:border-[#181C26] dark:bg-[#090B0F]">
              <div className="flex items-center gap-2">
                <FileLock2 className="h-4 w-4 text-[#181A1F] dark:text-[#F4F5F7]" />
                <h2
                  id="seal-file-title"
                  className="text-[14px] font-bold text-[#14161A] dark:text-[#F4F5F7]"
                >
                  Seal Document into .evlt Envelope
                </h2>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                aria-label="Close seal file modal"
                className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#6B7280] hover:bg-[#EFEFF3] hover:text-[#14161A] dark:text-[#8E95A5] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {/* File Picker Dropzone */}
              <div>
                <label
                  htmlFor="seal-file-input"
                  className="block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]"
                >
                  Select Plaintext Document
                </label>
                <div className="mt-1.5 rounded-[10px] border border-dashed border-[#D1D5DB] bg-[#FAFAFB] p-3.5 text-center transition-colors hover:border-[#9CA3AF] dark:border-[#272D3B] dark:bg-[#090B0F] dark:hover:border-[#3D465A]">
                  <Upload className="mx-auto h-5 w-5 text-[#6B7280] dark:text-[#7C8496]" />
                  <div className="mt-1.5 text-[12px] font-medium text-[#374151] dark:text-[#A1A7B5]">
                    {fileName ? (
                      <span className="font-mono font-semibold text-[#14161A] dark:text-[#F4F5F7]">
                        {fileName} ({fileSizeKb} KB)
                      </span>
                    ) : (
                      'Choose a file from disk or select a closing schedule below'
                    )}
                  </div>
                  <input
                    id="seal-file-input"
                    type="file"
                    onChange={handleFileChange}
                    className="mt-2 block w-full text-[11.5px] text-[#6B7280] file:mr-3 file:rounded-[6px] file:border file:border-[#D1D5DB] file:bg-white file:px-2.5 file:py-1 file:text-[11.5px] file:font-semibold file:text-[#181A1F] hover:file:bg-[#F3F4F6] dark:text-[#8E95A5] dark:file:border-[#272D3B] dark:file:bg-[#121620] dark:file:text-[#F4F5F7] dark:hover:file:bg-[#1A202E]"
                  />
                </div>

                {/* Quick-pick realistic sample documents */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] text-[#8E939D] dark:text-[#6F7685]">
                    Quick attach:
                  </span>
                  {SAMPLE_DOCS.map((doc) => (
                    <motion.button
                      key={doc.name}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setFileName(doc.name);
                        setFileSizeKb(doc.sizeKb);
                        setError(null);
                      }}
                      className={`rounded-[6px] border px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                        fileName === doc.name
                          ? 'border-[#1E2025] bg-[#1E2025] text-white dark:border-[#F4F5F7] dark:bg-[#F4F5F7] dark:text-[#08090C]'
                          : 'border-[#E6E8EC] bg-white text-[#4B5563] hover:border-[#1E2025] hover:text-[#14161A] dark:border-[#1E232E] dark:bg-[#0F1219] dark:text-[#A1A7B5] dark:hover:border-[#3A4254] dark:hover:text-[#F4F5F7]'
                      }`}
                    >
                      {doc.name}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Deal Room Custom Spring Dropdown */}
              <div>
                <span className="mb-1 block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]">
                  Deal Room
                </span>
                <PremiumDropdown
                  ariaLabel="Deal Room"
                  value={roomId}
                  options={roomOptions}
                  onChange={setRoomId}
                  size="md"
                  align="left"
                  fullWidth
                />
              </div>

              {/* Key Exchange Selector */}
              <div>
                <span className="block text-[11.5px] font-semibold text-[#374151] dark:text-[#CBD5E1]">
                  Key Exchange Protocol
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(['RSA-2048 Wrap', 'Auth DH'] as const).map((method) => {
                    const selected = keyExchange === method;
                    return (
                      <motion.button
                        key={method}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setKeyExchange(method)}
                        className={`rounded-[9px] border px-3 py-2 text-left transition-colors ${
                          selected
                            ? 'border-[#1E2025] bg-[#1E2025] text-white dark:border-[#F4F5F7] dark:bg-[#F4F5F7] dark:text-[#08090C]'
                            : 'border-[#E6E8EC] bg-[#FAFAFB] text-[#374151] hover:bg-[#F3F4F6] dark:border-[#1E232E] dark:bg-[#090B0F] dark:text-[#CBD5E1] dark:hover:bg-[#121620]'
                        }`}
                      >
                        <div className="text-[12px] font-semibold">{method}</div>
                        <div
                          className={`mt-0.5 text-[10.5px] ${
                            selected
                              ? 'text-[#D1D5DB] dark:text-[#4B5563]'
                              : 'text-[#8E939D] dark:text-[#6F7685]'
                          }`}
                        >
                          {method === 'RSA-2048 Wrap'
                            ? 'RSA-OAEP DEK wrap + AES-256'
                            : 'X.509 ElGamal DH + AES-256'}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Optional RSA-PRNG Spring Switch */}
              <div className="flex items-center justify-between rounded-[9px] border border-[#ECEEF2] bg-[#FAFAFB] px-3.5 py-2.5 dark:border-[#181C26] dark:bg-[#090B0F]">
                <div>
                  <div className="text-[12px] font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                    Enable RSA-PRNG Entropy Seeding
                  </div>
                  <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                    Derives 128-bit IV &amp; 256-bit DEK via Blum-Micali RSA-PRNG
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={useRsaPrng}
                  aria-label="Enable RSA-PRNG Entropy Seeding"
                  onClick={() => setUseRsaPrng((prev) => !prev)}
                  className={`relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    useRsaPrng
                      ? 'justify-end bg-[#1E2025] dark:bg-[#F4F5F7]'
                      : 'justify-start bg-[#D1D5DB] dark:bg-[#272D3B]'
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 550, damping: 30 }}
                    className={`h-3.5 w-3.5 rounded-full shadow-sm ${
                      useRsaPrng ? 'bg-white dark:bg-[#08090C]' : 'bg-white dark:bg-[#9CA3AF]'
                    }`}
                  />
                </button>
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

              <div className="flex items-center justify-end gap-2 pt-1">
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
                  className="flex h-9 items-center gap-1.5 rounded-[8px] bg-[#1E2025] px-4 text-[12px] font-semibold text-white hover:bg-[#111317] disabled:opacity-60 dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Sealing...' : 'Seal & Sign .evlt'}</span>
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
