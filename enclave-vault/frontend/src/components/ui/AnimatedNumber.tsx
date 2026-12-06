import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 0.75,
  className = '',
}: AnimatedNumberProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const currentRef = useRef<{ val: number }>({ val: 0 });
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current.val = value;
      el.textContent = `${prefix}${value.toFixed(decimals)}${suffix}`;
      return;
    }

    const fromVal = hasMountedRef.current ? currentRef.current.val : Math.max(0, value * 0.4);
    hasMountedRef.current = true;
    currentRef.current.val = fromVal;

    const tween = gsap.to(currentRef.current, {
      val: value,
      duration,
      ease: 'power3.out',
      onUpdate: () => {
        if (spanRef.current) {
          spanRef.current.textContent = `${prefix}${currentRef.current.val.toFixed(decimals)}${suffix}`;
        }
      },
    });

    return () => {
      tween.kill();
    };
  }, [value, decimals, prefix, suffix, duration]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {prefix}
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}
