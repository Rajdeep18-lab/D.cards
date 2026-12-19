import { savingsAccounts, getAssociatedDebitCards } from '../src/data/savingsAccounts/index.js';
import { currentAccounts, getAssociatedDebitCardsForCurrentAccount } from '../src/data/currentAccounts/index.js';
import { allMasterDebitCards, isLegacyAliasCard } from '../src/data/debitCardsData.js';
const activeMasterDebitCards = (allMasterDebitCards || []).filter(c => !isLegacyAliasCard(c));
import { bankCards } from '../src/data/mockData.js';

/**
 * Bank keyword lookup table for detecting bank mentions in user queries
 */
const BANK_LOOKUP = [
  { keys: ['sbi', 'state bank', 'state bank of india'], canonical: 'State Bank of India' },
  { keys: ['hdfc', 'hdfc bank'], canonical: 'HDFC Bank' },
  { keys: ['icici', 'icici bank'], canonical: 'ICICI Bank' },
  { keys: ['axis', 'axis bank'], canonical: 'Axis Bank' },
  { keys: ['kotak', 'kotak mahindra', 'kotak bank'], canonical: 'Kotak Mahindra Bank' },
  { keys: ['idfc', 'idfc first', 'idfc first bank'], canonical: 'IDFC FIRST Bank' },
  { keys: ['indusind', 'indusind bank'], canonical: 'IndusInd Bank' },
  { keys: ['pnb', 'punjab national', 'punjab national bank'], canonical: 'Punjab National Bank' },
  { keys: ['bob', 'bank of baroda', 'baroda'], canonical: 'Bank of Baroda' },
  { keys: ['canara', 'canara bank'], canonical: 'Canara Bank' },
  { keys: ['union bank', 'union bank of india'], canonical: 'Union Bank of India' },
  { keys: ['indian bank'], canonical: 'Indian Bank' },
  { keys: ['bank of india', 'boi'], canonical: 'Bank of India' },
  { keys: ['indian overseas bank', 'indian overseas', 'iob'], canonical: 'Indian Overseas Bank' },
  { keys: ['uco bank', 'uco'], canonical: 'UCO Bank' },
  { keys: ['central bank of india', 'central bank'], canonical: 'Central Bank of India' },
  { keys: ['punjab & sind bank', 'punjab and sind', 'psb'], canonical: 'Punjab & Sind Bank' },
  { keys: ['idbi bank', 'idbi'], canonical: 'IDBI Bank' },
  { keys: ['karnataka bank'], canonical: 'Karnataka Bank' },
  { keys: ['dcb bank', 'dcb'], canonical: 'DCB Bank' },
  { keys: ['south indian bank', 'south indian', 'sib'], canonical: 'South Indian Bank' },
  { keys: ['city union bank', 'city union', 'cub'], canonical: 'City Union Bank' },
  { keys: ['federal', 'federal bank'], canonical: 'Federal Bank' },
  { keys: ['rbl', 'rbl bank'], canonical: 'RBL Bank' },
  { keys: ['yes bank'], canonical: 'Yes Bank' },
  { keys: ['au small', 'au bank', 'au small finance'], canonical: 'AU Small Finance Bank' },
  { keys: ['equitas', 'equitas small finance'], canonical: 'Equitas Small Finance Bank' },
  { keys: ['ujjivan', 'ujjivan small finance'], canonical: 'Ujjivan Small Finance Bank' },
  { keys: ['jana small', 'jana sfb', 'jana small finance'], canonical: 'Jana Small Finance Bank' },
  { keys: ['esaf', 'esaf small finance'], canonical: 'ESAF Small Finance Bank' },
  { keys: ['suryoday', 'suryoday small finance'], canonical: 'Suryoday Small Finance Bank' },
  { keys: ['fi money', 'fi'], canonical: 'Fi Money' },
  { keys: ['jupiter'], canonical: 'Jupiter' },
  { keys: ['niyo'], canonical: 'Niyo' },
  { keys: ['freo'], canonical: 'Freo' },
  { keys: ['airtel', 'airtel payments bank'], canonical: 'Airtel Payments Bank' },
  { keys: ['india post', 'ippb', 'post bank'], canonical: 'India Post Payments Bank' }
];

/**
 * Detect banks mentioned in a query
 */
export function detectBanksInQuery(queryText = '') {
  const lower = String(queryText).toLowerCase();
  const matched = new Set();

  for (const entry of BANK_LOOKUP) {
    for (const k of entry.keys) {
      const regex = new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(lower)) {
        matched.add(entry.canonical);
        break;
      }
    }
  }

  return Array.from(matched);
}

/**
 * Search and filter relevant D.CARD products for AI prompt grounding
 */
export function getRelevantProductsForAI(query = '', conversationState = {}) {
  const cleanQuery = String(query || '').trim();
  const lower = cleanQuery.toLowerCase();

  // Detect banks from query or fallback to conversation history
  const queryBanks = detectBanksInQuery(lower);
  const targetBanks = queryBanks.length > 0 
    ? queryBanks 
    : (conversationState.lastMentionedBank ? [conversationState.lastMentionedBank] : []);

  // Intent flags (English, Hindi, Hinglish)
  const wantsZeroBalance = lower.includes('zero balance') || lower.includes('zero min') || lower.includes('0 balance') || lower.includes('no minimum balance') || lower.includes('zero mab') || lower.includes('zero amb') || lower.includes('जीरो बैलेंस') || lower.includes('शून्य बैलेंस') || lower.includes('जीरो') || lower.includes('शून्य');
  const wantsLowBalance = lower.includes('low minimum') || lower.includes('low balance') || lower.includes('lowest balance') || lower.includes('कम बैलेंस');
  const wantsStudent = lower.includes('student') || lower.includes('college') || lower.includes('youth') || lower.includes('छात्र') || lower.includes('विद्यार्थी');
  const wantsSalary = lower.includes('salary') || lower.includes('payroll') || lower.includes('corporate') || lower.includes('वेतन') || lower.includes('सैलरी');
  const wantsSenior = lower.includes('senior') || lower.includes('pension') || lower.includes('elderly') || lower.includes('वरिष्ठ') || lower.includes('पेंशन');
  const wantsWomen = lower.includes('women') || lower.includes('woman') || lower.includes('female') || lower.includes('महिला');
  const wantsOnlineKYC = lower.includes('online') || lower.includes('video kyc') || lower.includes('digital') || lower.includes('instant open') || lower.includes('ऑनलाइन');
  const wantsLounge = lower.includes('lounge') || lower.includes('airport') || lower.includes('लाउंज');
  const wantsZeroFeeCard = lower.includes('zero fee') || lower.includes('free card') || lower.includes('no annual fee') || lower.includes('मुफ्त') || lower.includes('फ्री');
  const wantsHighLimits = lower.includes('atm limit') || lower.includes('withdrawal limit') || lower.includes('high limit') || lower.includes('pos limit') || lower.includes('withdrawal') || lower.includes('withdraw') || lower.includes('daily limit') || lower.includes('cash limit') || lower.includes('सीमा');
  const wantsCurrentAccount = lower.includes('current account') || lower.includes('current accounts') || lower.includes('business account') || lower.includes('overdraft') || lower.includes('cheque') || lower.includes('cash deposit') || lower.includes('चालू खात') || lower.includes('नकद जमा') || lower.includes('व्यापार');
  const wantsDebitCard = lower.includes('debit card') || lower.includes('debit cards') || lower.includes('card') || lower.includes('visa') || lower.includes('rupay') || lower.includes('mastercard') || wantsLounge || wantsZeroFeeCard || lower.includes('डेबिट कार्ड') || lower.includes('कार्ड');
  const isComparison = lower.includes('compare') || lower.includes('vs') || lower.includes('versus') || lower.includes('difference between') || lower.includes('तुलना') || lower.includes('बनाम');

  // --- 1. Filter Savings Accounts ---
  let matchingSavings = [];
  const queryExplicitlyWantsCurrent = wantsCurrentAccount && !lower.includes('saving') && !lower.includes('bachat') && !lower.includes('बचत');

  if (!queryExplicitlyWantsCurrent) {
    if (targetBanks.length > 1) {
      // Comparison across multiple banks: pick top matching accounts from EACH bank
      const perBankLimit = Math.max(1, Math.floor(4 / targetBanks.length));
      for (const bank of targetBanks) {
        const bankAccounts = (savingsAccounts || [])
          .filter(acc => String(acc.bank || '').toLowerCase().includes(bank.toLowerCase()) || bank.toLowerCase().includes(String(acc.bank || '').toLowerCase()))
          .map(acc => {
            let score = 25;
            const accNameLower = String(acc.accountName || '').toLowerCase();
            const typeLower = String(acc.accountType || '').toLowerCase();
            if (lower.includes(accNameLower)) score += 20;
            if (wantsZeroBalance && (acc.isZeroBalance || acc.minimumBalanceValue === 0)) score += 20;
            if (wantsStudent && (acc.isStudent || typeLower.includes('student'))) score += 15;
            if (wantsSalary && (acc.isSalary || typeLower.includes('salary'))) score += 15;
            if (acc.isPopular) score += 5;
            return { account: acc, score };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, perBankLimit)
          .map(item => item.account);
        matchingSavings.push(...bankAccounts);
      }
    } else {
      matchingSavings = (savingsAccounts || []).map(acc => {
        let score = 0;
        const accNameLower = String(acc.accountName || '').toLowerCase();
        const bankLower = String(acc.bank || '').toLowerCase();
        const typeLower = String(acc.accountType || '').toLowerCase();

        // Bank match
        if (targetBanks.length === 1) {
          const tb = targetBanks[0].toLowerCase();
          if (bankLower.includes(tb) || tb.includes(bankLower)) {
            score += 30;
          } else {
            score -= 100;
          }
        }

        // Exact account name full match vs partial word match
        if (accNameLower && lower.includes(accNameLower)) {
          score += 45;
        } else if (accNameLower && accNameLower.split(' ').filter(w => w.length > 3).some(w => lower.includes(w))) {
          score += 15;
        }

        // Zero balance match
        if (wantsZeroBalance) {
          if (acc.isZeroBalance || acc.minimumBalanceValue === 0 || String(acc.minimumBalance || '').toLowerCase().includes('zero')) {
            score += 25;
          } else {
            score -= 15;
          }
        }

        // Low balance match
        if (wantsLowBalance) {
          if (acc.minimumBalanceValue !== undefined && acc.minimumBalanceValue <= 2500) {
            score += 15;
          }
        }

        // Specific category match
        if (wantsStudent && (acc.isStudent || typeLower.includes('student') || accNameLower.includes('student'))) score += 20;
        if (wantsSalary && (acc.isSalary || typeLower.includes('salary') || accNameLower.includes('salary'))) score += 20;
        if (wantsSenior && (acc.isSeniorCitizen || typeLower.includes('senior') || accNameLower.includes('senior'))) score += 20;
        if (wantsWomen && (acc.isWomenSpecial || typeLower.includes('women') || accNameLower.includes('women'))) score += 20;
        if (wantsOnlineKYC && (acc.isOnlineOpening || acc.isDigital)) score += 12;

        return {
          account: acc,
          score
        };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, isComparison ? 4 : 5)
      .map(item => item.account);

      // If no specific filters matched but query asked about savings
      if (matchingSavings.length === 0 && (lower.includes('saving') || lower.includes('bachat') || lower.includes('बचत') || lower.includes('खाता') || (targetBanks.length > 0 && !wantsDebitCard && !wantsCurrentAccount))) {
        matchingSavings = (savingsAccounts || []).filter(acc => {
          if (targetBanks.length > 0) {
            return targetBanks.some(b => String(acc.bank).toLowerCase().includes(b.toLowerCase()));
          }
          return true;
        }).slice(0, 4);
      }
    }
  }

  // --- 2. Filter Current Accounts ---
  let matchingCurrent = [];
  if (wantsCurrentAccount || (targetBanks.length > 0 && !wantsDebitCard && !lower.includes('saving'))) {
    if (targetBanks.length > 1) {
      const perBankLimit = Math.max(1, Math.floor(4 / targetBanks.length));
      for (const bank of targetBanks) {
        const bankCurrent = (currentAccounts || [])
          .filter(acc => String(acc.bank || '').toLowerCase().includes(bank.toLowerCase()) || bank.toLowerCase().includes(String(acc.bank || '').toLowerCase()))
          .slice(0, perBankLimit);
        matchingCurrent.push(...bankCurrent);
      }
    } else {
      matchingCurrent = (currentAccounts || []).map(acc => {
        let score = 0;
        const accNameLower = String(acc.accountName || '').toLowerCase();
        const bankLower = String(acc.bank || '').toLowerCase();

        if (targetBanks.length > 0) {
          if (targetBanks.some(b => bankLower.includes(b.toLowerCase()) || b.toLowerCase().includes(bankLower))) {
            score += 25;
          } else {
            score -= 100;
          }
        }

        if (lower.includes(accNameLower) || accNameLower.split(' ').some(w => w.length > 3 && lower.includes(w))) {
          score += 20;
        }

        if (wantsCurrentAccount) score += 15;

        return {
          account: acc,
          score
        };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(item => item.account);
    }
  }

  // --- 3. Filter Debit Cards ---
  let matchingDebitCards = [];

  // If specific savings accounts were matched, prioritize their strictly verified associated debit cards
  if (matchingSavings.length > 0 && !wantsCurrentAccount) {
    const linkedMap = new Map();
    // Prioritize the top matched account's linked debit cards
    for (const acc of matchingSavings.slice(0, 2)) {
      const linkedCards = getAssociatedDebitCards(acc) || [];
      for (const card of linkedCards) {
        if (!linkedMap.has(card.cardName || card.id)) {
          linkedMap.set(card.cardName || card.id, card);
        }
      }
    }
    if (linkedMap.size > 0) {
      matchingDebitCards = Array.from(linkedMap.values()).slice(0, 4);
    }
  }

  // If still empty or query was explicitly comparing cards across multiple banks
  if (matchingDebitCards.length === 0 || (isComparison && targetBanks.length > 1)) {
    if (targetBanks.length > 1) {
      const perBankLimit = Math.max(1, Math.floor(4 / targetBanks.length));
      for (const bank of targetBanks) {
        const bankCards = activeMasterDebitCards
          .filter(c => String(c.bank || '').toLowerCase().includes(bank.toLowerCase()) || bank.toLowerCase().includes(String(c.bank || '').toLowerCase()))
          .map(card => {
            let score = 25;
            const loungeLower = String(card.loungeAccess || '').toLowerCase();
            if (wantsLounge && (loungeLower.includes('lounge') || loungeLower.includes('yes') || loungeLower.includes('quarter'))) score += 20;
            if (wantsZeroFeeCard && (card.annualFee === 0 || String(card.annualFee).toLowerCase().includes('free'))) score += 20;
            return { card, score };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, perBankLimit)
          .map(item => item.card);
        matchingDebitCards.push(...bankCards);
      }
    } else {
      matchingDebitCards = activeMasterDebitCards.map(card => {
        let score = 0;
        const cardNameLower = String(card.cardName || '').toLowerCase();
        const bankLower = String(card.bank || '').toLowerCase();
        const networkLower = String(card.network || '').toLowerCase();
        const loungeLower = String(card.loungeAccess || '').toLowerCase();

        if (targetBanks.length > 0) {
          if (targetBanks.some(b => bankLower.includes(b.toLowerCase()) || b.toLowerCase().includes(bankLower))) {
            score += 25;
          } else {
            score -= 100;
          }
        }

        if (cardNameLower && lower.includes(cardNameLower)) {
          score += 50; // Exact card name match
        } else if (cardNameLower.split(' ').some(w => w.length > 3 && !['debit', 'card', 'bank'].includes(w) && lower.includes(w))) {
          score += 25; // Distinctive variant match (e.g. 'platinum', 'millennia', 'classic', 'sapphiro')
        }

        if (wantsLounge) {
          if (loungeLower.includes('lounge') || loungeLower.includes('quarter') || loungeLower.includes('yes') || loungeLower.includes('complimentary')) {
            score += 25;
          } else {
            score -= 20;
          }
        }

        if (wantsZeroFeeCard) {
          if (card.annualFee === 0 || String(card.annualFee).toLowerCase().includes('free')) {
            score += 20;
          }
        }

        if (lower.includes('rupay') && networkLower.includes('rupay')) score += 15;
        if (lower.includes('visa') && networkLower.includes('visa')) score += 15;
        if (lower.includes('mastercard') && networkLower.includes('mastercard')) score += 15;

        if (wantsHighLimits) {
          const atm = card.atm_limit || card.cashWithdrawalLimit || card.limits?.atmLimit || card.atmLimit || '';
          if (atm && atm !== 'Not Available') score += 20;
          const numAtm = typeof atm === 'number' ? atm : parseInt(String(atm).replace(/[^0-9]/g, ''), 10);
          if (!isNaN(numAtm) && numAtm >= 50000) score += 10;
        }

        return { card, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(item => item.card);

      // Fallback for target banks if no direct card matches
      if (matchingDebitCards.length === 0 && (wantsDebitCard || targetBanks.length > 0)) {
        matchingDebitCards = activeMasterDebitCards.filter(c => {
          if (targetBanks.length > 0) {
            return targetBanks.some(b => String(c.bank).toLowerCase().includes(b.toLowerCase()));
          }
          return true;
        }).slice(0, 4);
      }
    }
  }

  // --- 4. Matching Banks ---
  const matchingBanks = (bankCards || []).filter(b => {
    if (targetBanks.length > 0) {
      return targetBanks.some(tb => String(b.name).toLowerCase().includes(tb.toLowerCase()) || String(b.shortName).toLowerCase().includes(tb.toLowerCase()));
    }
    return false;
  }).slice(0, 2);

  // Build updated conversation state for follow-up conversational context
  const updatedConversationState = {
    ...conversationState,
    detectedBanks: targetBanks,
    lastMentionedBank: targetBanks[0] || conversationState.lastMentionedBank || null,
    lastMentionedAccount: matchingSavings[0]?.accountName || conversationState.lastMentionedAccount || null,
    lastMentionedCard: matchingDebitCards[0]?.cardName || conversationState.lastMentionedCard || null
  };

  return {
    savingsAccounts: matchingSavings,
    currentAccounts: matchingCurrent,
    debitCards: matchingDebitCards,
    banks: matchingBanks,
    detectedBanks: targetBanks,
    conversationState: updatedConversationState
  };
}

/**
 * Formats retrieved verified products into a clean, compact prompt context string for Gemini
 */
export function buildPromptContext(productsData) {
  const { savingsAccounts: savings = [], currentAccounts: currents = [], debitCards: cards = [], banks = [] } = productsData;

  const sections = [];

  const formatFeeValue = (val) => {
    if (val === undefined || val === null || String(val).trim() === '') return 'Not specified in available D.CARD data';
    if (val === 0 || String(val).toLowerCase().trim() === 'free') return 'Free (₹0)';
    return typeof val === 'number' ? `₹${val}` : String(val).trim();
  };

  // 1. Savings Accounts with strictly verified associated debit cards
  if (savings.length > 0) {
    const savingsLines = savings.map(s => {
      const associated = getAssociatedDebitCards(s);
      const cardStr = associated.length > 0
        ? associated.map(c => {
            const atmVal = c.atm_limit || c.cashWithdrawalLimit || (typeof c.limits?.atmLimit === 'number' ? `₹${c.limits.atmLimit.toLocaleString('en-IN')}/day` : (c.atmLimit ? `₹${c.atmLimit}/day` : 'Not specified in available D.CARD data'));
            const loungeVal = c.lounge_access || c.loungeAccess || 'Not specified in available D.CARD data';
            return `[Card: "${c.cardName}" (${c.network || 'Not specified'}) | Annual Fee: ${formatFeeValue(c.annual_fee ?? c.annualFee)} | ATM: ${atmVal} | Lounge: ${loungeVal}]`;
          }).join(', ')
        : 'No specific debit card associated in current D.CARD data';

      const penaltyVal = s.non_maintenance_penalty || s.nonMaintenanceCharges || s.nonMaintenanceCharge || s.penaltyCharges || s.penalty || 'Not specified in available D.CARD data';
      const sourceUrl = s.officialSourceUrl || s.official_source_url || s.officialSource || s.source_url || 'Not specified';
      const verifiedDate = s.lastVerified || s.as_of_date || s.verified_on || s.data_verified_on || 'Not specified';

      return [
        `- Product: "${s.accountName}"`,
        `  Bank: ${s.bank}`,
        `  Product ID: ${s.product_id || s.id}`,
        `  Account Category: ${s.accountType || 'Savings'}`,
        `  Minimum Balance: ${s.minimumBalance || 'Not specified in available D.CARD data'} (Zero Balance: ${s.isZeroBalance ? 'Yes' : 'No'})`,
        `  Interest Rate: ${s.interestRate || 'Not specified in available D.CARD data'}`,
        `  Online Opening (Video KYC): ${s.isOnlineOpening === true ? 'Yes' : (s.isOnlineOpening === false ? 'No' : 'Not specified')}`,
        `  Non-Maintenance Penalty: ${penaltyVal}`,
        `  Eligibility: ${Array.isArray(s.eligibility) ? s.eligibility.join('; ') : (s.eligibility || 'Not specified in available D.CARD data')}`,
        `  Key Highlights: ${(s.keyBenefits || []).join('; ') || 'Not specified in available D.CARD data'}`,
        `  STRICT LINKED DEBIT CARD: ${cardStr}`,
        `  Official Source URL: ${sourceUrl}`,
        `  Last Verified: ${verifiedDate}`
      ].join('\n');
    });

    sections.push(`VERIFIED D.CARD SAVINGS ACCOUNTS:\n${savingsLines.join('\n\n')}`);
  }

  // 2. Current Accounts with strictly verified associated debit cards
  if (currents.length > 0) {
    const currentLines = currents.map(c => {
      const associated = getAssociatedDebitCardsForCurrentAccount(c);
      const cardStr = associated.length > 0
        ? associated.map(card => `[Card: "${card.cardName}" (${card.network || 'Not specified'}) | Annual Fee: ${formatFeeValue(card.annual_fee ?? card.annualFee)}]`).join(', ')
        : 'No specific debit card associated in current D.CARD data';

      const mab = c.averageBalanceRequirement || c.minimumBalance || c.monthly_average_balance || c.minimum_balance || 'Not specified in available D.CARD data';
      const deposit = c.cashDepositLimit || c.cash_deposit_limit || 'Not specified in available D.CARD data';
      const cheques = c.freeChequeLeaves || c.chequeBook || c.free_cheque_leaves || 'Not specified in available D.CARD data';
      const features = (c.keyBenefits || c.features || c.specialFeatures || []).join('; ') || 'Not specified in available D.CARD data';
      const sourceUrl = c.officialSource || c.official_source_url || c.source_url || 'Not specified';
      const verifiedDate = c.lastVerified || c.verified_on || c.data_verified_on || 'Not specified';

      return [
        `- Product: "${c.accountName}"`,
        `  Bank: ${c.bank || c.bankName}`,
        `  Product ID: ${c.product_id || c.id}`,
        `  Monthly Average Balance (MAB): ${mab}`,
        `  Cash Deposit Limit: ${deposit}`,
        `  Free Cheque Leaves: ${cheques}`,
        `  Key Features: ${features}`,
        `  STRICT LINKED DEBIT CARD: ${cardStr}`,
        `  Official Source URL: ${sourceUrl}`,
        `  Last Verified: ${verifiedDate}`
      ].join('\n');
    });

    sections.push(`VERIFIED D.CARD CURRENT ACCOUNTS:\n${currentLines.join('\n\n')}`);
  }

  // 3. Debit Cards
  if (cards.length > 0) {
    const cardLines = cards.map(c => {
      const atm = c.atm_limit || c.cashWithdrawalLimit || (typeof c.limits?.atmLimit === 'number' ? `₹${c.limits.atmLimit.toLocaleString('en-IN')}/day` : (c.atmLimit ? `₹${c.atmLimit}/day` : 'Not specified in available D.CARD data'));
      const pos = c.pos_limit || c.purchaseLimit || (typeof c.limits?.posLimit === 'number' ? `₹${c.limits.posLimit.toLocaleString('en-IN')}/day` : (c.posLimit ? `₹${c.posLimit}/day` : 'Not specified in available D.CARD data'));
      const fee = formatFeeValue(c.annual_fee ?? c.annualFee);
      const joiningFee = formatFeeValue(c.joining_fee ?? c.joiningFee);
      const lounge = c.lounge_access || c.loungeAccess || 'Not specified in available D.CARD data';
      const intl = c.international === true || c.internationalUsage === true ? 'Supported' : (c.international === false || c.internationalUsage === false ? 'Domestic only' : 'Not specified in available D.CARD data');
      const contactless = c.contactless === true ? 'Supported' : (c.contactless === false ? 'Not supported' : 'Not specified in available D.CARD data');
      const rewards = c.cashback || c.rewards || c.benefits || 'Not specified in available D.CARD data';
      const sourceUrl = c.officialWebsite || c.official_source_url || c.officialSource || 'Not specified';
      const status = c.verificationStatus || c.verification_status || 'Unverified';
      const verifiedDate = c.lastVerified || c.as_of_date || 'Not specified';

      return [
        `- Debit Card: "${c.cardName}"`,
        `  Bank: ${c.bank}`,
        `  Network: ${c.network || 'Not specified'}`,
        `  Annual Fee: ${fee}`,
        `  Joining Fee: ${joiningFee}`,
        `  ATM Limit: ${atm}`,
        `  POS/E-Commerce Limit: ${pos}`,
        `  Lounge Access: ${lounge}`,
        `  International Usage: ${intl}`,
        `  Contactless: ${contactless}`,
        `  Rewards/Cashback: ${rewards}`,
        `  Verification Status: ${status} (Last Verified: ${verifiedDate})`,
        `  Official Source URL: ${sourceUrl}`
      ].join('\n');
    });

    sections.push(`VERIFIED D.CARD DEBIT CARDS:\n${cardLines.join('\n\n')}`);
  }

  // 4. Banks
  if (banks.length > 0) {
    const bankLines = banks.map(b => `- Bank: ${b.name} (${b.type || 'Commercial Bank'}) | Website: ${b.website || 'Official Bank Website'}`);
    sections.push(`BANK PROFILES:\n${bankLines.join('\n')}`);
  }

  if (sections.length === 0) {
    return 'NO DIRECT PRODUCT MATCHES FOUND IN D.CARD DATASET FOR THIS QUERY.';
  }

  return sections.join('\n\n========================================\n\n');
}
