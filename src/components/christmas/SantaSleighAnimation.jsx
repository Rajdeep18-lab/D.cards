import { memo } from 'react';
import { useChristmasTheme } from '../../context/ChristmasThemeContext';

/**
 * Animated Santa Claus with Sleigh & Reindeer
 * Travels smoothly across the top edge of the homepage hero section.
 * - Never covers logo, navigation, headings, or buttons.
 * - Scaled down on mobile and respects prefers-reduced-motion.
 */
const SantaSleighAnimation = memo(() => {
  const { isChristmasActive } = useChristmasTheme();

  if (!isChristmasActive) return null;

  return (
    <div
      aria-hidden="true"
      className="christmas-santa-track pointer-events-none select-none absolute top-1 sm:top-2 inset-x-0 h-10 sm:h-12 overflow-hidden z-20"
    >
      <div className="christmas-santa-mover inline-flex items-center gap-1 will-change-transform">
        {/* Golden Sparkle & Snow Trail */}
        <div className="w-16 sm:w-28 h-[3px] rounded-full bg-gradient-to-r from-transparent via-[#D6B66C]/80 to-[#FDE68A] mr-0.5 shadow-[0_0_8px_rgba(214,182,108,0.6)]" />

        {/* Original Lightweight SVG: Sleigh + Santa + Reindeer */}
        <svg
          viewBox="0 0 180 48"
          className="w-28 h-8 sm:w-40 sm:h-11 drop-shadow-[0_2px_6px_rgba(162,13,34,0.22)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Sleigh Runners */}
          <path
            d="M12 38 C22 42, 48 42, 58 37 C62 35, 64 32, 61 30"
            stroke="#D6B66C"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M22 38 L24 32 M46 38 L44 32"
            stroke="#D6B66C"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Sleigh Body */}
          <path
            d="M14 24 C14 33, 22 35, 36 35 C48 35, 55 31, 56 24 L46 24 C43 27, 30 27, 24 22 Z"
            fill="#A20D22"
            stroke="#D6B66C"
            strokeWidth="1.2"
          />

          {/* Gift Sack */}
          <circle cx="24" cy="21" r="6" fill="#087A58" />
          <circle cx="29" cy="20" r="4.5" fill="#D6B66C" />

          {/* Santa */}
          <circle cx="40" cy="21" r="5" fill="#A20D22" />
          <circle cx="40" cy="14" r="3.6" fill="#FAD7C4" />
          {/* Santa Beard */}
          <path d="M37 15 C37 18.5, 43 18.5, 43 15 Z" fill="#FFFFFF" />
          {/* Santa Hat */}
          <path d="M36 12 L40 6 L44 12 Z" fill="#A20D22" />
          <circle cx="40" cy="6" r="1.4" fill="#FFFFFF" />

          {/* Reins */}
          <path
            d="M44 21 Q74 26 105 22"
            stroke="#D6B66C"
            strokeWidth="1"
            strokeDasharray="2 2"
          />

          {/* Reindeer 1 (Back) */}
          <g transform="translate(88, 12)">
            <ellipse cx="14" cy="15" rx="9" ry="4.5" fill="#8B5A2B" />
            <circle cx="22" cy="10" r="3.2" fill="#8B5A2B" />
            <path d="M21 7 L19 2 M21 4 L23 3 M23 7 L25 2" stroke="#D6B66C" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M8 18 L5 25 M12 19 L11 26 M17 19 L19 26 M20 18 L24 24" stroke="#6E441E" strokeWidth="1.6" strokeLinecap="round" />
          </g>

          {/* Reindeer 2 (Lead - Rudolph) */}
          <g transform="translate(126, 10)">
            <ellipse cx="14" cy="15" rx="9.5" ry="4.8" fill="#9C6635" />
            <circle cx="23" cy="10" r="3.4" fill="#9C6635" />
            {/* Glowing Red Nose */}
            <circle cx="26.5" cy="10.5" r="1.6" fill="#E11D48" />
            <path d="M22 7 L20 2 M22 4 L24 3 M24 7 L26 2" stroke="#D6B66C" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M8 18 L5 25 M12 19 L11 26 M17 19 L20 26 M20 18 L25 24" stroke="#7A4B22" strokeWidth="1.7" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    </div>
  );
});

export default SantaSleighAnimation;
