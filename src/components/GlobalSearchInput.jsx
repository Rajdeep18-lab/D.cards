import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, 
  X, 
  Building2, 
  CreditCard, 
  Percent, 
  Clock, 
  Trash2, 
  ChevronRight, 
  Landmark, 
  Sparkles, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight,
  Briefcase
} from 'lucide-react';
import { debitCards } from '../data/mockData';
import { savingsAccounts, getAssociatedDebitCards } from '../data/mockSavingsAccounts';
import { currentAccounts, getAssociatedDebitCardForCurrentAccount } from '../data/currentAccounts/index.js';
import { getCoveredBanksDirectory, canonicalBankName } from '../utils/bankDirectoryUtils';
import BankLogo from './BankLogo';
import { formatInterestRate, formatMinimumBalance } from '../utils/bankingDataFormatter';
import { useLanguage } from '../context/LanguageContext';

const RECENT_SEARCHES_KEY = 'dcard_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

const DEFAULT_SUGGESTIONS = [
  "SBI",
  "Student Account",
  "Zero Balance",
  "RuPay",
  "Lounge Access"
];

function GlobalSearchInput({ query = '', setQuery = () => {}, onSearchSubmit = null, onViewDetails = null }) {
  const navigate = useNavigate();
  const searchContainerRef = useRef(null);
  const { t } = useLanguage();

  const [searchTerm, setSearchTerm] = useState(query);
  const [debouncedTerm, setDebouncedTerm] = useState(query);
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);

  // Load recent searches on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (saved) {
        setRecentSearches(JSON.parse(saved));
      }
    } catch (e) {
      console.warn("Failed to load recent searches", e);
    }
  }, []);

  // Save term to recent searches
  const saveRecentSearch = (term) => {
    const clean = String(term || '').trim();
    if (!clean || clean.length < 2) return;

    setRecentSearches(prev => {
      const filtered = prev.filter(s => s.toLowerCase() !== clean.toLowerCase());
      const updated = [clean, ...filtered].slice(0, MAX_RECENT_SEARCHES);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const removeRecentSearch = (termToRemove, e) => {
    if (e) e.stopPropagation();
    setRecentSearches(prev => {
      const updated = prev.filter(s => s !== termToRemove);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch (err) {}
      return updated;
    });
  };

  const clearAllRecentSearches = (e) => {
    if (e) e.stopPropagation();
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (err) {}
  };

  // Debounce search input (200ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTerm(searchTerm);
      if (typeof setQuery === 'function') {
        setQuery(searchTerm);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchTerm, setQuery]);

  // Sync external query prop
  useEffect(() => {
    if (query !== searchTerm) {
      setSearchTerm(query);
    }
  }, [query]);

  // Click outside listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Covered Banks dataset
  const coveredBanks = useMemo(() => getCoveredBanksDirectory(), []);

  // Relevance Scoring & Categorized Filtering Algorithm (supports multi-term & bank alias matching)
  const searchResults = useMemo(() => {
    const q = debouncedTerm.trim().toLowerCase();
    if (!q) return { banks: [], cards: [], accounts: [], currentAccounts: [] };

    const terms = q.split(/\s+/).filter(Boolean);
    const expandAlias = (term) => {
      if (term === 'sbi') return ['sbi', 'state bank of india'];
      if (term === 'bob') return ['bob', 'bank of baroda', 'baroda'];
      if (term === 'pnb') return ['pnb', 'punjab national bank'];
      if (term === 'boi') return ['boi', 'bank of india'];
      if (term === 'iob') return ['iob', 'indian overseas bank'];
      if (term === 'ubi') return ['ubi', 'union bank of india'];
      if (term === 'ippb') return ['ippb', 'india post payments bank'];
      if (term === 'sfb') return ['sfb', 'small finance bank'];
      return [term];
    };
    const matchesAllTerms = (haystack) =>
      terms.every(term => expandAlias(term).some(alias => haystack.includes(alias)));

    // 1. Filter Banks (name, category, top features, canonical aliases)
    const seenBankKeys = new Set();
    const matchedBanks = coveredBanks.map(b => {
      const bName = String(b?.name || '').toLowerCase();
      const bCat = String(b?.ownershipType || '').toLowerCase();
      const bFeatures = Array.isArray(b?.features) ? b.features.join(' ').toLowerCase() : '';
      const haystack = `${bName} ${bCat} ${bFeatures} ${canonicalBankName(b?.name || '').toLowerCase()}`;
      if (!matchesAllTerms(haystack)) return { item: b, score: 0 };

      let score = 40;
      if (bName === q) score += 100;
      else if (bName.startsWith(q)) score += 80;
      else if (bName.includes(q)) score += 60;
      else if (expandAlias(q).some(alias => bName.includes(alias))) score += 70;
      if (bCat.includes(q)) score += 25;
      return { item: b, score };
    }).filter(x => {
      if (x.score <= 0) return false;
      const key = canonicalBankName(x.item?.name || '').toLowerCase();
      if (seenBankKeys.has(key)) return false;
      seenBankKeys.add(key);
      return true;
    }).sort((a, b) => b.score - a.score).map(x => x.item).slice(0, 5);

    // 2. Filter Debit Cards (multi-term, alias-aware, deduplicated)
    const seenCardKeys = new Set();
    const matchedCards = debitCards.map(c => {
      const name = String(c?.cardName || c?.name || '').toLowerCase();
      const bank = String(c?.bank || c?.bankName || '').toLowerCase();
      const cBank = canonicalBankName(c?.bank || c?.bankName || '').toLowerCase();
      const network = String(c?.network || '').toLowerCase();
      const cat = String(c?.category || c?.cardVariant || '').toLowerCase();
      const lounge = String(c?.loungeAccess || c?.lounge_access || '').toLowerCase();
      const benefits = String(c?.benefits || '').toLowerCase();
      const featuresStr = Array.isArray(c?.features) ? c.features.join(' ').toLowerCase() : '';
      const haystack = `${name} ${bank} ${cBank} ${network} ${cat} ${lounge} ${benefits} ${featuresStr}`;
      if (!matchesAllTerms(haystack)) return { item: c, score: 0 };

      let score = 30;
      if (name === q) score += 100;
      else if (name.startsWith(q)) score += 80;
      else if (name.includes(q)) score += 60;
      else if (bank.includes(q) || cBank.includes(q)) score += 50;

      if (q.includes("rupay") && (network.includes("rupay") || name.includes("rupay"))) score += 40;
      if (q.includes("visa") && (network.includes("visa") || name.includes("visa"))) score += 40;
      if (q.includes("mastercard") && (network.includes("mastercard") || name.includes("mastercard"))) score += 40;
      if (q.includes("lounge") && lounge && !lounge.startsWith("no") && !lounge.includes("not available")) score += 40;
      if (q.includes("international") && (c?.international || c?.internationalUsage)) score += 40;
      if ((q.includes("zero fee") || q.includes("free")) && (c?.annualFee === 0 || String(c?.annualFee || '').toLowerCase().includes("free"))) score += 40;

      return { item: c, score };
    }).filter(x => {
      if (x.score <= 0) return false;
      const key = `${String(x.item?.bank || '').toLowerCase()}|${String(x.item?.cardName || x.item?.name || '').toLowerCase()}`;
      if (seenCardKeys.has(key)) return false;
      seenCardKeys.add(key);
      return true;
    }).sort((a, b) => b.score - a.score).map(x => x.item).slice(0, 6);

    // 3. Filter Savings Accounts (multi-term, alias-aware, deduplicated)
    const seenSavingsKeys = new Set();
    const matchedAccounts = savingsAccounts.map(s => {
      const name = String(s?.accountName || s?.variant_name || s?.account_name || '').toLowerCase();
      const bank = String(s?.bank || s?.bank_name || '').toLowerCase();
      const cBank = canonicalBankName(s?.bank || s?.bank_name || '').toLowerCase();
      const type = String(s?.accountType || s?.account_type || '').toLowerCase();
      const cardName = String(s?.associatedDebitCardName || '').toLowerCase();
      const benefits = Array.isArray(s?.keyBenefits) ? s.keyBenefits.join(' ').toLowerCase() : (Array.isArray(s?.benefits) ? s.benefits.join(' ').toLowerCase() : '');
      const zeroTag = (s?.isZeroBalance || s?.minimumBalanceValue === 0) ? 'zero balance zero min 0 balance' : '';
      const onlineTag = (s?.isOnlineOpening || s?.isDigital) ? 'online video kyc digital' : '';
      const haystack = `${name} ${bank} ${cBank} ${type} ${cardName} ${benefits} ${zeroTag} ${onlineTag} savings`;
      if (!matchesAllTerms(haystack)) return { item: s, score: 0 };

      let score = 30;
      if (name === q) score += 100;
      else if (name.startsWith(q)) score += 80;
      else if (name.includes(q)) score += 60;
      else if (bank.includes(q) || cBank.includes(q)) score += 50;

      if ((q.includes("zero balance") || q.includes("zero min")) && (s?.isZeroBalance || s?.minimumBalanceValue === 0)) score += 45;
      if (q.includes("student") && (s?.isStudent || type.includes("student"))) score += 45;
      if (q.includes("salary") && (s?.isSalary || type.includes("salary"))) score += 45;
      if (q.includes("senior") && (s?.isSeniorCitizen || type.includes("senior"))) score += 45;
      if ((q.includes("online") || q.includes("video kyc") || q.includes("digital")) && (s?.isOnlineOpening || s?.isDigital)) score += 40;

      return { item: s, score };
    }).filter(x => {
      if (x.score <= 0) return false;
      const key = String(x.item?.id || x.item?.product_id || `${x.item?.bank}|${x.item?.accountName}`);
      if (seenSavingsKeys.has(key)) return false;
      seenSavingsKeys.add(key);
      return true;
    }).sort((a, b) => b.score - a.score).map(x => x.item).slice(0, 5);

    // 4. Filter Current Accounts (multi-term, alias-aware, deduplicated)
    const seenCurrentKeys = new Set();
    const matchedCurrentAccounts = (currentAccounts || []).map(c => {
      const name = String(c?.accountName || c?.variant_name || '').toLowerCase();
      const bank = String(c?.bankName || c?.bank || '').toLowerCase();
      const cBank = canonicalBankName(c?.bankName || c?.bank || '').toLowerCase();
      const type = String(c?.accountType || '').toLowerCase();
      const suitable = String(c?.suitableFor || '').toLowerCase();
      const benefits = Array.isArray(c?.keyBenefits) ? c.keyBenefits.join(' ').toLowerCase() : (Array.isArray(c?.benefits) ? c.benefits.join(' ').toLowerCase() : '');
      const constitution = Array.isArray(c?.businessConstitution) ? c.businessConstitution.join(' ').toLowerCase() : '';
      const haystack = `${name} ${bank} ${cBank} ${type} ${suitable} ${benefits} ${constitution} current business commercial`;
      if (!matchesAllTerms(haystack)) return { item: c, score: 0 };

      let score = 30;
      if (name === q) score += 100;
      else if (name.startsWith(q)) score += 80;
      else if (name.includes(q)) score += 60;
      else if (bank.includes(q) || cBank.includes(q)) score += 50;

      if (q.includes("startup") && (type.includes("startup") || suitable.includes("startup"))) score += 45;
      if (q.includes("proprietor") && constitution.includes("proprietor")) score += 45;
      if (q.includes("pvt ltd") && constitution.includes("private limited")) score += 45;

      return { item: c, score };
    }).filter(x => {
      if (x.score <= 0) return false;
      const key = String(x.item?.id || x.item?.product_id || `${x.item?.bankName}|${x.item?.accountName}`);
      if (seenCurrentKeys.has(key)) return false;
      seenCurrentKeys.add(key);
      return true;
    }).sort((a, b) => b.score - a.score).map(x => x.item).slice(0, 5);

    return {
      banks: matchedBanks,
      cards: matchedCards,
      accounts: matchedAccounts,
      currentAccounts: matchedCurrentAccounts
    };
  }, [debouncedTerm, coveredBanks]);

  const totalResultsCount = searchResults.banks.length + searchResults.cards.length + searchResults.accounts.length + (searchResults.currentAccounts ? searchResults.currentAccounts.length : 0);
  const isQueryActive = debouncedTerm.trim().length > 0;

  const handleItemSelect = (action) => {
    saveRecentSearch(debouncedTerm);
    setIsFocused(false);
    action();
  };

  const handleSuggestionClick = (sug) => {
    setSearchTerm(sug);
    setDebouncedTerm(sug);
    saveRecentSearch(sug);
  };

  const handleExecuteSearchSubmit = () => {
    saveRecentSearch(searchTerm);
    setIsFocused(false);
    if (onSearchSubmit) {
      onSearchSubmit(searchTerm);
    } else {
      navigate('/cards');
    }
  };

  return (
    <div ref={searchContainerRef} className="w-full relative z-40 select-none">
      {/* ── Search Input Box (White/Pale-Mint with Soft Sage Border & Deep Emerald Button) ── */}
      <div className="flex items-center gap-2 bg-white dark:bg-[#13241C] p-1.5 sm:p-2 rounded-2xl border border-[#DCE9E1] dark:border-[#1F382B] shadow-[0_4px_24px_rgba(6,78,59,0.06)] hover:border-[#006B50]/50 focus-within:border-[#006B50] focus-within:ring-2 focus-within:ring-[#006B50]/15 transition-all">
        <div className="relative flex-1 flex items-center pl-3">
          <Search className="w-4 h-4 text-[#006B50] dark:text-[#159B72] shrink-0" />
          <input
            type="text"
            value={searchTerm}
            onFocus={() => setIsFocused(true)}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleExecuteSearchSubmit();
              }
            }}
            placeholder={t('search.placeholder', "Search banks, savings accounts, debit cards or features...")}
            className="w-full bg-transparent border-none text-xs sm:text-sm font-medium pl-2.5 py-3 outline-none text-[#123C30] dark:text-white placeholder-[#45534D]/60"
          />

          {/* Clear X Button */}
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm('');
                setDebouncedTerm('');
                if (typeof setQuery === 'function') setQuery('');
              }}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors mr-2 cursor-pointer"
              title={t('common.clear', "Clear search")}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          onClick={handleExecuteSearchSubmit}
          className="px-5 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-[#0B1A14] hover:bg-[#132B21] text-white text-xs sm:text-sm font-bold tracking-wide uppercase shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
        >
          <span>{t('common.search', "SEARCH")}</span>
          <ArrowRight className="w-4 h-4 text-[#F59E0B]" />
        </button>
      </div>

      {/* ── Categorized Search Panel Dropdown ── */}
      <AnimatePresence>
        {isFocused && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.99 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 right-0 mt-2 rounded-3xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-[0_20px_60px_rgba(15,23,42,0.25)] z-50 overflow-hidden backdrop-blur-2xl text-left"
          >
            {/* Case 1: Empty Search Input -> Show Recent Searches & Popular Suggestions */}
            {!isQueryActive && (
              <div className="p-5 space-y-4 text-xs">
                {recentSearches.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#006B50]" /> {t('search.recentSearches', "Recent Searches")}
                      </span>
                      <button
                        onClick={clearAllRecentSearches}
                        className="text-[10.5px] font-bold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> {t('search.clearRecent', "Clear All")}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSuggestionClick(item)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#FAF9F4] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold border border-slate-200 dark:border-slate-700 transition-all cursor-pointer flex items-center gap-2 group"
                        >
                          <span>{item}</span>
                          <button
                            onClick={(e) => removeRecentSearch(item, e)}
                            className="text-slate-400 hover:text-rose-500 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> {t('search.suggestedFeatures', 'Suggested Features')}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {DEFAULT_SUGGESTIONS.map((sug, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSuggestionClick(sug)}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF9F4] dark:bg-slate-800 text-[#006B50] dark:text-[#159B72] font-bold border border-[#006B50]/20 hover:bg-[#006B50] hover:text-white transition-all cursor-pointer shadow-xs active:scale-95"
                      >
                        💡 {sug}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Case 2: Active Query with Results -> Show Grouped Categorized Cards */}
            {isQueryActive && totalResultsCount > 0 && (
              <div className="p-4 space-y-4 text-xs max-h-[min(580px,75vh)] overflow-y-auto custom-scrollbar">
                
                {/* 🏦 BANKS CATEGORY */}
                {searchResults.banks.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-[10.5px] font-black uppercase tracking-wider text-[#006B50] dark:text-[#159B72] flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#006B50]" /> {t('search.banks', 'Banks')} ({searchResults.banks.length})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {searchResults.banks.map(b => (
                        <div
                          key={b.bankId || b.id}
                          onClick={() => handleItemSelect(() => navigate(`/banks/${b.bankId || b.id}`))}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#006B50] transition-all cursor-pointer flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-2.5">
                            <BankLogo bankName={b.name} size="sm" />
                            <div>
                              <h4 className="font-extrabold text-slate-800 dark:text-white group-hover:text-[#006B50] transition-colors leading-tight">
                                {b.name}
                              </h4>
                              <span className="text-[10px] text-slate-400 font-bold block">
                                {b.cardCount} {t('nav.debitCards', 'Debit Cards')} • {b.accountCount || 0} {t('nav.savingsAccounts', 'Savings')}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 💳 DEBIT CARDS CATEGORY */}
                {searchResults.cards.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-[10.5px] font-black uppercase tracking-wider text-[#006B50] dark:text-[#159B72] flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-[#006B50]" /> {t('search.debitCards', 'Debit Cards')} ({searchResults.cards.length})
                      </span>
                    </div>

                    <div className="space-y-2">
                      {searchResults.cards.map(c => (
                        <div
                          key={c.id}
                          onClick={() => handleItemSelect(() => {
                            if (onViewDetails) onViewDetails(c);
                            else navigate('/cards');
                          })}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#006B50] transition-all cursor-pointer flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#123C30] to-[#006B50] text-white flex items-center justify-center font-bold text-xs shrink-0">
                              <CreditCard className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-extrabold text-slate-800 dark:text-white group-hover:text-[#006B50] transition-colors leading-tight">
                                  {c.cardName}
                                </h4>
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-[#006B50]/10 text-[#006B50]">
                                  {c.network || 'Visa'}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                                {c.bank} • {t('debitCards.annualFee', 'Fee')}: {c.annualFee === 0 ? t('common.free', 'Free') : `₹${c.annualFee}`} • {t('debitCards.loungeAccess', 'Lounge')}: {c.loungeAccess || t('common.no', 'No')}
                              </span>
                            </div>
                          </div>

                          <span className="text-[11px] font-extrabold text-[#006B50] dark:text-[#159B72] group-hover:underline flex items-center gap-0.5 shrink-0">
                            {t('search.viewSpecs', 'Specs')} <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 🏦 SAVINGS ACCOUNTS CATEGORY */}
                {searchResults.accounts.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-[10.5px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-emerald-500" /> {t('search.savingsAccounts', 'Savings Accounts')} ({searchResults.accounts.length})
                      </span>
                    </div>

                    <div className="space-y-2">
                      {searchResults.accounts.map(s => {
                        const targetId = s?.id || s?.product_id;
                        const associatedCards = getAssociatedDebitCards(s);
                        const cardName = associatedCards.length > 0 ? (associatedCards[0].card_name || associatedCards[0].cardName) : 'Debit card information not available';

                        return (
                          <div
                            key={s.id || s.product_id}
                            onClick={() => {
                              if (targetId) {
                                handleItemSelect(() => navigate(`/savings-accounts/${targetId}`));
                              }
                            }}
                            className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                                <Percent className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h4 className="font-extrabold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors leading-tight">
                                    {s.accountName}
                                  </h4>
                                  {s.isZeroBalance && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                      Zero Bal
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                                  {s.bank} • {t('compare.metricInterest', 'Rate')}: {formatInterestRate(s.interestRate, s).display} • {t('accountDetail.minBalance', 'Min')}: {formatMinimumBalance(s.minimumBalance, s).display} • {t('accountDetail.linkedCard', 'Linked')}: {cardName}
                                </span>
                              </div>
                            </div>

                            <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 group-hover:underline flex items-center gap-0.5 shrink-0">
                              {t('common.view', 'View')} <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 💼 CURRENT ACCOUNTS CATEGORY */}
                {searchResults.currentAccounts && searchResults.currentAccounts.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-[10.5px] font-black uppercase tracking-wider text-[#006B50] dark:text-[#159B72] flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4 text-[#159B72]" /> {t('search.currentAccounts', 'Current Accounts')} ({searchResults.currentAccounts.length})
                      </span>
                    </div>

                    <div className="space-y-2">
                      {searchResults.currentAccounts.map(c => {
                        const targetId = c?.id || c?.product_id;
                        const linkedCard = getAssociatedDebitCardForCurrentAccount(c);
                        const cardName = linkedCard ? (linkedCard.name || linkedCard.card_name || linkedCard.cardName) : 'Debit card association not specified';

                        return (
                          <div
                            key={c.id || c.product_id}
                            onClick={() => {
                              if (targetId) {
                                handleItemSelect(() => navigate(`/current-accounts/${targetId}`));
                              }
                            }}
                            className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#159B72] transition-all cursor-pointer flex items-center justify-between gap-3 group"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#006B50] to-[#064E3B] text-white flex items-center justify-center font-bold text-xs shrink-0">
                                <Briefcase className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h4 className="font-extrabold text-slate-800 dark:text-white group-hover:text-[#006B50] transition-colors leading-tight">
                                    {c.accountName}
                                  </h4>
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-[#159B72]/10 text-[#006B50] border border-[#159B72]/20">
                                    {t('nav.currentAccounts', 'Current Account')}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                                  {c.bankName || c.bank} • MAB: {formatMinimumBalance(c.minimumBalance, c).display} • {t('currentDetail.freeCheques', 'Cheques')}: {c.freeChequeLeaves || 'Included'} • {t('currentDetail.linkedCard', 'Linked')}: {cardName}
                                </span>
                              </div>
                            </div>

                            <span className="text-[11px] font-extrabold text-[#006B50] dark:text-[#159B72] group-hover:underline flex items-center gap-0.5 shrink-0">
                              {t('common.view', 'View')} <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Case 3: Active Query with NO Results -> Show Friendly Empty State + Suggestions */}
            {isQueryActive && totalResultsCount === 0 && (
              <div className="p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                  <Search className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-extrabold text-slate-800 dark:text-white text-sm">
                    {t('search.noResults', 'No matching results found for')} "{debouncedTerm}"
                  </h4>
                  <p className="text-xs text-slate-500 font-medium">
                    {t('search.tryAnotherTerm', 'Try searching for a bank, account type, card feature or benefit.')}
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap justify-center gap-2">
                  {DEFAULT_SUGGESTIONS.map((sug, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSuggestionClick(sug)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF9F4] dark:bg-slate-800 text-[#006B50] dark:text-[#159B72] border border-[#006B50]/20 hover:bg-[#006B50] hover:text-white transition-all cursor-pointer active:scale-95"
                    >
                      💡 {sug}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default GlobalSearchInput;
