import { useEffect, useState } from 'react';
import {
  FileLock2,
  FolderLock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  getEnvelope,
  getRoomFiles,
  restoreFile,
  tamperFile,
  unsealFile,
} from '../../services/vaultApi';
import type {
  DealRoom,
  EnvelopeDetail,
  UnsealResult,
  VaultFile,
} from '../../types/vault';
import { EnvelopeInspector } from './EnvelopeInspector';

interface DealRoomsViewProps {
  rooms: DealRoom[];
  activeRoomId: string;
  searchQuery: string;
  refreshToken: number;
  onSelectRoom: (roomId: string) => void;
  onOpenSealModal: (defaultRoomId: string) => void;
  onVaultChanged: () => void;
}

export function DealRoomsView({
  rooms,
  activeRoomId,
  searchQuery,
  refreshToken,
  onSelectRoom,
  onOpenSealModal,
  onVaultChanged,
}: DealRoomsViewProps) {
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [envelope, setEnvelope] = useState<EnvelopeDetail | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [loadingEnvelope, setLoadingEnvelope] = useState(false);
  const [busyAction, setBusyAction] = useState<'tamper' | 'restore' | 'unseal' | null>(
    null
  );
  const [unsealResult, setUnsealResult] = useState<UnsealResult | null>(null);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];

  useEffect(() => {
    let active = true;
    async function loadFiles() {
      if (!activeRoom) return;
      setLoadingFiles(true);
      const roomFiles = await getRoomFiles(activeRoom.id);
      if (!active) return;
      setFiles(roomFiles);
      setLoadingFiles(false);
      setSelectedFileId((prev) =>
        prev && roomFiles.some((f) => f.id === prev)
          ? prev
          : roomFiles[0]?.id ?? null
      );
    }
    loadFiles();
    return () => {
      active = false;
    };
  }, [activeRoom?.id, refreshToken]);

  useEffect(() => {
    let active = true;
    async function loadEnvelope() {
      if (!selectedFileId) {
        setEnvelope(null);
        return;
      }
      setLoadingEnvelope(true);
      const env = await getEnvelope(selectedFileId);
      if (!active) return;
      setEnvelope(env);
      setLoadingEnvelope(false);
    }
    loadEnvelope();
    return () => {
      active = false;
    };
  }, [selectedFileId, refreshToken]);

  const handleTamper = async (fileId: string) => {
    setBusyAction('tamper');
    try {
      const updated = await tamperFile(fileId);
      setEnvelope(updated);
      setUnsealResult(null);
      if (activeRoom) {
        setFiles(await getRoomFiles(activeRoom.id));
      }
      onVaultChanged();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async (fileId: string) => {
    setBusyAction('restore');
    try {
      const updated = await restoreFile(fileId);
      setEnvelope(updated);
      setUnsealResult(null);
      if (activeRoom) {
        setFiles(await getRoomFiles(activeRoom.id));
      }
      onVaultChanged();
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnseal = async (fileId: string) => {
    setBusyAction('unseal');
    try {
      const result = await unsealFile(fileId);
      setUnsealResult(result);
      onVaultChanged();
    } finally {
      setBusyAction(null);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visibleFiles = q
    ? files.filter(
        (f) =>
          f.fileName.toLowerCase().includes(q) ||
          f.sha256.toLowerCase().includes(q) ||
          f.cipher.toLowerCase().includes(q)
      )
    : files;

  return (
    <div className="space-y-3.5">
      {/* Room Header Card with gliding room switcher pill */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="rounded-[12px] border border-[#EAECEF] bg-white p-4 dark:border-[#171B24] dark:bg-[#0B0D11]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FolderLock className="h-4 w-4 text-[#4B5563] dark:text-[#8A92A3]" />
              <h1 className="text-[16px] font-bold tracking-tight text-[#14161A] dark:text-[#F4F5F7]">
                {activeRoom ? `${activeRoom.name} [${activeRoom.code}]` : 'DEAL ROOMS'}
              </h1>
            </div>
            {activeRoom && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[#6B7280] dark:text-[#7C8496]">
                <span>Custodian: {activeRoom.custodian}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11.5px] text-[#4B5563] dark:text-[#A1A7B5]">
                  {activeRoom.cipherPolicy}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeRoom.classification}</span>
              </div>
            )}
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => activeRoom && onOpenSealModal(activeRoom.id)}
            className="flex h-8 items-center gap-1.5 rounded-[8px] bg-[#1E2025] px-3.5 text-[12px] font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#111317] dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Seal File to {activeRoom?.code}</span>
          </motion.button>
        </div>

        {/* Room Switcher Segmented Tabs with shared layoutId glide */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[#F1F2F5] pt-3 dark:border-[#151821]">
          {rooms.map((room) => {
            const isSelected = room.id === activeRoom?.id;
            return (
              <motion.button
                key={room.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  onSelectRoom(room.id);
                  setUnsealResult(null);
                }}
                className={`relative flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[12px] transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'border-[#1E2025] font-semibold text-white dark:border-[#F4F5F7] dark:text-[#08090C]'
                    : 'border-[#EAECEF] bg-[#FAFAFB] font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#14161A] dark:border-[#1A1E28] dark:bg-[#10131A] dark:text-[#A1A7B5] dark:hover:bg-[#171B25] dark:hover:text-[#F4F5F7]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="deal-room-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-[7px] bg-[#1E2025] dark:bg-[#F4F5F7]"
                  />
                )}
                <span className="relative z-10 font-mono text-[11px]">{room.code}</span>
                <span className="relative z-10">{room.name.split(' ')[0]}</span>
                <span
                  className={`relative z-10 font-mono text-[10.5px] tabular-nums ${
                    isSelected
                      ? 'text-[#D1D5DB] dark:text-[#374151]'
                      : 'text-[#8E939D] dark:text-[#6F7685]'
                  }`}
                >
                  ({room.fileCount})
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* 2-Column Split */}
      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-12 items-start">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.06 }}
          className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11] xl:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
              <FileLock2 className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
              <span>SEALED .EVLT FILES ({visibleFiles.length})</span>
            </div>
            <span className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
              Select a row to inspect cryptographic envelope
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#F1F2F5] text-[10px] font-semibold tracking-[0.04em] text-[#8E939D] dark:border-[#151821] dark:text-[#666E7F]">
                  <th className="py-2.5 pr-2 pl-4">DOCUMENT</th>
                  <th className="px-2 py-2.5">CIPHER</th>
                  <th className="px-2 py-2.5">SHA-256</th>
                  <th className="px-2 py-2.5">ELGAMAL SIG</th>
                  <th className="py-2.5 pr-4 pl-2 text-right whitespace-nowrap">TICKETS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] text-[11.5px] dark:divide-[#151821]">
                {loadingFiles ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={5} className="px-4 py-3">
                        <div className="h-6 animate-pulse rounded bg-[#F5F6F8] dark:bg-[#141821]" />
                      </td>
                    </tr>
                  ))
                ) : visibleFiles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#8E939D] dark:text-[#6F7685]">
                      No sealed .evlt envelopes match your filter in this room.
                    </td>
                  </tr>
                ) : (
                  visibleFiles.map((file, idx) => {
                    const isSelected = file.id === selectedFileId;
                    return (
                      <motion.tr
                        key={file.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03, duration: 0.22 }}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#F4F6FA] dark:bg-[#121620]'
                            : 'hover:bg-[#FAFAFB] dark:hover:bg-[#0E1118]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 pl-4 max-w-[215px]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFileId(file.id);
                              setUnsealResult(null);
                            }}
                            className="flex w-full items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-[#1E2025] dark:focus-visible:outline-[#E5E7EB]"
                          >
                            <motion.div
                              animate={{ scale: isSelected ? 1.05 : 1 }}
                              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border transition-colors ${
                                file.tampered
                                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-[#4A1C21] dark:bg-[#230E12] dark:text-[#F87171]'
                                  : isSelected
                                    ? 'border-[#1E2025] bg-[#1E2025] text-white dark:border-[#F4F5F7] dark:bg-[#F4F5F7] dark:text-[#08090C]'
                                    : 'border-[#EAECEF] bg-[#F9FAFB] text-[#4B5563] dark:border-[#1E232E] dark:bg-[#10131B] dark:text-[#8A92A3]'
                              }`}
                            >
                              <FileLock2 className="h-3.5 w-3.5" />
                            </motion.div>
                            <div className="min-w-0">
                              <div
                                className="truncate font-semibold text-[#14161A] dark:text-[#F4F5F7]"
                                title={file.fileName}
                              >
                                {file.fileName}
                              </div>
                              <div className="font-mono text-[10px] text-[#8E939D] tabular-nums dark:text-[#6F7685]">
                                {file.sizeKb >= 1024
                                  ? `${(file.sizeKb / 1024).toFixed(2)} MB`
                                  : `${file.sizeKb} KB`}
                                {file.rsaPrngUsed ? ' · RSA-PRNG' : ''}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="px-2 py-2.5 font-mono text-[11px] text-[#374151] whitespace-nowrap dark:text-[#CBD5E1]">
                          {file.cipher}
                        </td>
                        <td
                          className="px-2 py-2.5 font-mono text-[10.5px] text-[#6B7280] tabular-nums whitespace-nowrap dark:text-[#7C8496]"
                          title={file.sha256}
                        >
                          {file.sha256.slice(0, 6)}...{file.sha256.slice(-4)}
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              file.elgamalSigStatus === 'Verified'
                                ? 'text-[#15803D] dark:text-[#34D399]'
                                : 'text-[#DC2626] dark:text-[#F87171]'
                            }`}
                          >
                            {file.elgamalSigStatus === 'Verified' ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            )}
                            {file.elgamalSigStatus}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 pl-2 text-right font-mono text-[11.5px] font-semibold text-[#181A1F] tabular-nums whitespace-nowrap dark:text-[#E5E7EB]">
                          <span
                            className="inline-flex items-center gap-1"
                            title="Active Kerberos Tickets"
                          >
                            <Ticket className="h-3 w-3 text-[#8E939D] dark:text-[#6F7685]" />
                            {file.activeTickets}
                          </span>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </motion.section>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.1 }}
          className="xl:col-span-5"
        >
          <EnvelopeInspector
            envelope={envelope}
            loading={loadingEnvelope}
            busyAction={busyAction}
            unsealResult={unsealResult}
            onTamper={handleTamper}
            onRestore={handleRestore}
            onUnseal={handleUnseal}
          />
        </motion.div>
      </div>
    </div>
  );
}
