import {
  ArrowUpRight,
  Clock,
  FileLock2,
  FolderLock,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  DashboardMetrics,
  DealRoom,
  NavSection,
  TimeframeOption,
} from '../../types/vault';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { AvalancheBarCard } from './AvalancheBarCard';
import { LatencyChartCard } from './LatencyChartCard';
import { ProtectionMixGauge } from './ProtectionMixGauge';
import { VerificationMatrixCard } from './VerificationMatrixCard';

interface DashboardViewProps {
  metrics: DashboardMetrics | null;
  rooms: DealRoom[];
  timeframe: TimeframeOption;
  roomFilter: string;
  onTimeframeChange: (tf: TimeframeOption) => void;
  onRoomFilterChange: (roomCode: string) => void;
  onNavigate: (nav: NavSection) => void;
  onOpenRoomByCode: (roomCode: string) => void;
}

const KPI_ICONS = {
  rooms: FolderLock,
  documents: FileLock2,
  tickets: Ticket,
  threats: ShieldAlert,
};

export function DashboardView({
  metrics,
  rooms,
  timeframe,
  roomFilter,
  onTimeframeChange,
  onRoomFilterChange,
  onNavigate,
  onOpenRoomByCode,
}: DashboardViewProps) {
  if (!metrics) {
    return (
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-[108px] animate-pulse rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
          />
        ))}
      </div>
    );
  }

  const verifiedEvents = metrics.recentAccess.filter((a) => a.category === 'verified');
  const blockedEvents = metrics.recentAccess.filter((a) => a.category === 'blocked');

  return (
    <div className="space-y-3.5">
      {/* Row 1: 4 Equal KPI Cards with staggered spring reveal & tactile lift */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.kpis.map((kpi, idx) => {
          const Icon = KPI_ICONS[kpi.id];
          return (
            <motion.div
              key={kpi.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 400,
                damping: 30,
                delay: idx * 0.045,
              }}
              whileHover={{ y: -2 }}
              className="group overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white transition-all hover:border-[#D5D8E0] hover:shadow-[0_6px_20px_rgba(15,23,42,0.05)] dark:border-[#171B24] dark:bg-[#0B0D11] dark:hover:border-[#252B38] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.65)]"
            >
              <div className="flex items-center gap-1.5 border-b border-[#F2F3F6] bg-[#FAFAFB] px-3.5 py-2 dark:border-[#141720] dark:bg-[#090B0F]">
                <Icon className="h-3.5 w-3.5 text-[#6B7280] transition-colors group-hover:text-[#14161A] dark:text-[#6F7685] dark:group-hover:text-[#F4F5F7]" />
                <span className="text-[10.5px] font-semibold tracking-[0.04em] text-[#6B7280] dark:text-[#8A92A3]">
                  {kpi.label}
                </span>
              </div>

              <div className="px-3.5 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <span className="text-[23px] font-bold tracking-tight text-[#14161A] tabular-nums leading-none dark:text-[#F4F5F7]">
                      <AnimatedNumber value={kpi.value} />
                    </span>
                    <span className="truncate text-[11.5px] font-medium text-[#6B7280] dark:text-[#7C8496]">
                      {kpi.unit}
                    </span>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ x: 1.5, y: -1.5 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => onNavigate(kpi.targetNav)}
                    aria-label={`Open ${kpi.label}`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#14161A] dark:text-[#7C8496] dark:hover:bg-[#151922] dark:hover:text-[#F4F5F7]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                      kpi.deltaPositive
                        ? 'bg-[#ECFDF3] text-[#15803D] dark:bg-[#0D2818] dark:text-[#34D399]'
                        : 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1215] dark:text-[#F87171]'
                    }`}
                  >
                    {kpi.deltaPositive ? (
                      <TrendingUp className="h-2.5 w-2.5" />
                    ) : (
                      <TrendingDown className="h-2.5 w-2.5" />
                    )}
                    {kpi.deltaLabel}
                  </span>
                  <span className="truncate text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                    {kpi.caption}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Row 2 & 3: Asymmetric 4-col / 8-col Split */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-start">
        <div className="space-y-3.5 lg:col-span-4">
          <ProtectionMixGauge
            totalEnvelopes={metrics.totalEnvelopes}
            slices={metrics.protectionMix}
            onInspectRooms={() => onNavigate('deal-rooms')}
          />

          {/* Recent Access Feed */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.16 }}
            className="rounded-[12px] border border-[#EAECEF] bg-white p-4 transition-shadow hover:shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-[#171B24] dark:bg-[#0B0D11] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.6)]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
                <Clock className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
                <span>RECENT ACCESS</span>
              </div>
              <motion.button
                type="button"
                whileHover={{ x: 1, y: -1 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => onNavigate('audit-ledger')}
                aria-label="Open Audit Ledger"
                className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#EAECEF] bg-white text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#14161A] dark:border-[#1D222D] dark:bg-[#10131A] dark:text-[#8A92A3] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </motion.button>
            </div>

            <div className="mt-3 space-y-3">
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-[#6B7280] dark:text-[#7C8496]">
                  Verified Unseals &amp; Seals
                </div>
                <div className="space-y-2">
                  {verifiedEvents.slice(0, 2).map((evt, idx) => (
                    <motion.button
                      key={evt.id}
                      type="button"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.18 + idx * 0.05 }}
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => onNavigate('audit-ledger')}
                      className="flex w-full items-center justify-between gap-2.5 rounded-[10px] border border-[#F0F1F4] bg-[#F9FAFB] p-2.5 text-left transition-colors hover:border-[#DFE2E8] hover:bg-[#F4F5F7] dark:border-[#161A23] dark:bg-[#0F1219] dark:hover:border-[#242A38] dark:hover:bg-[#141822]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[#EAECEF] bg-white text-[#15803D] dark:border-[#1E2623] dark:bg-[#0B1C13] dark:text-[#34D399]">
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[12px] font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                            {evt.documentName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#8E939D] dark:text-[#6F7685]">
                            <span className="font-mono">{evt.roomCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{evt.timeAgo}</span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#181A1F] dark:text-[#E5E7EB]">
                        {evt.badgeText}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>

              {blockedEvents.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-[#6B7280] dark:text-[#7C8496]">
                    Blocked MITM &amp; Tamper Alerts
                  </div>
                  <div className="space-y-2">
                    {blockedEvents.slice(0, 2).map((evt, idx) => (
                      <motion.button
                        key={evt.id}
                        type="button"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.24 + idx * 0.05 }}
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => onNavigate('audit-ledger')}
                        className="flex w-full items-center justify-between gap-2.5 rounded-[10px] border border-[#F5E4E4] bg-[#FEF8F8] p-2.5 text-left transition-colors hover:border-[#F0C8C8] dark:border-[#2C1619] dark:bg-[#140B0D] dark:hover:border-[#472025]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[#F3D2D2] bg-white text-[#DC2626] dark:border-[#3A191E] dark:bg-[#230E12] dark:text-[#F87171]">
                            <ShieldAlert className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[12px] font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                              {evt.documentName}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#DC2626] dark:text-[#F87171]">
                              <span className="font-mono">{evt.roomCode}</span>
                              <span aria-hidden="true">·</span>
                              <span>{evt.timeAgo}</span>
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                          {evt.badgeText}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        </div>

        <div className="space-y-3.5 lg:col-span-8">
          <LatencyChartCard
            avgLatencyMs={metrics.avgLatencyMs}
            latencyDeltaPct={metrics.latencyDeltaPct}
            peakP95Ms={metrics.peakP95Ms}
            series={metrics.latencySeries}
            rooms={rooms}
            roomFilter={roomFilter}
            timeframe={timeframe}
            onRoomFilterChange={onRoomFilterChange}
            onTimeframeChange={onTimeframeChange}
            onInspectDh={() => onNavigate('dh-handshake')}
          />

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <AvalancheBarCard
              metrics={metrics.avalancheMetrics}
              avgAvalanchePct={metrics.avgAvalanchePct}
              onInspectMigration={() => onNavigate('des-migration')}
            />
            <VerificationMatrixCard
              passRate={metrics.verificationPassRate}
              deltaPct={metrics.verificationDeltaPct}
              counts={metrics.verificationCounts}
              matrix={metrics.verificationMatrix}
              onInspectRoom={onOpenRoomByCode}
              onInspectPki={() => onNavigate('x509-pki')}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
