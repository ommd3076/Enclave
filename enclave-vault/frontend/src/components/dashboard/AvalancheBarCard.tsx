import { useState } from 'react';
import { ArrowUpRight, Box } from 'lucide-react';
import { motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import type { AvalancheMetric } from '../../types/vault';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { PremiumDropdown, type DropdownOption } from '../ui/PremiumDropdown';

interface AvalancheBarCardProps {
  metrics: AvalancheMetric[];
  avgAvalanchePct: number;
  onInspectMigration: () => void;
}

type MetricMode = 'avalanche' | 'entropy';

interface CustomTooltipProps {
  active?: boolean;
  payload?: { payload: AvalancheMetric }[];
}

function AvalancheTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-[8px] border border-transparent bg-[#1E2025] px-3 py-2 text-[11.5px] text-white shadow-xl dark:border-[#242936] dark:bg-[#0D1016]">
      <div className="font-semibold">{item.algorithm}</div>
      <div className="mt-1 space-y-0.5 text-[#D1D5DB] tabular-nums">
        <div>Avalanche: {item.score}% (Ideal 50%)</div>
        <div>Bit flips / 128b: {item.bitFlipsPer128}</div>
        <div>Entropy: {item.entropyBitsPerByte} bits/B</div>
      </div>
    </div>
  );
}

const MODE_OPTIONS: DropdownOption[] = [
  { value: 'avalanche', label: 'Avalanche %', description: '1-bit diffusion sensitivity' },
  { value: 'entropy', label: 'Entropy bits/B', description: 'Shannon ciphertext randomness' },
];

export function AvalancheBarCard({
  metrics,
  avgAvalanchePct,
  onInspectMigration,
}: AvalancheBarCardProps) {
  const { isDark } = useTheme();
  const [mode, setMode] = useState<MetricMode>('avalanche');
  const fillIds = ['url(#hatchDark)', 'url(#hatchMid)', 'url(#hatchLight)'];

  const dataKey = mode === 'avalanche' ? 'score' : 'entropyBitsPerByte';
  const domain: [number, number] = mode === 'avalanche' ? [0, 60] : [0, 8.5];
  const ticks = mode === 'avalanche' ? [0, 15, 30, 45, 60] : [0, 2, 4, 6, 8];

  const hatchColors = isDark
    ? {
        darkBg: '#E5E7EB',
        darkStripe: '#F3F4F6',
        midBg: '#3E4656',
        midStripe: '#4B5568',
        lightBg: '#1D222D',
        lightStripe: '#262C3B',
      }
    : {
        darkBg: '#2A2D34',
        darkStripe: '#3B3F48',
        midBg: '#B5B9C2',
        midStripe: '#C5C9D1',
        lightBg: '#DCE0E6',
        lightStripe: '#EAEDF1',
      };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.14 }}
      className="rounded-[12px] border border-[#EAECEF] bg-white p-4 transition-shadow hover:shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-[#171B24] dark:bg-[#0B0D11] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.6)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
          <Box className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
          <span>AVALANCHE SCORE</span>
        </div>
        <div className="flex items-center gap-1.5">
          <PremiumDropdown
            ariaLabel="Select cryptographic benchmark metric"
            value={mode}
            options={MODE_OPTIONS}
            onChange={(val) => setMode(val as MetricMode)}
            size="xs"
          />
          <motion.button
            type="button"
            whileHover={{ x: 1, y: -1 }}
            whileTap={{ scale: 0.92 }}
            onClick={onInspectMigration}
            aria-label="Open DES Migration Benchmarks"
            className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#EAECEF] bg-white text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#14161A] dark:border-[#1D222D] dark:bg-[#10131A] dark:text-[#8A92A3] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px]">
        <span className="text-[#8E939D] dark:text-[#6F7685]">
          {mode === 'avalanche' ? '1-Bit Diffusion (Ideal 50%) :' : 'Shannon Entropy (Ideal 8.0) :'}
        </span>
        <span className="flex items-center gap-1.5 font-mono font-semibold text-[#14161A] tabular-nums dark:text-[#F4F5F7]">
          <AnimatedNumber
            value={mode === 'avalanche' ? avgAvalanchePct : 7.99}
            decimals={mode === 'avalanche' ? 1 : 2}
            suffix={mode === 'avalanche' ? '% avg' : ' bits/B'}
          />
          <span className="h-2 w-2 rounded-full bg-[#16A34A] dark:bg-[#34D399]" aria-hidden="true" />
        </span>
      </div>

      {/* Hatched Bar Chart */}
      <div className="mt-3 h-[176px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={metrics}
            margin={{ top: 8, right: 4, left: -24, bottom: 0 }}
            barCategoryGap="16%"
          >
            <defs>
              <pattern
                id="hatchDark"
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill={hatchColors.darkBg} />
                <line x1="0" y1="0" x2="0" y2="6" stroke={hatchColors.darkStripe} strokeWidth="2.2" />
              </pattern>
              <pattern
                id="hatchMid"
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill={hatchColors.midBg} />
                <line x1="0" y1="0" x2="0" y2="6" stroke={hatchColors.midStripe} strokeWidth="2.2" />
              </pattern>
              <pattern
                id="hatchLight"
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill={hatchColors.lightBg} />
                <line x1="0" y1="0" x2="0" y2="6" stroke={hatchColors.lightStripe} strokeWidth="2.2" />
              </pattern>
            </defs>
            <CartesianGrid
              stroke={isDark ? '#171B24' : '#F2F3F6'}
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="algorithm"
              axisLine={false}
              tickLine={false}
              tick={{ fill: isDark ? '#8A92A3' : '#6B7280', fontSize: 11, fontWeight: 500 }}
              dy={4}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: isDark ? '#6F7685' : '#8E939D', fontSize: 10.5 }}
              domain={domain}
              ticks={ticks}
              tickFormatter={(v) => (mode === 'avalanche' ? `${v}%` : `${v}`)}
            />
            <Tooltip
              content={<AvalancheTooltip />}
              cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' }}
            />
            <Bar
              key={mode}
              dataKey={dataKey}
              radius={[8, 8, 2, 2]}
              maxBarSize={74}
              animationDuration={340}
              animationEasing="ease-out"
            >
              {metrics.map((entry, idx) => (
                <Cell key={entry.algorithm} fill={fillIds[idx % fillIds.length]} />
              ))}
              <LabelList
                dataKey={dataKey}
                content={(props) => {
                  const { x = 0, y = 0, height = 0, value, index = 0 } = props;
                  const numX = Number(x);
                  const numY = Number(y);
                  const numH = Number(height);
                  const textColor = isDark
                    ? index === 0
                      ? '#08090C'
                      : '#F4F5F7'
                    : index === 0
                      ? '#FFFFFF'
                      : '#1F2937';
                  return (
                    <text
                      x={numX + 10}
                      y={numY + numH - 10}
                      fill={textColor}
                      fontSize={11.5}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                    >
                      {mode === 'avalanche' ? `${value}%` : `${value}`}
                    </text>
                  );
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </motion.section>
  );
}
