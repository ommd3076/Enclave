import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  FileClock,
  FileLock2,
  FolderLock,
  Menu,
  Moon,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Ticket,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import { getAuditLogs, searchVault } from '../../services/vaultApi';
import type {
  AuditLogEntry,
  DealRoom,
  NavSection,
  TimeframeOption,
  VaultSearchResult,
} from '../../types/vault';
import { PremiumDropdown, type DropdownOption } from '../ui/PremiumDropdown';

interface TopHeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  timeframe: TimeframeOption;
  onTimeframeChange: (value: TimeframeOption) => void;
  roomFilter: string;
  onRoomFilterChange: (value: string) => void;
  rooms: DealRoom[];
  blockedThreatsCount: number;
  refreshToken: number;
  onOpenMobileMenu: () => void;
  onOpenSealModal: () => void;
  onOpenIssueTicket: () => void;
  onOpenAuditLedger: () => void;
  onNavigateSearchResult: (nav: NavSection, roomId?: string) => void;
  onOpenPki: () => void;
}

const PARTICIPANTS = [
  {
    initials: 'EV',
    name: 'Dr. Elena Vance',
    role: 'Lead Custodian · X.509 Verified',
    bg: 'bg-[#DCE8F8] text-[#1E3A5F]',
  },
  {
    initials: 'ML',
    name: 'Marcus Lindqvist',
    role: 'M&A Syndicate · X.509 Verified',
    bg: 'bg-[#E5E7EB] text-[#1F2937]',
  },
  {
    initials: 'HS',
    name: 'Hannah Sterling',
    role: 'Guest Counsel · Auth DH Active',
    bg: 'bg-[#FEF3C7] text-[#78350F]',
  },
  {
    initials: 'PS',
    name: 'Priya Subramanian',
    role: 'Compliance Audit · HSM Keyholder',
    bg: 'bg-[#DCFCE7] text-[#14532D]',
  },
];

const TIMEFRAME_OPTIONS: DropdownOption[] = [
  { value: '7d', label: 'Last 7 Days', description: 'Daily rolling telemetry' },
  { value: '30d', label: 'Last Month', description: '30-day deal room cycle' },
  { value: '90d', label: 'Last Quarter', description: 'Quarterly audit baseline' },
];

export function TopHeader({
  searchQuery,
  onSearchChange,
  timeframe,
  onTimeframeChange,
  roomFilter,
  onRoomFilterChange,
  rooms,
  blockedThreatsCount,
  refreshToken,
  onOpenMobileMenu,
  onOpenSealModal,
  onOpenIssueTicket,
  onOpenAuditLedger,
  onNavigateSearchResult,
  onOpenPki,
}: TopHeaderProps) {
  const { isDark, toggleTheme } = useTheme();
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchResults, setSearchResults] = useState<VaultSearchResult[]>([]);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alerts, setAlerts] = useState<AuditLogEntry[]>([]);
  const [hoveredParticipant, setHoveredParticipant] = useState<string | null>(null);

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const alertsRef = useRef<HTMLDivElement | null>(null);

  const roomOptions: DropdownOption[] = [
    { value: 'all', label: 'Filter by', description: 'All isolated deal rooms', badge: `${rooms.length}` },
    ...rooms.map((r) => ({
      value: r.code,
      label: r.code,
      description: r.name,
      badge: `${r.fileCount} files`,
    })),
  ];

  useEffect(() => {
    let active = true;
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    searchVault(searchQuery).then((res) => {
      if (active) setSearchResults(res);
    });
    return () => {
      active = false;
    };
  }, [searchQuery, refreshToken]);

  useEffect(() => {
    if (!alertsOpen) return;
    let active = true;
    getAuditLogs().then((logs) => {
      if (active) {
        setAlerts(logs.filter((l) => l.outcome === 'Blocked').slice(0, 4));
      }
    });
    return () => {
      active = false;
    };
  }, [alertsOpen, refreshToken]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const kindIcons = {
    file: FileLock2,
    room: FolderLock,
    ticket: Ticket,
    audit: FileClock,
  };

  return (
    <header className="sticky top-0 z-20 flex h-[56px] shrink-0 items-center justify-between gap-3 border-b border-[#EBECEF] bg-white/95 px-4 backdrop-blur-sm transition-colors duration-200 dark:border-[#161920] dark:bg-[#08090C]/95 lg:px-5">
      {/* Left: Mobile toggle + Interactive Live Search Bar */}
      <div className="flex items-center gap-2.5 min-w-0">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E6E8EC] bg-white text-[#4B5563] hover:bg-[#F9FAFB] dark:border-[#1B1F27] dark:bg-[#0B0D11] dark:text-[#A1A7B5] dark:hover:bg-[#11141B] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </motion.button>

        <div ref={searchBoxRef} className="relative w-[195px] sm:w-[275px]">
          <label className="relative flex h-[34px] w-full items-center">
            <Search
              className={`pointer-events-none absolute left-2.5 h-3.5 w-3.5 transition-colors ${
                searchFocused
                  ? 'text-[#14161A] dark:text-[#F4F5F7]'
                  : 'text-[#9CA3AF] dark:text-[#666E7F]'
              }`}
              aria-hidden="true"
            />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search files, SHA-256, tickets..."
              aria-label="Search vault"
              className="h-full w-full rounded-[8px] border border-[#E6E8EC] bg-white pr-7 pl-8 text-[12px] text-[#14161A] placeholder:text-[#9CA3AF] transition-all focus:border-[#1E2025] focus:shadow-[0_0_0_3px_rgba(30,32,37,0.06)] focus:outline-none dark:border-[#1B1F27] dark:bg-[#0B0D11] dark:text-[#F4F5F7] dark:placeholder:text-[#5E6575] dark:focus:border-[#3A4050] dark:focus:shadow-[0_0_0_3px_rgba(255,255,255,0.05)]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute right-2 flex h-4 w-4 items-center justify-center rounded-full text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#14161A] dark:text-[#6F7685] dark:hover:bg-[#1B202C] dark:hover:text-[#F4F5F7]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </label>

          {/* Animated Live Search Popover */}
          <AnimatePresence>
            {searchFocused && searchQuery.trim().length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                className="absolute left-0 z-40 mt-1.5 w-[340px] max-w-[90vw] overflow-hidden rounded-[11px] border border-[#E5E7EB] bg-white shadow-[0_14px_34px_rgba(15,23,42,0.12)] dark:border-[#222630] dark:bg-[#0D1016] dark:shadow-[0_18px_42px_rgba(0,0,0,0.82)]"
              >
                <div className="border-b border-[#F1F2F5] bg-[#FAFAFB] px-3 py-2 text-[10px] font-semibold tracking-[0.06em] text-[#8E939D] dark:border-[#171B24] dark:bg-[#090B0F] dark:text-[#6F7685]">
                  INSTANT VAULT MATCHES ({searchResults.length})
                </div>
                {searchResults.length === 0 ? (
                  <div className="px-3.5 py-5 text-center text-[12px] text-[#8E939D] dark:text-[#6F7685]">
                    No envelopes, rooms, or tickets matched "{searchQuery}".
                  </div>
                ) : (
                  <ul className="max-h-[280px] divide-y divide-[#F5F6F8] overflow-y-auto p-1 dark:divide-[#151820]">
                    {searchResults.map((item) => {
                      const Icon = kindIcons[item.kind];
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onNavigateSearchResult(item.targetNav, item.roomId);
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center justify-between gap-2.5 rounded-[7px] px-2.5 py-2 text-left transition-colors hover:bg-[#F7F8FA] dark:hover:bg-[#141821]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-[#EAECEF] bg-white text-[#4B5563] dark:border-[#1E232E] dark:bg-[#10131B] dark:text-[#A1A7B5]">
                                <Icon className="h-3.5 w-3.5" />
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-[12px] font-semibold text-[#14161A] dark:text-[#F4F5F7]">
                                  {item.title}
                                </div>
                                <div className="truncate font-mono text-[10.5px] text-[#8E939D] dark:text-[#6F7685]">
                                  {item.subtitle}
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF] dark:text-[#666E7F]" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right: Interactive Avatars + Custom Spring Dropdowns + Extra Dark Toggle + Live Alerts + CTA */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Interactive Deal Room Participants with Spring Tooltip */}
        <div className="hidden items-center md:flex mr-1">
          <div className="flex -space-x-1">
            {PARTICIPANTS.map((p) => (
              <div
                key={p.initials}
                className="relative"
                onMouseEnter={() => setHoveredParticipant(p.initials)}
                onMouseLeave={() => setHoveredParticipant(null)}
              >
                <motion.button
                  type="button"
                  onClick={onOpenPki}
                  whileHover={{ y: -3, scale: 1.1, zIndex: 20 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                  aria-label={`${p.name} — ${p.role}`}
                  className={`relative flex h-7 w-7 items-center justify-center rounded-full text-[9.5px] font-bold tracking-tight ring-2 ring-white dark:ring-[#08090C] ${p.bg}`}
                >
                  {p.initials}
                </motion.button>

                <AnimatePresence>
                  {hoveredParticipant === p.initials && (
                    <motion.div
                      initial={{ opacity: 0, y: 4, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 2, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      className="pointer-events-none absolute top-9 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-[8px] border border-transparent bg-[#1E2025] px-2.5 py-1.5 text-center shadow-lg dark:border-[#242936] dark:bg-[#0D1016]"
                    >
                      <div className="text-[11px] font-semibold text-white">{p.name}</div>
                      <div className="text-[10px] text-[#D1D5DB] dark:text-[#9CA3AF]">{p.role}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={onOpenIssueTicket}
            title="Issue Kerberos Access Ticket"
            aria-label="Issue Kerberos access ticket"
            className="-ml-1 relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#1C1E23] text-white ring-2 ring-white transition-colors hover:bg-[#323640] dark:bg-[#F4F5F7] dark:text-[#08090C] dark:ring-[#08090C] dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </motion.button>
        </div>

        {/* Custom Spring Timeframe Dropdown */}
        <div className="hidden sm:block">
          <PremiumDropdown
            ariaLabel="Select timeframe"
            value={timeframe}
            options={TIMEFRAME_OPTIONS}
            onChange={(val) => onTimeframeChange(val as TimeframeOption)}
            icon={<Calendar className="h-3.5 w-3.5" />}
            size="sm"
          />
        </div>

        {/* Custom Spring Room Filter Dropdown */}
        <div className="hidden md:block">
          <PremiumDropdown
            ariaLabel="Filter by deal room"
            value={roomFilter}
            options={roomOptions}
            onChange={onRoomFilterChange}
            icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
            size="sm"
          />
        </div>

        {/* Animated Extra Dark Mode Toggle */}
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.92 }}
          onClick={toggleTheme}
          aria-pressed={isDark}
          title={isDark ? 'Switch to Light mode' : 'Switch to Extra Dark mode'}
          aria-label={isDark ? 'Switch to Light mode' : 'Switch to Extra Dark mode'}
          className="relative flex h-[32px] w-[32px] items-center justify-center overflow-hidden rounded-[8px] border border-[#E6E8EC] bg-white text-[#4B5563] transition-colors hover:border-[#D1D5DB] hover:bg-[#F9FAFB] hover:text-[#14161A] dark:border-[#1B1F27] dark:bg-[#0B0D11] dark:text-[#FBBF24] dark:hover:border-[#2A303D] dark:hover:bg-[#11141B]"
        >
          <AnimatePresence mode="wait" initial={false}>
            {isDark ? (
              <motion.span
                key="sun"
                initial={{ rotate: -70, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 70, scale: 0.5, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 26 }}
              >
                <Sun className="h-3.5 w-3.5" />
              </motion.span>
            ) : (
              <motion.span
                key="moon"
                initial={{ rotate: 70, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: -70, scale: 0.5, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 26 }}
              >
                <Moon className="h-3.5 w-3.5" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        {/* Interactive Security Alerts Popover */}
        <div ref={alertsRef} className="relative">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setAlertsOpen((prev) => !prev)}
            aria-expanded={alertsOpen}
            aria-label={`View security alerts (${blockedThreatsCount} blocked threats)`}
            className={`relative flex h-[32px] w-[32px] items-center justify-center rounded-[8px] border bg-white text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#14161A] dark:bg-[#0B0D11] dark:text-[#A1A7B5] dark:hover:bg-[#11141B] dark:hover:text-[#F4F5F7] ${
              alertsOpen
                ? 'border-[#1E2025] text-[#14161A] dark:border-[#3A4050] dark:text-[#F4F5F7]'
                : 'border-[#E6E8EC] dark:border-[#1B1F27]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            {blockedThreatsCount > 0 && (
              <motion.span
                key={blockedThreatsCount}
                initial={{ scale: 0.5 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 550, damping: 18 }}
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#E54D2E]"
              />
            )}
          </motion.button>

          <AnimatePresence>
            {alertsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                className="absolute right-0 z-40 mt-1.5 w-[320px] overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-[0_14px_34px_rgba(15,23,42,0.12)] dark:border-[#222630] dark:bg-[#0D1016] dark:shadow-[0_18px_42px_rgba(0,0,0,0.82)]"
              >
                <div className="flex items-center justify-between border-b border-[#F1F2F5] bg-[#FAFAFB] px-3.5 py-2.5 dark:border-[#171B24] dark:bg-[#090B0F]">
                  <span className="text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
                    BLOCKED SECURITY ALERTS ({blockedThreatsCount})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      onOpenAuditLedger();
                    }}
                    className="text-[11px] font-semibold text-[#181A1F] hover:underline dark:text-[#F4F5F7]"
                  >
                    View Ledger →
                  </button>
                </div>

                <div className="divide-y divide-[#F3F4F6] max-h-[260px] overflow-y-auto dark:divide-[#151820]">
                  {alerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onOpenAuditLedger();
                      }}
                      className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FEF8F8] dark:hover:bg-[#190F12]"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1215] dark:text-[#F87171]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[12px] font-semibold text-[#14161A] dark:text-[#F4F5F7]">
                            {alert.target}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                            {alert.roomCode}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6B7280] dark:text-[#8A92A3]">
                          {alert.detail}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Primary Action Button (+ Seal File) */}
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          onClick={onOpenSealModal}
          className="flex h-[32px] items-center gap-1.5 rounded-[8px] bg-[#1E2025] px-3.5 text-[12px] font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#111317] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2025] dark:bg-[#F4F5F7] dark:text-[#08090C] dark:hover:bg-white dark:focus-visible:outline-[#F4F5F7]"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>+ Seal File</span>
        </motion.button>
      </div>
    </header>
  );
}
