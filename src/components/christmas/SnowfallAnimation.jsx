import { memo, useMemo, useState, useEffect } from 'react';
import { useChristmasTheme } from '../../context/ChristmasThemeContext';

/**
 * 24/7 Continuous Snowfall Animation
 * Lightweight CSS-driven snowfall across all routes.
 * - pointer-events: none so it never blocks clicks, forms, or navigation.
 * - Optimized particle count for mobile vs desktop.
 * - Respects prefers-reduced-motion.
 */
const SnowfallAnimation = memo(() => {
  const { isChristmasActive } = useChristmasTheme();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const flakes = useMemo(() => {
    const count = isMobile ? 20 : 40;
    return Array.from({ length: count }, (_, i) => {
      const left = ((i * 37 + 13) % 100);
      const size = 3 + (i % 5) * 1.4; // 3px to 8.6px
      const duration = 9 + (i % 7) * 2.2; // 9s to 22.2s
      const delay = -((i * 1.7) % 18); // staggered start
      const opacity = 0.25 + ((i % 5) * 0.12); // 0.25 to 0.73
      const drift = (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 8);
      return { id: i, left, size, duration, delay, opacity, drift };
    });
  }, [isMobile]);

  if (!isChristmasActive) return null;

  return (
    <div
      aria-hidden="true"
      className="christmas-snowfall fixed inset-0 pointer-events-none z-[15] overflow-hidden select-none"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="christmas-snowflake absolute top-[-16px] rounded-full bg-white shadow-[0_0_8px_rgba(214,182,108,0.45),0_1px_4px_rgba(162,13,34,0.18)]"
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            '--snow-drift': `${f.drift}px`,
            animation: `christmas-snow-fall ${f.duration}s linear ${f.delay}s infinite`
          }}
        />
      ))}
    </div>
  );
});

export default SnowfallAnimation;
