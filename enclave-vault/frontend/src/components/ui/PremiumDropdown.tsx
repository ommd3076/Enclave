import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface DropdownOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

interface PremiumDropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  icon?: ReactNode;
  size?: 'xs' | 'sm' | 'md';
  align?: 'left' | 'right';
  fullWidth?: boolean;
  placeholder?: string;
}

export function PremiumDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  icon,
  size = 'sm',
  align = 'right',
  fullWidth = false,
  placeholder = 'Select...',
}: PremiumDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const sizeClasses =
    size === 'xs'
      ? 'h-6 px-2 text-[11px] rounded-[6px] gap-1'
      : size === 'md'
        ? 'h-9 px-3 text-[12.5px] rounded-[8px] gap-2'
        : 'h-[32px] px-2.5 text-[12px] rounded-[8px] gap-1.5';

  return (
    <div
      ref={rootRef}
      className={`relative inline-block ${fullWidth ? 'w-full' : ''}`}
    >
      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center justify-between border bg-white font-medium text-[#374151] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E2025] dark:bg-[#0B0D11] dark:text-[#D1D5DB] dark:focus-visible:outline-[#E5E7EB] ${sizeClasses} ${
          fullWidth ? 'w-full' : ''
        } ${
          open
            ? 'border-[#1E2025] bg-[#FAFAFB] text-[#14161A] shadow-[0_2px_8px_rgba(0,0,0,0.04)] dark:border-[#3A4050] dark:bg-[#11141B] dark:text-[#F4F5F7] dark:shadow-[0_4px_14px_rgba(0,0,0,0.55)]'
            : 'border-[#E6E8EC] hover:border-[#D1D5DB] hover:bg-[#F9FAFB] dark:border-[#1B1F27] dark:hover:border-[#2A303D] dark:hover:bg-[#11141B]'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {icon && <span className="shrink-0 text-[#6B7280] dark:text-[#7C8496]">{icon}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 450, damping: 30 }}
          className="shrink-0 text-[#8E939D] dark:text-[#6B7280]"
        >
          <ChevronDown className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.7 }}
            className={`absolute z-40 mt-1.5 max-h-[260px] min-w-[185px] overflow-y-auto rounded-[11px] border border-[#E5E7EB] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)] dark:border-[#222630] dark:bg-[#0D1016] dark:shadow-[0_18px_42px_rgba(0,0,0,0.75)] ${
              fullWidth ? 'w-full' : ''
            } ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={opt.value} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-[7px] px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#F3F4F6] text-[#14161A] dark:bg-[#171B24] dark:text-[#F4F5F7]'
                        : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#14161A] dark:text-[#A1A7B5] dark:hover:bg-[#12161F] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`truncate text-[12px] ${
                          isSelected ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {opt.label}
                      </div>
                      {opt.description && (
                        <div className="truncate text-[10.5px] text-[#8E939D] dark:text-[#6F7685]">
                          {opt.description}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span className="font-mono text-[10px] font-medium text-[#8E939D] tabular-nums dark:text-[#7C8496]">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 550, damping: 24 }}
                          className="text-[#14161A] dark:text-[#F4F5F7]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </motion.span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
