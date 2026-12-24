import { createContext, useContext, useEffect, useState } from 'react';

/**
 * Christmas Edition Expiration:
 * 25 December 2026, 11:59:59 PM IST (Asia/Kolkata, UTC+05:30)
 * From 26 December 2026, 12:00:00 AM IST onwards, Christmas mode automatically turns OFF.
 */
export const CHRISTMAS_EXPIRY_ISO = '2026-12-25T23:59:59+05:30';
export const CHRISTMAS_EXPIRY_MS = Date.parse(CHRISTMAS_EXPIRY_ISO);

/**
 * Pure date-check helper using Asia/Kolkata (IST) boundary.
 * Accepts an optional Date or timestamp for deterministic testing without modifying system clock.
 */
export function isChristmasEditionActive(nowInput = new Date()) {
  const nowMs = nowInput instanceof Date ? nowInput.getTime() : Number(nowInput);
  if (Number.isNaN(nowMs)) return false;
  return nowMs <= CHRISTMAS_EXPIRY_MS;
}

const ChristmasThemeContext = createContext({
  isChristmasActive: false,
  expiresAt: CHRISTMAS_EXPIRY_ISO
});

export function ChristmasThemeProvider({ children }) {
  const [isChristmasActive, setIsChristmasActive] = useState(() => isChristmasEditionActive());

  useEffect(() => {
    const syncChristmasState = () => {
      const active = isChristmasEditionActive();
      setIsChristmasActive(active);

      const root = document.documentElement;
      if (active) {
        root.classList.add('christmas-mode');
        root.setAttribute('data-seasonal-theme', 'christmas');
      } else {
        root.classList.remove('christmas-mode');
        root.removeAttribute('data-seasonal-theme');
      }
    };

    syncChristmasState();

    // Check periodically in case the user keeps the tab open past Dec 25 23:59:59 IST
    const intervalId = setInterval(syncChristmasState, 15000);

    // Also schedule exact timeout if within 24 hours of expiration
    const remainingMs = CHRISTMAS_EXPIRY_MS - Date.now();
    let timeoutId = null;
    if (remainingMs > 0 && remainingMs <= 86400000) {
      timeoutId = setTimeout(syncChristmasState, remainingMs + 1000);
    }

    return () => {
      clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
      document.documentElement.classList.remove('christmas-mode');
      document.documentElement.removeAttribute('data-seasonal-theme');
    };
  }, []);

  return (
    <ChristmasThemeContext.Provider
      value={{
        isChristmasActive,
        expiresAt: CHRISTMAS_EXPIRY_ISO
      }}
    >
      {children}
    </ChristmasThemeContext.Provider>
  );
}

export function useChristmasTheme() {
  return useContext(ChristmasThemeContext);
}
