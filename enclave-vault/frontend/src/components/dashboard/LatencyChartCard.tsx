import { useState } from 'react';
import { ArrowUpRight, BarChart3, TrendingDown } from 'lucide-react';
import { motion } from 'motion/react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import type { DealRoom, LatencyPoint, TimeframeOption } from '../../types/vault';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { PremiumDropdown, type DropdownOption } from '../ui/PremiumDropdown';

interface LatencyChartCardProps {
  avgLatencyMs: number;
  latencyDeltaPct: string;
  peakP95Ms: number;
  series: LatencyPoint[];
  rooms: DealRoom[];
  roomFilter: string;
  timeframe: TimeframeOption;
  onRoomFilterChange: (room: string) => void;
  onTimeframeChange: (tf: TimeframeOption) => void;
  onInspectDh: () => void;
}

type SeriesMode = 'both' | 'aes' | 'dh';

interface CustomTooltipProps {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}

function LatencyTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-[9px] border border-transparent bg-[#1E2025] px-3 py-2 text-[11.5px] text-white shadow-xl dark:border-[#242936] dark:bg-[#0D1016]">
      <div className="mb-1.5 font-semibold text-[#F3F4F6]">{label} 2026</div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 text-[#D1D5DB]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-white">{entry.value} ms</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PERIOD_OPTIONS: DropdownOption[] = [
  { value: '7d', label: '7 Days', description: 'Daily latency curve' },
  { value: '30d', label: '2026', description: 'Monthly benchmark' },
  { value: '90d', label: 'Quarter', description: '12-week trend' },
];

export function LatencyChartCard({
  avgLatencyMs,
  latencyDeltaPct,
  peakP95Ms,
  series,
  rooms,
  roomFilter,
  timeframe,
  onRoomFilterChange,
  onTimeframeChange,
  onInspectDh,
}: LatencyChartCardProps) {
  const { isDark } = useTheme();
  const [seriesMode, setSeriesMode] = useState<SeriesMode>('both');

  const roomOptions: DropdownOption[] = [
    { value: 'all', label: 'All Rooms', badge: `${rooms.length}` },
    ...rooms.map((room) => ({
      value: room.code,
      label: room.code,
      description: room.name,
    })),
  ];

  const showAes = seriesMode === 'both' || seriesMode === 'aes';
  const showDh = seriesMode === 'both' || seriesMode === 'dh';

  const aesStroke = isDark ? '#60A5FA' : '#3B82F6';
  const dhStroke = isDark ? '#4B5563' : '#CBD5E1';
  const gridStroke = isDark ? '#171B24' : '#F0F1F4';
  const tickFill = isDark ? '#6F7685' : '#8E939D';
  const dotBg = isDark ? '#0B0D11' : '#FFFFFF';

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.1 }}
      className="rounded-[12px] border border-[#EAECEF] bg-white p-4 transition-shadow hover:shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-[#171B24] dark:bg-[#0B0D11] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.6)]"
    >
      {/* Header row with custom spring dropdowns */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
          <BarChart3 className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
          <span>ENCRYPTION LATENCY</span>
        </div>

        <div className="flex items-center gap-1.5">
          <PremiumDropdown
            ariaLabel="Filter latency chart by deal room"
            value={roomFilter}
            options={roomOptions}
            onChange={onRoomFilterChange}
            size="xs"
          />

          <PremiumDropdown
            ariaLabel="Select latency period"
            value={timeframe}
            options={PERIOD_OPTIONS}
            onChange={(val) => onTimeframeChange(val as TimeframeOption)}
            size="xs"
          />

          <motion.button
            type="button"
            whileHover={{ x: 1, y: -1 }}
            whileTap={{ scale: 0.92 }}
            onClick={onInspectDh}
            aria-label="Open Diffie-Hellman Handshake"
            className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#EAECEF] bg-white text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#14161A] dark:border-[#1D222D] dark:bg-[#10131A] dark:text-[#8A92A3] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </div>

      {/* Headline Metric */}
      <div className="mt-2.5 flex items-center gap-2.5">
        <span className="text-[24px] font-bold tracking-tight text-[#14161A] tabular-nums dark:text-[#F4F5F7]">
          <AnimatedNumber value={avgLatencyMs} decimals={2} suffix=" ms" />
        </span>
        <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#ECFDF3] px-1.5 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums dark:bg-[#0D2818] dark:text-[#34D399]">
          <TrendingDown className="h-3 w-3" />
          {latencyDeltaPct}
        </span>
      </div>

      {/* Interactive Series Legend & Peak P95 */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'both', label: 'Dual Compare', dot: null },
              { id: 'aes', label: 'AES-256 (ms)', dot: aesStroke },
              { id: 'dh', label: 'Auth DH (ms)', dot: dhStroke },
            ] as const
          ).map((tab) => {
            const active = seriesMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSeriesMode(tab.id)}
                className={`relative flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 font-medium transition-colors ${
                  active
                    ? 'text-[#14161A] dark:text-[#F4F5F7]'
                    : 'text-[#8E939D] hover:text-[#4B5563] dark:text-[#6F7685] dark:hover:text-[#D1D5DB]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="latency-series-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-[6px] bg-[#F3F4F6] dark:bg-[#171B24]"
                  />
                )}
                {tab.dot && (
                  <span
                    className="relative z-10 h-2 w-2 rounded-full"
                    style={{ backgroundColor: tab.dot }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 text-[#6B7280] tabular-nums dark:text-[#8A92A3]">
          <span>Peak P95 :</span>
          <span className="font-mono font-semibold text-[#14161A] dark:text-[#F4F5F7]">
            <AnimatedNumber value={peakP95Ms} decimals={1} suffix=" ms" />
          </span>
          <span className="h-2 w-2 rounded-full bg-[#16A34A] dark:bg-[#34D399]" aria-hidden="true" />
        </div>
      </div>

      {/* Dual-line Area Chart */}
      <div className="mt-3 h-[196px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={series} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
            <defs>
              <linearGradient id="aesLatencyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={aesStroke} stopOpacity={isDark ? 0.28 : 0.22} />
                <stop offset="100%" stopColor={aesStroke} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke={gridStroke}
              strokeDasharray="3 3"
              vertical={true}
              horizontal={false}
            />
            <XAxis
              dataKey="period"
              axisLine={false}
              tickLine={false}
              tick={{ fill: tickFill, fontSize: 11 }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: tickFill, fontSize: 11 }}
              tickFormatter={(v) => `${v}ms`}
              domain={[0, 12]}
              ticks={[0, 3, 6, 9, 12]}
            />
            <Tooltip
              content={<LatencyTooltip />}
              cursor={{ stroke: aesStroke, strokeWidth: 1, strokeDasharray: '3 3' }}
            />
            {showDh && (
              <Line
                type="monotone"
                dataKey="authDhMs"
                name="Auth DH"
                stroke={dhStroke}
                strokeWidth={1.85}
                animationDuration={650}
                dot={{ r: 3, fill: dotBg, stroke: dhStroke, strokeWidth: 1.5 }}
                activeDot={{ r: 4.5, fill: '#9CA3AF', stroke: dotBg, strokeWidth: 1.5 }}
              />
            )}
            {showAes && (
              <Area
                type="monotone"
                dataKey="aes256Ms"
                name="AES-256"
                stroke={aesStroke}
                strokeWidth={2.1}
                fill="url(#aesLatencyFill)"
                animationDuration={650}
                dot={{ r: 3, fill: dotBg, stroke: aesStroke, strokeWidth: 1.75 }}
                activeDot={{ r: 5, fill: aesStroke, stroke: dotBg, strokeWidth: 2 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </motion.section>
  );
}
