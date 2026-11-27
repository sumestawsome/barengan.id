import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CountdownContext = createContext(null);

/**
 * Menyediakan 1 global ticker per detik (nowMs) dan offset waktu server UTC (serverOffsetMs)
 * agar seluruh komponen <Countdown /> berjalan sinkron tanpa banyak setInterval.
 */
export function CountdownProvider({ children }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const syncServerTime = useCallback((isoUtcString) => {
    if (!isoUtcString) return;
    const parsed = Date.parse(isoUtcString);
    if (!Number.isNaN(parsed)) {
      setServerOffsetMs(parsed - Date.now());
    }
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    const handleServerTime = (event) => {
      syncServerTime(event.detail);
    };

    window.addEventListener('barengan:server-time', handleServerTime);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('barengan:server-time', handleServerTime);
    };
  }, [syncServerTime]);

  const getSyncedNow = useCallback(() => nowMs + serverOffsetMs, [nowMs, serverOffsetMs]);

  const value = useMemo(
    () => ({
      nowMs,
      serverOffsetMs,
      syncServerTime,
      getSyncedNow,
    }),
    [nowMs, serverOffsetMs, syncServerTime, getSyncedNow]
  );

  return <CountdownContext.Provider value={value}>{children}</CountdownContext.Provider>;
}

/**
 * Mengakses waktu tersinkronisasi server dari CountdownContext.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useCountdown() {
  const ctx = useContext(CountdownContext);
  if (!ctx) {
    throw new Error('useCountdown harus digunakan di dalam CountdownProvider.');
  }
  return ctx;
}
