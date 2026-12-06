import { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { DashboardView } from './components/dashboard/DashboardView';
import { DhAndTicketsView } from './components/handshake/DhAndTicketsView';
import { IssueTicketModal } from './components/handshake/IssueTicketModal';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { SealFileModal } from './components/modals/SealFileModal';
import { DealRoomsView } from './components/rooms/DealRoomsView';
import { AuditLedgerView } from './components/security/AuditLedgerView';
import { DesMigrationView } from './components/security/DesMigrationView';
import { X509PkiView } from './components/security/X509PkiView';
import { ThemeProvider } from './context/ThemeContext';
import { getDashboardMetrics, getRooms } from './services/vaultApi';
import type {
  DashboardMetrics,
  DealRoom,
  NavSection,
  TimeframeOption,
} from './types/vault';

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [activeRoomId, setActiveRoomId] = useState<string>('room-04');
  const [rooms, setRooms] = useState<DealRoom[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeOption>('30d');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [refreshToken, setRefreshToken] = useState<number>(0);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sealModalOpen, setSealModalOpen] = useState(false);
  const [sealDefaultRoomId, setSealDefaultRoomId] = useState('room-04');
  const [issueTicketModalOpen, setIssueTicketModalOpen] = useState(false);

  const refreshGlobalData = useCallback(async () => {
    const [roomsData, metricsData] = await Promise.all([
      getRooms(),
      getDashboardMetrics(timeframe, roomFilter),
    ]);
    setRooms(roomsData);
    setMetrics(metricsData);
  }, [timeframe, roomFilter]);

  useEffect(() => {
    refreshGlobalData();
  }, [refreshGlobalData, refreshToken]);

  const handleVaultChanged = () => {
    setRefreshToken((prev) => prev + 1);
  };

  const handleOpenRoomByCode = (roomCode: string) => {
    const match = rooms.find((r) => r.code === roomCode);
    if (match) {
      setActiveRoomId(match.id);
    }
    setActiveNav('deal-rooms');
  };

  const handleNavigateSearchResult = (nav: NavSection, roomId?: string) => {
    if (roomId) {
      setActiveRoomId(roomId);
    }
    setActiveNav(nav);
  };

  const activeTicketsCount =
    metrics?.kpis.find((k) => k.id === 'tickets')?.value ?? 0;
  const blockedThreatsCount =
    metrics?.kpis.find((k) => k.id === 'threats')?.value ?? 0;

  const viewKey =
    activeNav === 'dh-handshake' || activeNav === 'access-tickets'
      ? 'dh-and-tickets'
      : activeNav;

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <div className="flex h-screen w-full overflow-hidden bg-[#F7F8FA] text-[#14161A] transition-colors duration-200 dark:bg-[#050608] dark:text-[#F4F5F7]">
        {/* Persistent Left Sidebar */}
        <Sidebar
          activeNav={activeNav}
          activeRoomId={activeRoomId}
          rooms={rooms}
          activeTicketsCount={activeTicketsCount}
          blockedThreatsCount={blockedThreatsCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectNav={(nav) => setActiveNav(nav)}
          onSelectRoom={(roomId) => setActiveRoomId(roomId)}
        />

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopHeader
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            roomFilter={roomFilter}
            onRoomFilterChange={(val) => {
              setRoomFilter(val);
              if (val !== 'all' && activeNav === 'deal-rooms') {
                handleOpenRoomByCode(val);
              }
            }}
            rooms={rooms}
            blockedThreatsCount={blockedThreatsCount}
            refreshToken={refreshToken}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenSealModal={() => {
              setSealDefaultRoomId(activeRoomId);
              setSealModalOpen(true);
            }}
            onOpenIssueTicket={() => setIssueTicketModalOpen(true)}
            onOpenAuditLedger={() => setActiveNav('audit-ledger')}
            onNavigateSearchResult={handleNavigateSearchResult}
            onOpenPki={() => setActiveNav('x509-pki')}
          />

          <main className="flex-1 overflow-y-auto p-4 lg:p-5">
            <div className="mx-auto max-w-[1400px]">
              <motion.div
                key={viewKey}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                  {activeNav === 'dashboard' && (
                    <DashboardView
                      metrics={metrics}
                      rooms={rooms}
                      timeframe={timeframe}
                      roomFilter={roomFilter}
                      onTimeframeChange={setTimeframe}
                      onRoomFilterChange={setRoomFilter}
                      onNavigate={setActiveNav}
                      onOpenRoomByCode={handleOpenRoomByCode}
                    />
                  )}

                  {activeNav === 'deal-rooms' && (
                    <DealRoomsView
                      rooms={rooms}
                      activeRoomId={activeRoomId}
                      searchQuery={searchQuery}
                      refreshToken={refreshToken}
                      onSelectRoom={setActiveRoomId}
                      onOpenSealModal={(roomId) => {
                        setSealDefaultRoomId(roomId);
                        setSealModalOpen(true);
                      }}
                      onVaultChanged={handleVaultChanged}
                    />
                  )}

                  {(activeNav === 'dh-handshake' || activeNav === 'access-tickets') && (
                    <DhAndTicketsView
                      focusSection={activeNav === 'access-tickets' ? 'tickets' : 'dh'}
                      searchQuery={searchQuery}
                      refreshToken={refreshToken}
                      onOpenIssueModal={() => setIssueTicketModalOpen(true)}
                      onVaultChanged={handleVaultChanged}
                    />
                  )}

                  {activeNav === 'x509-pki' && (
                    <X509PkiView
                      searchQuery={searchQuery}
                      refreshToken={refreshToken}
                      onVaultChanged={handleVaultChanged}
                    />
                  )}

                  {activeNav === 'audit-ledger' && (
                    <AuditLedgerView
                      searchQuery={searchQuery}
                      refreshToken={refreshToken}
                    />
                  )}

                  {activeNav === 'des-migration' && (
                    <DesMigrationView
                      searchQuery={searchQuery}
                      refreshToken={refreshToken}
                      onVaultChanged={handleVaultChanged}
                    />
                  )}
              </motion.div>
            </div>
          </main>
        </div>

        {/* Global + Seal File Modal */}
        <SealFileModal
          open={sealModalOpen}
          rooms={rooms}
          defaultRoomId={sealDefaultRoomId}
          onClose={() => setSealModalOpen(false)}
          onSealed={(sealedFile) => {
            setActiveRoomId(sealedFile.roomId);
            setActiveNav('deal-rooms');
            handleVaultChanged();
          }}
        />

        {/* Issue Kerberos Ticket Modal */}
        <IssueTicketModal
          open={issueTicketModalOpen}
          rooms={rooms}
          defaultRoomId={activeRoomId}
          onClose={() => setIssueTicketModalOpen(false)}
          onIssued={() => {
            handleVaultChanged();
          }}
        />
      </div>
      </MotionConfig>
    </ThemeProvider>
  );
}
