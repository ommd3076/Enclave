import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUpRight, Shield } from 'lucide-react';
import { motion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import type { ProtectionMixSlice } from '../../types/vault';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface ProtectionMixGaugeProps {
  totalEnvelopes: number;
  slices: ProtectionMixSlice[];
  onInspectRooms: () => void;
}

export function ProtectionMixGauge({
  totalEnvelopes,
  slices,
  onInspectRooms,
}: ProtectionMixGaugeProps) {
  const { isDark } = useTheme();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const totalSegments = 19;
  const totalCount = Math.max(
    slices.reduce((sum, s) => sum + s.count, 0),
    1
  );

  const rsaSegments = Math.max(
    1,
    Math.round(((slices[0]?.count ?? 0) / totalCount) * totalSegments)
  );
  const dhSegments = Math.max(
    1,
    Math.round(((slices[1]?.count ?? 0) / totalCount) * totalSegments)
  );
  const desSegments = Math.max(0, totalSegments - rsaSegments - dhSegments);

  const palette = isDark
    ? {
        aes_rsa: '#F4F5F7',
        aes_dh: '#64748B',
        des_migrated: '#242A36',
      }
    : {
        aes_rsa: '#22252A',
        aes_dh: '#9EA3AE',
        des_migrated: '#DFE2E8',
      };

  const segmentColors: { id: string; color: string }[] = [
    ...Array.from({ length: Math.min(rsaSegments, totalSegments) }, () => ({
      id: 'aes_rsa',
      color: palette.aes_rsa,
    })),
    ...Array.from(
      { length: Math.min(dhSegments, Math.max(0, totalSegments - rsaSegments)) },
      () => ({
        id: 'aes_dh',
        color: palette.aes_dh,
      })
    ),
    ...Array.from({ length: desSegments }, () => ({
      id: 'des_migrated',
      color: palette.des_migrated,
    })),
  ].slice(0, totalSegments);

  // GSAP choreographed radial pill sweep on mount / count change
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const pills = svg.querySelectorAll('.gauge-pill');
    const ctx = gsap.context(() => {
      gsap.fromTo(
        pills,
        { opacity: 0, scaleY: 0.25, transformOrigin: '50% 100%' },
        {
          opacity: 1,
          scaleY: 1,
          duration: 0.5,
          stagger: 0.025,
          ease: 'back.out(1.7)',
        }
      );
    }, svgRef);

    return () => ctx.revert();
  }, [totalEnvelopes]);

  const activeSlice = slices.find((s) => s.id === hoveredId);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.08 }}
      className="rounded-[12px] border border-[#EAECEF] bg-white p-4 transition-shadow hover:shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-[#171B24] dark:bg-[#0B0D11] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.6)]"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
          <Shield className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
          <span>ENVELOPE PROTECTION MIX</span>
        </div>
        <motion.button
          type="button"
          whileHover={{ x: 1, y: -1 }}
          whileTap={{ scale: 0.92 }}
          onClick={onInspectRooms}
          aria-label="Open Deal Rooms"
          className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#EAECEF] bg-white text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#14161A] dark:border-[#1D222D] dark:bg-[#10131A] dark:text-[#8A92A3] dark:hover:bg-[#171C26] dark:hover:text-[#F4F5F7]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </motion.button>
      </div>

      {/* Semi-circle segmented pill arc with GSAP sweep & hover focus */}
      <div className="relative mx-auto mt-3 mb-1 flex h-[142px] w-full max-w-[260px] items-end justify-center">
        <svg
          ref={svgRef}
          viewBox="0 0 240 132"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`Envelope Protection Mix: ${totalEnvelopes} total envelopes`}
        >
          {segmentColors.map((seg, idx) => {
            const angleDeg = 180 - (idx / (totalSegments - 1)) * 180;
            const angleRad = (angleDeg * Math.PI) / 180;
            const cx = 120;
            const cy = 118;
            const isHighlighted = hoveredId === seg.id;
            const radius = isHighlighted ? 88 : 84;
            const x = cx + radius * Math.cos(angleRad);
            const y = cy - radius * Math.sin(angleRad);
            const rotation = 90 - angleDeg;
            const isDimmed = hoveredId !== null && hoveredId !== seg.id;

            return (
              <g
                key={idx}
                transform={`translate(${x}, ${y}) rotate(${rotation})`}
                className="cursor-pointer transition-transform duration-200 ease-out"
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <rect
                  className="gauge-pill"
                  x={-4.2}
                  y={isHighlighted ? -18 : -16}
                  width={8.4}
                  height={isHighlighted ? 36 : 32}
                  rx={3.5}
                  fill={seg.color}
                  opacity={isDimmed ? 0.25 : 1}
                  style={{ transition: 'fill 220ms ease, opacity 180ms ease, height 180ms ease, y 180ms ease' }}
                />
              </g>
            );
          })}
        </svg>

        <div className="pointer-events-none absolute bottom-3 text-center">
          <div className="text-[24px] font-bold tracking-tight text-[#14161A] tabular-nums leading-none dark:text-[#F4F5F7]">
            <AnimatedNumber value={activeSlice ? activeSlice.count : totalEnvelopes} />
          </div>
          <div className="mt-1 text-[11px] font-medium text-[#8E939D] dark:text-[#6F7685]">
            {activeSlice ? activeSlice.label : 'Sealed Envelopes'}
          </div>
        </div>
      </div>

      {/* Breakdown list */}
      <div className="mt-3 divide-y divide-[#F2F3F6] dark:divide-[#151821]">
        {slices.map((slice) => {
          const isHovered = hoveredId === slice.id;
          const dotColor =
            slice.id === 'aes_rsa'
              ? palette.aes_rsa
              : slice.id === 'aes_dh'
                ? palette.aes_dh
                : palette.des_migrated;
          return (
            <motion.div
              key={slice.id}
              onMouseEnter={() => setHoveredId(slice.id)}
              onMouseLeave={() => setHoveredId(null)}
              animate={{ x: isHovered ? 3 : 0 }}
              transition={{ type: 'spring', stiffness: 450, damping: 30 }}
              className={`flex cursor-pointer items-center justify-between rounded-[6px] px-1.5 py-2.5 transition-colors ${
                isHovered ? 'bg-[#F8F9FB] dark:bg-[#11151E]' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <motion.span
                    animate={{ scale: isHovered ? 1.35 : 1 }}
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span className="truncate text-[12px] font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                    {slice.label}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 pl-4 text-[11px] text-[#8E939D] tabular-nums dark:text-[#6F7685]">
                  <span>
                    {slice.count} envelopes ({slice.percentage}%)
                  </span>
                  <span
                    className={`font-semibold ${
                      slice.deltaPositive
                        ? 'text-[#16A34A] dark:text-[#34D399]'
                        : 'text-[#DC2626] dark:text-[#F87171]'
                    }`}
                  >
                    {slice.deltaLabel}
                  </span>
                </div>
              </div>
              <div className="pl-2 text-right font-mono text-[12px] font-semibold text-[#181A1F] tabular-nums whitespace-nowrap dark:text-[#E5E7EB]">
                {slice.totalSizeMb} MB
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.section>
  );
}
