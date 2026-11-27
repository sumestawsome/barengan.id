import { useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { useCountdown } from '@/context/CountdownContext';
import { cn } from '@/lib/cn';

function formatRemaining(ms) {
  if (ms <= 0) return 'Waktu Habis';
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Penghitung mundur reaktif yang membaca 1 global ticker dari CountdownContext.
 * Memakai font Sora tabular-nums tanpa font monospace.
 */
export default function Countdown({ targetTime, onExpire, showIcon = true, className = '' }) {
  const { getSyncedNow } = useCountdown();
  const hasExpiredRef = useRef(false);

  const targetMs = targetTime ? Date.parse(targetTime) : NaN;
  const remainingMs = Number.isNaN(targetMs) ? 0 : Math.max(0, targetMs - getSyncedNow());
  const isExpired = remainingMs <= 0;
  const isCritical = !isExpired && remainingMs < 5 * 60 * 1000;

  useEffect(() => {
    hasExpiredRef.current = false;
  }, [targetTime]);

  useEffect(() => {
    if (isExpired && targetTime && !hasExpiredRef.current) {
      hasExpiredRef.current = true;
      onExpire?.();
    }
  }, [isExpired, targetTime, onExpire]);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-sans font-semibold tabular-nums text-xs',
        isCritical || isExpired
          ? 'bg-red-50 text-red-700 rounded-full px-2.5 py-0.5'
          : 'text-slate-700',
        className
      )}
    >
      {showIcon ? <Clock className="w-3.5 h-3.5 shrink-0" /> : null}
      <span>{formatRemaining(remainingMs)}</span>
    </span>
  );
}
