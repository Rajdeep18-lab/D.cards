import { useState, useEffect, memo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { 
  CreditCard, 
  ArrowRight, 
  Sparkles, 
  Landmark, 
  Bot
} from 'lucide-react';
import GlobalSearchInput from './GlobalSearchInput';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import { useChristmasTheme } from '../context/ChristmasThemeContext';
import SantaSleighAnimation from './christmas/SantaSleighAnimation';

/**
 * HeroVisual (Right Column)
 * 
 * High-quality, natural editorial presentation matching the approved reference design.
 * Features the woman holding the premium D.CARD with subtle organic sage leafy shapes
 * and faint concentric circular grid lines.
 */
const HeroVisual = memo(({ isMobile }) => {
  const shouldReduceMotion = useReducedMotion();

  if (isChristmasActive) {
    return (
      <section
        id="home"
        className="relative z-30 px-4 sm:px-6 lg:px-8 pt-12 pb-10 md:pt-16 md:pb-14 bg-gradient-to-b from-[#F7F3ED] via-[#FFFFFF] to-[#F7F3ED] dark:from-[#120A0D] dark:via-[#181014] dark:to-[#120A0D] border-b border-[#D6B66C]/35 overflow-hidden"
      >
        {/* Animated Santa Claus & Sleigh at upper edge */}
        <SantaSleighAnimation />

        <div className="mx-auto max-w-7xl relative z-20 flex flex-col lg:flex-row items-center gap-8 lg:gap-12 text-left">
          {/* ── Left Column: Christmas Greeting, Serif Headline, CTAs & Search ── */}
          <div className="flex-1 flex flex-col items-start w-full space-y-5">
            <div className="inline-flex items-center gap-2 select-none">
              <span
                className="text-2xl sm:text-3xl font-bold text-[#A20D22] dark:text-[#F43F5E] italic tracking-tight"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
              >
                {isHindi ? 'इस क्रिसमस,' : 'This Christmas,'}
              </span>
              <Sparkles className="w-5 h-5 text-[#D6B66C] animate-pulse" />
            </div>

            <h1 className="w-full text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight font-serif text-[#17231E] dark:text-[#F7F3ED] text-left">
              {isHindi
                ? 'D.CARD के साथ समझदारी से बैंकिंग चुनें'
                : 'Make Smarter Banking Choices with D.CARD'}
            </h1>

            <div className="flex items-center gap-3 w-full max-w-sm">
              <div className="h-[1px] flex-1 bg-gradient-to-r from-[#A20D22]/50 to-[#D6B66C]/40" />
              <span className="text-[#D6B66C] text-sm select-none">❄</span>
              <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#D6B66C]/40" />
            </div>

            <p className="max-w-xl text-base sm:text-lg text-[#45534D] dark:text-[#D6C7C2] leading-relaxed font-sans font-normal text-left">
              {isHindi
                ? 'डेबिट कार्ड, बचत खाते और चालू खातों की तुलना करें, चुनें और खोजें — एक ही स्थान पर।'
                : 'Compare, choose and discover debit cards, savings accounts and current accounts — all in one place.'}
            </p>

            {/* Christmas CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1 w-full max-w-xl">
              <button
                onClick={handleSavingsClick}
                className="px-7 py-3.5 rounded-full bg-[#A20D22] hover:bg-[#800E20] text-white text-xs sm:text-sm font-bold tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] whitespace-nowrap group"
              >
                <span>{isHindi ? 'बैंकिंग उत्पाद देखें' : 'Explore Banking Products'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                onClick={handleCardsClick}
                className="px-7 py-3.5 rounded-full bg-white hover:bg-[#F7F3ED] dark:bg-[#1C1216] dark:hover:bg-[#26181D] text-[#17231E] dark:text-[#F7F3ED] text-xs sm:text-sm font-bold tracking-wide shadow-sm hover:shadow-md border border-[#D6B66C]/70 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] whitespace-nowrap group"
              >
                <CreditCard className="w-4 h-4 text-[#A20D22] dark:text-[#D6B66C] shrink-0" />
                <span>{isHindi ? 'डेबिट कार्ड्स तुलना करें' : 'Compare Debit Cards'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A20D22] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            {/* Global Search Input */}
            <div className="w-full max-w-lg select-none relative z-50 pt-1">
              <GlobalSearchInput
                query={query}
                setQuery={setQuery}
                onSearchSubmit={onSearchSubmit}
                onViewDetails={onViewDetails}
              />
            </div>
          </div>

          {/* ── Right Column: Festive Christmas D.CARD Promotional Illustration ── */}
          <div className="flex-1 relative w-full mt-4 lg:mt-0 select-none max-w-[540px] lg:max-w-[580px] mx-auto flex items-center justify-center">
            <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center">
              <div className="w-[300px] h-[300px] sm:w-[440px] sm:h-[440px] rounded-full bg-gradient-to-tr from-[#D6B66C]/20 via-[#A20D22]/10 to-transparent blur-[70px]" />
            </div>
            <img
              src="/assets/christmas-hero-card.png"
              alt="D.CARD Christmas Edition promotional illustration featuring festive gift box, Santa hat, and Christmas tree"
              width="864"
              height="711"
              fetchpriority="high"
              decoding="async"
              className="relative z-10 w-full h-auto max-h-[420px] sm:max-h-[480px] lg:max-h-[520px] object-contain drop-shadow-md select-none pointer-events-none"
            />
          </div>
        </div>

        {/* ── Bottom Feature Highlights Strip (Matching Reference) ── */}
        <div className="mx-auto max-w-6xl mt-10 pt-6 border-t border-[#D6B66C]/30 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 relative z-20">
          {[
            { icon: CreditCard, label: isHindi ? 'शीर्ष बैंकों की तुलना' : 'Compare Top Banks' },
            { icon: Sparkles, label: isHindi ? 'मुख्य लाभ जांचें' : 'Check Key Benefits' },
            { icon: Landmark, label: isHindi ? 'शुल्क और फीस जानें' : 'Know Charges & Fees' },
            { icon: ArrowRight, label: isHindi ? 'सही निर्णय लें' : 'Make Informed Decisions' }
          ].map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div key={idx} className="flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-xl bg-[#A20D22]/10 dark:bg-[#A20D22]/25 border border-[#A20D22]/20 flex items-center justify-center shrink-0">
                  <IconComp className="w-4 h-4 text-[#A20D22] dark:text-[#D6B66C]" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#17231E] dark:text-[#F7F3ED]">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Fixed Floating Bottom-Right D.CARD AI Assistance Pill ── */}
        <Link
          to="/ai-advisor"
          className="fixed bottom-6 right-6 z-40 hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#A20D22] hover:bg-[#800E20] text-white border border-[#D6B66C]/50 shadow-lg hover:scale-105 transition-all text-xs font-bold select-none cursor-pointer group"
          title="D.CARD AI Assistance"
        >
          <Bot className="w-4 h-4 text-[#D6B66C] group-hover:rotate-12 transition-transform" />
          <span>{isHindi ? 'डी.कार्ड एआई सहायता' : 'D.CARD AI Assistance'}</span>
          <Sparkles className="w-3.5 h-3.5 text-[#D6B66C] animate-pulse" />
        </Link>
      </section>
    );
  }

  return (
    <div className="flex-1 relative w-full mt-6 lg:mt-0 select-none max-w-[560px] lg:max-w-[580px] xl:max-w-[620px] mx-auto flex items-center justify-center">
      {/* Background Subtle Mint Glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full bg-gradient-to-tr from-[#159B72]/12 via-[#006B50]/8 to-transparent blur-[80px]" />
      </div>

      <motion.div
        animate={
          isMobile || shouldReduceMotion
            ? { y: 0 }
            : { y: [0, -6, 0] }
        }
        transition={
          isMobile || shouldReduceMotion
            ? {}
            : { repeat: Infinity, duration: 8, ease: 'easeInOut' }
        }
        className="relative z-10 w-full flex items-center justify-center"
      >
        <img
          src="/assets/hero-woman-blend.png"
          alt="D.CARD banking product discovery platform - Compare & Choose debit cards and savings accounts"
          width="1118"
          height="1008"
          fetchpriority="high"
          decoding="async"
          className="w-full h-auto max-h-[480px] sm:max-h-[520px] lg:max-h-[580px] object-contain object-right-bottom drop-shadow-sm select-none pointer-events-none"
        />
      </motion.div>
    </div>
  );
});

function HeroSection({ query = '', setQuery = () => {}, onSearchSubmit = null, onViewDetails = null }) {
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const { t, isHindi } = useLanguage();
  const { isChristmasActive } = useChristmasTheme();
  const [searchVal, setSearchVal] = useState(query);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setSearchVal(query);
  }, [query]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    if (isChristmasActive) {
    return (
      <section
        id="home"
        className="relative z-30 px-4 sm:px-6 lg:px-8 pt-12 pb-10 md:pt-16 md:pb-14 bg-gradient-to-b from-[#F7F3ED] via-[#FFFFFF] to-[#F7F3ED] dark:from-[#120A0D] dark:via-[#181014] dark:to-[#120A0D] border-b border-[#D6B66C]/35 overflow-hidden"
      >
        {/* Animated Santa Claus & Sleigh at upper edge */}
        <SantaSleighAnimation />

        <div className="mx-auto max-w-7xl relative z-20 flex flex-col lg:flex-row items-center gap-8 lg:gap-12 text-left">
          {/* ── Left Column: Christmas Greeting, Serif Headline, CTAs & Search ── */}
          <div className="flex-1 flex flex-col items-start w-full space-y-5">
            <div className="inline-flex items-center gap-2 select-none">
              <span
                className="text-2xl sm:text-3xl font-bold text-[#A20D22] dark:text-[#F43F5E] italic tracking-tight"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
              >
                {isHindi ? 'इस क्रिसमस,' : 'This Christmas,'}
              </span>
              <Sparkles className="w-5 h-5 text-[#D6B66C] animate-pulse" />
            </div>

            <h1 className="w-full text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight font-serif text-[#17231E] dark:text-[#F7F3ED] text-left">
              {isHindi
                ? 'D.CARD के साथ समझदारी से बैंकिंग चुनें'
                : 'Make Smarter Banking Choices with D.CARD'}
            </h1>

            <div className="flex items-center gap-3 w-full max-w-sm">
              <div className="h-[1px] flex-1 bg-gradient-to-r from-[#A20D22]/50 to-[#D6B66C]/40" />
              <span className="text-[#D6B66C] text-sm select-none">❄</span>
              <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#D6B66C]/40" />
            </div>

            <p className="max-w-xl text-base sm:text-lg text-[#45534D] dark:text-[#D6C7C2] leading-relaxed font-sans font-normal text-left">
              {isHindi
                ? 'डेबिट कार्ड, बचत खाते और चालू खातों की तुलना करें, चुनें और खोजें — एक ही स्थान पर।'
                : 'Compare, choose and discover debit cards, savings accounts and current accounts — all in one place.'}
            </p>

            {/* Christmas CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1 w-full max-w-xl">
              <button
                onClick={handleSavingsClick}
                className="px-7 py-3.5 rounded-full bg-[#A20D22] hover:bg-[#800E20] text-white text-xs sm:text-sm font-bold tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] whitespace-nowrap group"
              >
                <span>{isHindi ? 'बैंकिंग उत्पाद देखें' : 'Explore Banking Products'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                onClick={handleCardsClick}
                className="px-7 py-3.5 rounded-full bg-white hover:bg-[#F7F3ED] dark:bg-[#1C1216] dark:hover:bg-[#26181D] text-[#17231E] dark:text-[#F7F3ED] text-xs sm:text-sm font-bold tracking-wide shadow-sm hover:shadow-md border border-[#D6B66C]/70 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] whitespace-nowrap group"
              >
                <CreditCard className="w-4 h-4 text-[#A20D22] dark:text-[#D6B66C] shrink-0" />
                <span>{isHindi ? 'डेबिट कार्ड्स तुलना करें' : 'Compare Debit Cards'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A20D22] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            {/* Global Search Input */}
            <div className="w-full max-w-lg select-none relative z-50 pt-1">
              <GlobalSearchInput
                query={query}
                setQuery={setQuery}
                onSearchSubmit={onSearchSubmit}
                onViewDetails={onViewDetails}
              />
            </div>
          </div>

          {/* ── Right Column: Festive Christmas D.CARD Promotional Illustration ── */}
          <div className="flex-1 relative w-full mt-4 lg:mt-0 select-none max-w-[540px] lg:max-w-[580px] mx-auto flex items-center justify-center">
            <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center">
              <div className="w-[300px] h-[300px] sm:w-[440px] sm:h-[440px] rounded-full bg-gradient-to-tr from-[#D6B66C]/20 via-[#A20D22]/10 to-transparent blur-[70px]" />
            </div>
            <img
              src="/assets/christmas-hero-card.png"
              alt="D.CARD Christmas Edition promotional illustration featuring festive gift box, Santa hat, and Christmas tree"
              width="864"
              height="711"
              fetchpriority="high"
              decoding="async"
              className="relative z-10 w-full h-auto max-h-[420px] sm:max-h-[480px] lg:max-h-[520px] object-contain drop-shadow-md select-none pointer-events-none"
            />
          </div>
        </div>

        {/* ── Bottom Feature Highlights Strip (Matching Reference) ── */}
        <div className="mx-auto max-w-6xl mt-10 pt-6 border-t border-[#D6B66C]/30 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 relative z-20">
          {[
            { icon: CreditCard, label: isHindi ? 'शीर्ष बैंकों की तुलना' : 'Compare Top Banks' },
            { icon: Sparkles, label: isHindi ? 'मुख्य लाभ जांचें' : 'Check Key Benefits' },
            { icon: Landmark, label: isHindi ? 'शुल्क और फीस जानें' : 'Know Charges & Fees' },
            { icon: ArrowRight, label: isHindi ? 'सही निर्णय लें' : 'Make Informed Decisions' }
          ].map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div key={idx} className="flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-xl bg-[#A20D22]/10 dark:bg-[#A20D22]/25 border border-[#A20D22]/20 flex items-center justify-center shrink-0">
                  <IconComp className="w-4 h-4 text-[#A20D22] dark:text-[#D6B66C]" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#17231E] dark:text-[#F7F3ED]">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Fixed Floating Bottom-Right D.CARD AI Assistance Pill ── */}
        <Link
          to="/ai-advisor"
          className="fixed bottom-6 right-6 z-40 hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#A20D22] hover:bg-[#800E20] text-white border border-[#D6B66C]/50 shadow-lg hover:scale-105 transition-all text-xs font-bold select-none cursor-pointer group"
          title="D.CARD AI Assistance"
        >
          <Bot className="w-4 h-4 text-[#D6B66C] group-hover:rotate-12 transition-transform" />
          <span>{isHindi ? 'डी.कार्ड एआई सहायता' : 'D.CARD AI Assistance'}</span>
          <Sparkles className="w-3.5 h-3.5 text-[#D6B66C] animate-pulse" />
        </Link>
      </section>
    );
  }

  return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSavingsClick = () => {
    if (!user) {
      if (openAuthModal) openAuthModal('login', '/savings-accounts');
    } else {
      navigate('/savings-accounts');
    }
  };

  const handleCardsClick = () => {
    if (!user) {
      if (openAuthModal) openAuthModal('login', '/cards');
    } else {
      navigate('/cards');
    }
  };

  if (isChristmasActive) {
    return (
      <section
        id="home"
        className="relative z-30 px-4 sm:px-6 lg:px-8 pt-12 pb-10 md:pt-16 md:pb-14 bg-gradient-to-b from-[#F7F3ED] via-[#FFFFFF] to-[#F7F3ED] dark:from-[#120A0D] dark:via-[#181014] dark:to-[#120A0D] border-b border-[#D6B66C]/35 overflow-hidden"
      >
        {/* Animated Santa Claus & Sleigh at upper edge */}
        <SantaSleighAnimation />

        <div className="mx-auto max-w-7xl relative z-20 flex flex-col lg:flex-row items-center gap-8 lg:gap-12 text-left">
          {/* ── Left Column: Christmas Greeting, Serif Headline, CTAs & Search ── */}
          <div className="flex-1 flex flex-col items-start w-full space-y-5">
            <div className="inline-flex items-center gap-2 select-none">
              <span
                className="text-2xl sm:text-3xl font-bold text-[#A20D22] dark:text-[#F43F5E] italic tracking-tight"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
              >
                {isHindi ? 'इस क्रिसमस,' : 'This Christmas,'}
              </span>
              <Sparkles className="w-5 h-5 text-[#D6B66C] animate-pulse" />
            </div>

            <h1 className="w-full text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight font-serif text-[#17231E] dark:text-[#F7F3ED] text-left">
              {isHindi
                ? 'D.CARD के साथ समझदारी से बैंकिंग चुनें'
                : 'Make Smarter Banking Choices with D.CARD'}
            </h1>

            <div className="flex items-center gap-3 w-full max-w-sm">
              <div className="h-[1px] flex-1 bg-gradient-to-r from-[#A20D22]/50 to-[#D6B66C]/40" />
              <span className="text-[#D6B66C] text-sm select-none">❄</span>
              <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#D6B66C]/40" />
            </div>

            <p className="max-w-xl text-base sm:text-lg text-[#45534D] dark:text-[#D6C7C2] leading-relaxed font-sans font-normal text-left">
              {isHindi
                ? 'डेबिट कार्ड, बचत खाते और चालू खातों की तुलना करें, चुनें और खोजें — एक ही स्थान पर।'
                : 'Compare, choose and discover debit cards, savings accounts and current accounts — all in one place.'}
            </p>

            {/* Christmas CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1 w-full max-w-xl">
              <button
                onClick={handleSavingsClick}
                className="px-7 py-3.5 rounded-full bg-[#A20D22] hover:bg-[#800E20] text-white text-xs sm:text-sm font-bold tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] whitespace-nowrap group"
              >
                <span>{isHindi ? 'बैंकिंग उत्पाद देखें' : 'Explore Banking Products'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                onClick={handleCardsClick}
                className="px-7 py-3.5 rounded-full bg-white hover:bg-[#F7F3ED] dark:bg-[#1C1216] dark:hover:bg-[#26181D] text-[#17231E] dark:text-[#F7F3ED] text-xs sm:text-sm font-bold tracking-wide shadow-sm hover:shadow-md border border-[#D6B66C]/70 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] whitespace-nowrap group"
              >
                <CreditCard className="w-4 h-4 text-[#A20D22] dark:text-[#D6B66C] shrink-0" />
                <span>{isHindi ? 'डेबिट कार्ड्स तुलना करें' : 'Compare Debit Cards'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A20D22] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            {/* Global Search Input */}
            <div className="w-full max-w-lg select-none relative z-50 pt-1">
              <GlobalSearchInput
                query={query}
                setQuery={setQuery}
                onSearchSubmit={onSearchSubmit}
                onViewDetails={onViewDetails}
              />
            </div>
          </div>

          {/* ── Right Column: Festive Christmas D.CARD Promotional Illustration ── */}
          <div className="flex-1 relative w-full mt-4 lg:mt-0 select-none max-w-[540px] lg:max-w-[580px] mx-auto flex items-center justify-center">
            <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center">
              <div className="w-[300px] h-[300px] sm:w-[440px] sm:h-[440px] rounded-full bg-gradient-to-tr from-[#D6B66C]/20 via-[#A20D22]/10 to-transparent blur-[70px]" />
            </div>
            <img
              src="/assets/christmas-hero-card.png"
              alt="D.CARD Christmas Edition promotional illustration featuring festive gift box, Santa hat, and Christmas tree"
              width="864"
              height="711"
              fetchpriority="high"
              decoding="async"
              className="relative z-10 w-full h-auto max-h-[420px] sm:max-h-[480px] lg:max-h-[520px] object-contain drop-shadow-md select-none pointer-events-none"
            />
          </div>
        </div>

        {/* ── Bottom Feature Highlights Strip (Matching Reference) ── */}
        <div className="mx-auto max-w-6xl mt-10 pt-6 border-t border-[#D6B66C]/30 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 relative z-20">
          {[
            { icon: CreditCard, label: isHindi ? 'शीर्ष बैंकों की तुलना' : 'Compare Top Banks' },
            { icon: Sparkles, label: isHindi ? 'मुख्य लाभ जांचें' : 'Check Key Benefits' },
            { icon: Landmark, label: isHindi ? 'शुल्क और फीस जानें' : 'Know Charges & Fees' },
            { icon: ArrowRight, label: isHindi ? 'सही निर्णय लें' : 'Make Informed Decisions' }
          ].map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div key={idx} className="flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-xl bg-[#A20D22]/10 dark:bg-[#A20D22]/25 border border-[#A20D22]/20 flex items-center justify-center shrink-0">
                  <IconComp className="w-4 h-4 text-[#A20D22] dark:text-[#D6B66C]" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#17231E] dark:text-[#F7F3ED]">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Fixed Floating Bottom-Right D.CARD AI Assistance Pill ── */}
        <Link
          to="/ai-advisor"
          className="fixed bottom-6 right-6 z-40 hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#A20D22] hover:bg-[#800E20] text-white border border-[#D6B66C]/50 shadow-lg hover:scale-105 transition-all text-xs font-bold select-none cursor-pointer group"
          title="D.CARD AI Assistance"
        >
          <Bot className="w-4 h-4 text-[#D6B66C] group-hover:rotate-12 transition-transform" />
          <span>{isHindi ? 'डी.कार्ड एआई सहायता' : 'D.CARD AI Assistance'}</span>
          <Sparkles className="w-3.5 h-3.5 text-[#D6B66C] animate-pulse" />
        </Link>
      </section>
    );
  }

  return (
    <section 
      id="home" 
      className="relative z-30 px-4 sm:px-6 lg:px-8 pt-10 pb-16 md:pt-14 md:pb-22 bg-gradient-to-b from-[#FAF9F4] via-[#FFFFFF] to-[#FAF9F4] dark:from-[#0C1813] dark:via-[#13241C] dark:to-[#0C1813] border-b border-[#DCE9E1] dark:border-[#1F382B] overflow-hidden"
    >
      <div className="mx-auto max-w-7xl relative z-20 flex flex-col lg:flex-row items-center gap-10 lg:gap-14 text-left">

        {/* ── Left Column: Editorial Fintech Headline, Subtitle, CTAs & Search ── */}
        <div className="flex-1 flex flex-col items-start w-full space-y-6">
          
          {/* Badge: Banking Product Discovery Platform */}
          <span className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold tracking-widest uppercase border border-[#DCE9E1] bg-[#EEF4EE] text-[#006B50] dark:bg-[#1A2E24] dark:text-[#34D399] dark:border-[#1F382B] shadow-2xs select-none">
            <span>⚡</span>
            <span>{t('home.discoveryBadge', 'BANKING PRODUCT DISCOVERY PLATFORM')}</span>
          </span>

          {/* Core Headline in Elegant Serif Typography */}
          <h1 className="w-full text-4xl sm:text-5xl lg:text-[58px] font-bold leading-[1.08] sm:leading-[1.06] tracking-tight font-serif text-left">
            <span className="block text-[#123C30] dark:text-white">
              {isHindi ? 'तुलना करें और चुनें' : 'Compare & Choose'}
            </span>
            <span className="block text-[#006B50] dark:text-[#159B72] italic font-semibold mt-1">
              {isHindi ? 'सर्वश्रेष्ठ बैंकिंग उत्पाद।' : 'Finest Banking Products.'}
            </span>
          </h1>

          <p className="max-w-xl text-base sm:text-lg text-[#45534D] dark:text-[#B8C9BF] leading-relaxed font-sans font-normal text-left">
            {t('home.heroSubtitle', 'Explore and compare savings accounts and debit cards from leading banks in one place.')}
          </p>

          {/* Primary & Secondary CTAs with Emerald-Green Styling and White Text */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1 w-full max-w-lg">
            {/* Primary CTA: Explore Savings Accounts */}
            <button
              onClick={handleSavingsClick}
              className="flex-1 px-6 py-3.5 rounded-xl bg-[#006B50] hover:bg-[#064E3B] text-white text-xs sm:text-sm font-bold tracking-wide uppercase shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] group"
            >
              <Landmark className="w-4 h-4 text-emerald-200 group-hover:scale-110 transition-transform" />
              <span>{isHindi ? 'बचत खाते देखें →' : 'EXPLORE SAVINGS ACCOUNTS →'}</span>
            </button>

            {/* Secondary CTA: Explore Debit Cards (White button with dark green border matching reference mockup) */}
            <button
              onClick={handleCardsClick}
              className="flex-1 px-6 py-3.5 rounded-xl bg-white hover:bg-[#FAF9F4] dark:bg-[#13241C] dark:hover:bg-[#1A2E24] text-[#123C30] dark:text-white text-xs sm:text-sm font-bold tracking-wide uppercase shadow-sm hover:shadow-md border border-[#123C30]/40 dark:border-[#34D399]/40 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 min-h-[48px] group"
            >
              <CreditCard className="w-4 h-4 text-[#006B50] dark:text-[#34D399] group-hover:scale-110 transition-transform" />
              <span>{isHindi ? 'डेबिट कार्ड्स देखें' : 'EXPLORE DEBIT CARDS'}</span>
            </button>
          </div>

          {/* Global Search Input Component with White/Pale-Mint Input & Emerald Search Button */}
          <div className="w-full max-w-lg select-none relative z-50 pt-1">
            <GlobalSearchInput 
              query={query} 
              setQuery={setQuery} 
              onSearchSubmit={onSearchSubmit}
              onViewDetails={onViewDetails} 
            />
          </div>

        </div>

        {/* ── Right Column: High-Quality Realistic Portrait of Woman with D.CARD ── */}
        <HeroVisual isMobile={isMobile} />
      </div>

      {/* ── Fixed Floating Bottom-Right D.CARD AI Assistance Pill ── */}
      <Link
        to="/ai-advisor"
        className="fixed bottom-6 right-6 z-40 hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#006B50] hover:bg-[#064E3B] text-white border border-[#34D399]/40 shadow-lg hover:shadow-emerald-900/30 hover:scale-105 transition-all text-xs font-bold select-none cursor-pointer group"
        title="D.CARD AI Assistance"
      >
        <Bot className="w-4 h-4 text-emerald-200 group-hover:rotate-12 transition-transform" />
        <span>{isHindi ? 'डी.कार्ड एआई सहायता' : 'D.CARD AI Assistance'}</span>
        <Sparkles className="w-3.5 h-3.5 text-[#34D399] animate-pulse" />
      </Link>
    </section>
  );
}

export default HeroSection;
