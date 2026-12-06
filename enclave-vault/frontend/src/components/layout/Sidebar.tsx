import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronsUpDown,
  FileClock,
  FolderLock,
  LayoutDashboard,
  Lock,
  RefreshCw,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { DealRoom, NavSection } from '../../types/vault';

interface SidebarProps {
  activeNav: NavSection;
  activeRoomId: string;
  rooms: DealRoom[];
  activeTicketsCount: number;
  blockedThreatsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectNav: (nav: NavSection) => void;
  onSelectRoom: (roomId: string) => void;
}

export function Sidebar({
  activeNav,
  activeRoomId,
  rooms,
  activeTicketsCount,
  blockedThreatsCount,
  mobileOpen,
  onCloseMobile,
  onSelectNav,
  onSelectRoom,
}: SidebarProps) {
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!workspaceMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setWorkspaceMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWorkspaceMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [workspaceMenuOpen]);

  const mainItems: {
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'deal-rooms', label: 'Deal Rooms', icon: FolderLock },
    { id: 'dh-handshake', label: 'DH Handshake', icon: ArrowLeftRight },
    {
      id: 'access-tickets',
      label: 'Access Tickets',
      icon: Ticket,
      badge: activeTicketsCount > 0 ? activeTicketsCount : undefined,
    },
  ];

  const securityItems: {
    id: NavSection;
    label: string;
    icon: typeof ShieldCheck;
    badge?: number;
  }[] = [
    { id: 'x509-pki', label: 'X.509 PKI', icon: ShieldCheck },
    {
      id: 'audit-ledger',
      label: 'Audit Ledger',
      icon: FileClock,
      badge: blockedThreatsCount > 0 ? blockedThreatsCount : undefined,
    },
    { id: 'des-migration', label: 'DES Migration', icon: RefreshCw },
  ];

  const handleNavClick = (nav: NavSection) => {
    onSelectNav(nav);
    onCloseMobile();
  };

  const handleRoomJump = (roomId: string) => {
    onSelectRoom(roomId);
    onSelectNav('deal-rooms');
    setWorkspaceMenuOpen(false);
    onCloseMobile();
  };

  const renderNavItem = (item: {
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }) => {
    const Icon = item.icon;
    const isActive = activeNav === item.id;
    return (
      <li key={item.id} className="relative">
        {isActive && (
          <motion.span
            layoutId="sidebar-active-indicator"
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            aria-hidden="true"
            className="absolute top-1/2 left-0 z-10 h-4 w-[3px] -translate-y-1/2 rounded-full bg-[#1C1E23] dark:bg-[#F4F5F7]"
          />
        )}
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => handleNavClick(item.id)}
          aria-current={isActive ? 'page' : undefined}
          className={`relative flex w-full items-center justify-between rounded-[9px] py-2 pr-2.5 pl-3 text-[12.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E2025] dark:focus-visible:outline-[#E5E7EB] ${
            isActive
              ? 'font-semibold text-[#14161A] dark:text-[#F4F5F7]'
              : 'font-medium text-[#646A76] hover:bg-[#F9FAFB] hover:text-[#14161A] dark:text-[#8A92A3] dark:hover:bg-[#10131A] dark:hover:text-[#F4F5F7]'
          }`}
        >
          {isActive && (
            <motion.span
              layoutId="sidebar-active-bg"
              transition={{ type: 'spring', stiffness: 440, damping: 34 }}
              aria-hidden="true"
              className="absolute inset-0 rounded-[9px] border border-[#EAECEF] bg-[#F7F8FA] shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-[#1E222C] dark:bg-[#11141C] dark:shadow-[0_1px_4px_rgba(0,0,0,0.5)]"
            />
          )}
          <span className="relative z-10 flex items-center gap-2.5 truncate">
            <Icon
              className={`h-[15px] w-[15px] shrink-0 transition-colors ${
                isActive ? 'text-[#14161A] dark:text-[#F4F5F7]' : 'text-[#8E939D] dark:text-[#666E7F]'
              }`}
              strokeWidth={isActive ? 2.1 : 1.75}
            />
            <span className="truncate">{item.label}</span>
          </span>
          {item.badge !== undefined && (
            <motion.span
              key={item.badge}
              initial={{ scale: 0.65, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 20 }}
              className="relative z-10 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E54D2E] px-1 text-[10px] font-semibold text-white tabular-nums"
            >
              {item.badge}
            </motion.span>
          )}
        </motion.button>
      </li>
    );
  };

  const sidebarContent = (
    <aside
      aria-label="Primary navigation"
      className="flex h-full w-[228px] shrink-0 flex-col border-r border-[#EBECEF] bg-white select-none transition-colors duration-200 dark:border-[#161920] dark:bg-[#08090C]"
    >
      {/* Top Workspace Switcher Card */}
      <div ref={switcherRef} className="relative px-3.5 pt-3.5 pb-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() => setWorkspaceMenuOpen((prev) => !prev)}
          aria-expanded={workspaceMenuOpen}
          className={`flex w-full items-center justify-between rounded-[12px] border bg-white px-2.5 py-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E2025] dark:bg-[#0D1016] dark:focus-visible:outline-[#E5E7EB] ${
            workspaceMenuOpen
              ? 'border-[#1E2025] shadow-[0_2px_10px_rgba(0,0,0,0.05)] dark:border-[#323846] dark:shadow-[0_6px_20px_rgba(0,0,0,0.6)]'
              : 'border-[#EAECEF] hover:border-[#D7DAE0] hover:bg-[#FAFAFB] dark:border-[#191D26] dark:hover:border-[#262C38] dark:hover:bg-[#11151D]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.div
              whileHover={{ rotate: [0, -6, 6, 0] }}
              transition={{ duration: 0.45 }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#1B1D22] dark:border dark:border-[#262B38] dark:bg-[#141821]"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 3L4.5 6.5V12.2C4.5 16.7 7.7 20.6 12 21.8C16.3 20.6 19.5 16.7 19.5 12.2V6.5L12 3Z"
                  fill="#2563EB"
                  fillOpacity="0.25"
                  stroke="#60A5FA"
                  strokeWidth="1.75"
                />
                <path
                  d="M9 12.2L11.1 14.3L15.4 9.8"
                  stroke="#34D399"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold tracking-tight text-[#14161A] dark:text-[#F4F5F7]">
                ENCLAVE
              </div>
              <div className="truncate text-[10.5px] font-medium text-[#8E939D] dark:text-[#6F7685]">
                Zero-Trust Deal Room
              </div>
            </div>
          </div>
          <motion.span
            animate={{ rotate: workspaceMenuOpen ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 450, damping: 30 }}
            className="shrink-0 text-[#9CA3AF] dark:text-[#6B7280]"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
          </motion.span>
        </motion.button>

        <AnimatePresence>
          {workspaceMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 520, damping: 34 }}
              className="absolute right-3.5 left-3.5 z-30 mt-1.5 rounded-[11px] border border-[#E5E7EB] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)] dark:border-[#222630] dark:bg-[#0D1016] dark:shadow-[0_16px_38px_rgba(0,0,0,0.8)]"
            >
              <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#9CA3AF] dark:text-[#666E7F]">
                JUMP TO DEAL ROOM
              </div>
              {rooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => handleRoomJump(room.id)}
                  className={`flex w-full items-center justify-between rounded-[7px] px-2 py-1.5 text-left text-[12px] transition-colors ${
                    activeRoomId === room.id
                      ? 'bg-[#F3F4F6] font-semibold text-[#14161A] dark:bg-[#171B24] dark:text-[#F4F5F7]'
                      : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#14161A] dark:text-[#A1A7B5] dark:hover:bg-[#12161F] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <span className="truncate">{room.code}</span>
                  <span className="font-mono text-[10.5px] text-[#8E939D] tabular-nums dark:text-[#6F7685]">
                    {room.fileCount} files
                  </span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-2">
        <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.06em] text-[#9CA3AF] dark:text-[#5B6272]">
          MAIN
        </div>
        <ul className="space-y-0.5">{mainItems.map(renderNavItem)}</ul>

        <div className="my-3.5 border-t border-[#F1F2F5] dark:border-[#151820]" />

        <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.06em] text-[#9CA3AF] dark:text-[#5B6272]">
          SECURITY
        </div>
        <ul className="space-y-0.5">{securityItems.map(renderNavItem)}</ul>

        <div className="my-3.5 border-t border-[#F1F2F5] dark:border-[#151820]" />

        <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.06em] text-[#9CA3AF] dark:text-[#5B6272]">
          VAULT ROOMS
        </div>
        <ul className="space-y-0.5">
          {rooms.slice(0, 3).map((room) => {
            const isRoomActive = activeNav === 'deal-rooms' && activeRoomId === room.id;
            return (
              <li key={room.id}>
                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  onClick={() => handleRoomJump(room.id)}
                  className={`flex w-full items-center justify-between rounded-[9px] py-1.5 pr-2.5 pl-3 text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E2025] dark:focus-visible:outline-[#E5E7EB] ${
                    isRoomActive
                      ? 'bg-[#F3F4F6] font-semibold text-[#14161A] dark:bg-[#141821] dark:text-[#F4F5F7]'
                      : 'font-medium text-[#646A76] hover:bg-[#F9FAFB] hover:text-[#14161A] dark:text-[#8A92A3] dark:hover:bg-[#10131A] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Lock className="h-[13.5px] w-[13.5px] shrink-0 text-[#9CA3AF] dark:text-[#666E7F]" />
                    <span className="truncate">{room.code}</span>
                  </span>
                  <span className="font-mono text-[10.5px] text-[#9CA3AF] tabular-nums dark:text-[#666E7F]">
                    {room.fileCount}
                  </span>
                </motion.button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom User Profile Card */}
      <div className="p-3.5">
        <div className="flex items-center gap-2.5 rounded-[12px] border border-[#EAECEF] bg-white px-2.5 py-2 transition-colors hover:border-[#D7DAE0] dark:border-[#191D26] dark:bg-[#0D1016] dark:hover:border-[#262C38]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#E8EFF8] text-[11.5px] font-bold text-[#1E293B] dark:bg-[#172133] dark:text-[#93C5FD]">
            EV
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-semibold text-[#14161A] dark:text-[#F4F5F7]">
              Dr. Elena Vance
            </div>
            <div className="truncate text-[10.5px] text-[#8E939D] dark:text-[#6F7685]">
              counsel@enclave.vault
            </div>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:h-full">{sidebarContent}</div>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/25 backdrop-blur-[1px] dark:bg-black/70"
              onClick={onCloseMobile}
            />
            <motion.div
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
              className="relative z-10 flex h-full"
            >
              {sidebarContent}
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="mt-3 ml-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#14161A] shadow-md dark:border dark:border-[#242936] dark:bg-[#0E1117] dark:text-[#F4F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
