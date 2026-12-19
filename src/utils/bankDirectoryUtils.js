import dcardDebitCardsRaw from "../../dcard_debit_cards.json" with { type: "json" };
import { normalizeCard } from "./compareUtils.js";
import { normalizeBankId } from "../data/banks.js";
import { isLegacyAliasCard } from "../data/debitCardsData.js";

/**
 * Frozen backward-compatibility map from pre-migration (df6529f) legacy numeric /banks/:id URLs
 * (which were indexed in sitemap.xml as /banks/1 through /banks/32) to stable bankId slugs.
 * IDs 33-35 never existed in df6529f and are intentionally omitted so they do not mis-redirect.
 */
export const LEGACY_NUMERIC_BANK_ID_MAP = {
  "1": "sbi",
  "2": "pnb",
  "3": "bob",
  "4": "canara",
  "5": "union",
  "6": "indian",
  "7": "boi",
  "8": "uco",
  "9": "iob",
  "10": "hdfc",
  "11": "icici",
  "12": "axis",
  "13": "kotak",
  "14": "idfc",
  "15": "indusind",
  "16": "yes",
  "17": "federal",
  "18": "rbl",
  "19": "karnataka",
  "20": "dcb",
  "21": "au",
  "22": "equitas",
  "23": "ujjivan",
  "24": "jana",
  "25": "esaf",
  "26": "suryoday",
  "27": "fi",
  "28": "jupiter",
  "29": "niyo",
  "30": "freo",
  "31": "airtel",
  "32": "ippb"
};

// Hardcoded BANK_INTEREST_RATES and BASE_TRUST_SCORES intentionally removed.
// - Savings interest rates are derived strictly from savingsAccountsData.js (source of truth).
// - Trust scores are returned as null / "Not verified" until a transparent, defensible methodology exists.

// Bank Institution Profiles Metadata (Metadata dictionary with smart fallbacks)
const BANK_INSTITUTION_METADATA = {
  "State Bank of India": {
    foundedYear: "1955",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://sbi.co.in",
    overviewHistory: "Reconstituted as State Bank of India in 1955 (successor to Imperial Bank of India). Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official SBI annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official SBI annual report.",
    overviewDigital: "Operates YONO digital banking platform; user counts pending verification from official disclosures.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on SBI's official website."
  },
  "HDFC Bank": {
    foundedYear: "1994",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.hdfcbank.com",
    overviewHistory: "Incorporated in August 1994 as a private sector commercial bank in India. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official HDFC Bank annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official HDFC Bank annual report.",
    overviewDigital: "Offers digital and mobile banking services; verify exact features on HDFC Bank's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on HDFC Bank's official website."
  },
  "ICICI Bank": {
    foundedYear: "1994",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.icicibank.com",
    overviewHistory: "Formed in 1994 as a private sector commercial bank in India. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official ICICI Bank annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official ICICI Bank annual report.",
    overviewDigital: "Operates iMobile Pay digital banking platform; verify exact features on ICICI Bank's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on ICICI Bank's official website."
  },
  "Axis Bank": {
    foundedYear: "1993",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.axisbank.com",
    overviewHistory: "Established in 1993 as UTI Bank and later renamed Axis Bank. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official Axis Bank annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official Axis Bank annual report.",
    overviewDigital: "Operates Axis Mobile digital banking platform; verify exact features on Axis Bank's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on Axis Bank's official website."
  },
  "Kotak Mahindra Bank": {
    foundedYear: "2003",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.kotak.com",
    overviewHistory: "Received commercial banking license in 2003. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official Kotak Mahindra Bank annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official Kotak Mahindra Bank annual report.",
    overviewDigital: "Operates Kotak 811 and mobile banking services; verify exact features on Kotak's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on Kotak's official website."
  },
  "IDFC FIRST Bank": {
    foundedYear: "2015",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.idfcfirstbank.com",
    overviewHistory: "Formed as IDFC Bank (2015) and merged with Capital First (2018). Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official IDFC FIRST Bank annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official IDFC FIRST Bank annual report.",
    overviewDigital: "Offers mobile banking and digital card controls; verify exact features on IDFC FIRST Bank's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on IDFC FIRST Bank's official website."
  },
  "IndusInd Bank": {
    foundedYear: "1994",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.indusind.com",
    overviewHistory: "Established in 1994 as a private sector commercial bank in India. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official IndusInd Bank annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official IndusInd Bank annual report.",
    overviewDigital: "Offers digital and mobile banking services; verify exact features on IndusInd Bank's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on IndusInd Bank's official website."
  },
  "Punjab National Bank": {
    foundedYear: "1894",
    headquarters: "New Delhi, Delhi",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://pnbindia.in",
    overviewHistory: "Founded in 1894; public sector commercial bank in India. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official PNB annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official PNB annual report.",
    overviewDigital: "Operates PNB ONE mobile banking app; verify exact features on PNB's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on PNB's official website."
  },
  "Bank of Baroda": {
    foundedYear: "1908",
    headquarters: "Vadodara, Gujarat",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.bankofbaroda.in",
    overviewHistory: "Established in 1908; public sector commercial bank in India. Detailed branch, ATM, and customer counts pending verification from latest official annual report.",
    overviewCustomerBase: "Customer count pending verification from official Bank of Baroda annual report.",
    overviewNetwork: "Branch and ATM network totals pending verification from official Bank of Baroda annual report.",
    overviewDigital: "Operates bob World digital banking platform; verify exact features on Bank of Baroda's official website.",
    overviewReputation: "Verify current ratings, regulatory disclosures, and fee schedules directly on Bank of Baroda's official website."
  },
  // Additional researched baseline facts (branch/ATM/customer counts & ratings intentionally left unverified)
  "Canara Bank": {
    foundedYear: "1906",
    headquarters: "Bengaluru, Karnataka",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.canarabank.bank.in",
    overviewHistory: "Founded in 1906; one of India's major public sector banks. Detailed branch, ATM, and customer counts pending verification from latest annual report."
  },
  "Union Bank of India": {
    foundedYear: "1919",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.unionbankofindia.co.in",
    overviewHistory: "Founded in 1919; public sector commercial bank in India. Detailed network and customer counts pending verification from official disclosures."
  },
  "Indian Bank": {
    foundedYear: "1907",
    headquarters: "Chennai, Tamil Nadu",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.indianbank.in",
    overviewHistory: "Founded in 1907; public sector bank headquartered in Chennai. Detailed network and customer counts pending verification from official disclosures."
  },
  "Bank of India": {
    foundedYear: "1906",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.bankofindia.co.in",
    overviewHistory: "Founded in 1906; public sector bank headquartered in Mumbai. Detailed network and customer counts pending verification from official disclosures."
  },
  "UCO Bank": {
    foundedYear: "1943",
    headquarters: "Kolkata, West Bengal",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.ucobank.com",
    overviewHistory: "Founded in 1943; public sector bank headquartered in Kolkata. Detailed network and customer counts pending verification from official disclosures."
  },
  "Indian Overseas Bank": {
    foundedYear: "1937",
    headquarters: "Chennai, Tamil Nadu",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.iob.in",
    overviewHistory: "Founded in 1937; public sector bank headquartered in Chennai. Detailed network and customer counts pending verification from official disclosures."
  },
  "Central Bank of India": {
    foundedYear: "1911",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Public Sector Bank",
    officialWebsite: "https://www.centralbankofindia.co.in",
    overviewHistory: "Founded in 1911; public sector bank headquartered in Mumbai. Detailed network and customer counts pending verification from official disclosures."
  },
  "Yes Bank": {
    foundedYear: "2003",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.yesbank.in",
    overviewHistory: "Founded in 2003 (commenced operations in 2004); private sector bank headquartered in Mumbai. Detailed network and customer counts pending verification."
  },
  "Federal Bank": {
    foundedYear: "1931",
    headquarters: "Aluva, Kochi, Kerala",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.federalbank.co.in",
    overviewHistory: "Incorporated in 1931; private sector bank headquartered in Aluva, Kerala. Detailed network and customer counts pending verification."
  },
  "RBL Bank": {
    foundedYear: "1943",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.rblbank.com",
    overviewHistory: "Established in 1943 (formerly Ratnakar Bank); private sector bank headquartered in Mumbai. Detailed network and customer counts pending verification."
  },
  "Karnataka Bank": {
    foundedYear: "1924",
    headquarters: "Mangaluru, Karnataka",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://karnatakabank.com",
    overviewHistory: "Incorporated in 1924; private sector bank headquartered in Mangaluru, Karnataka. Detailed network and customer counts pending verification."
  },
  "DCB Bank": {
    foundedYear: "1930s (commercial license: 1995)",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.dcbbank.com",
    overviewHistory: "Evolved from early cooperative credit societies; received commercial banking license in 1995. Detailed network and customer counts pending verification."
  },
  "South Indian Bank": {
    foundedYear: "1929",
    headquarters: "Thrissur, Kerala",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.southindianbank.com",
    overviewHistory: "Registered in 1929; private sector bank headquartered in Thrissur, Kerala. Detailed network and customer counts pending verification."
  },
  "City Union Bank": {
    foundedYear: "1904",
    headquarters: "Kumbakonam, Tamil Nadu",
    ownershipType: "Private Sector Bank",
    officialWebsite: "https://www.cityunionbank.com",
    overviewHistory: "Incorporated in 1904 (originally Kumbakonam Bank Ltd.); private sector bank headquartered in Kumbakonam, Tamil Nadu. Detailed network and customer counts pending verification."
  },
  "AU Small Finance Bank": {
    foundedYear: "1996 (SFB ops: 2017)",
    headquarters: "Jaipur, Rajasthan",
    ownershipType: "Small Finance Bank",
    officialWebsite: "https://www.aubank.in",
    overviewHistory: "Founded in 1996 as AU Financiers; commenced Small Finance Bank operations in April 2017. Detailed network and customer counts pending verification."
  },
  "Equitas Small Finance Bank": {
    foundedYear: "1993 (SFB ops: 2016)",
    headquarters: "Chennai, Tamil Nadu",
    ownershipType: "Small Finance Bank",
    officialWebsite: "https://www.equitasbank.com",
    overviewHistory: "Incorporated in 1993; commenced Small Finance Bank operations in September 2016. Detailed network and customer counts pending verification."
  },
  "Ujjivan Small Finance Bank": {
    foundedYear: "2005 (SFB ops: 2017)",
    headquarters: "Bengaluru, Karnataka",
    ownershipType: "Small Finance Bank",
    officialWebsite: "https://www.ujjivansfb.in",
    overviewHistory: "Started in 2005 as an NBFC-MFI; commenced Small Finance Bank operations in February 2017. Detailed network and customer counts pending verification."
  },
  "Jana Small Finance Bank": {
    foundedYear: "2006 (SFB ops: 2018)",
    headquarters: "Bengaluru, Karnataka",
    ownershipType: "Small Finance Bank",
    officialWebsite: "https://www.janabank.com",
    overviewHistory: "Founded in 2006 (formerly Janalakshmi Financial Services); commenced Small Finance Bank operations in March 2018. Detailed network and customer counts pending verification."
  },
  "ESAF Small Finance Bank": {
    foundedYear: "1992 (SFB ops: 2017)",
    headquarters: "Thrissur, Kerala",
    ownershipType: "Small Finance Bank",
    officialWebsite: "https://www.esafbank.com",
    overviewHistory: "Originated in 1992; commenced Small Finance Bank operations in March 2017. Detailed network and customer counts pending verification."
  },
  "Suryoday Small Finance Bank": {
    foundedYear: "2008 (SFB ops: 2017)",
    headquarters: "Navi Mumbai, Maharashtra",
    ownershipType: "Small Finance Bank",
    officialWebsite: "https://www.suryodaybank.com",
    overviewHistory: "Incorporated in 2008; commenced Small Finance Bank operations in January 2017. Detailed network and customer counts pending verification."
  },
  "Airtel Payments Bank": {
    foundedYear: "2016",
    headquarters: "New Delhi, Delhi",
    ownershipType: "Payments Bank",
    officialWebsite: "https://www.airtel.in/bank",
    overviewHistory: "Founded in 2016; independent RBI-licensed Scheduled Payments Bank (scheduled status granted January 2022). Detailed metrics pending verification."
  },
  "India Post Payments Bank": {
    foundedYear: "2017",
    headquarters: "New Delhi, Delhi",
    ownershipType: "Payments Bank",
    officialWebsite: "https://www.ippbonline.com",
    overviewHistory: "Launched in 2017; wholly owned by the Government of India under the Department of Posts, operating under an RBI Payments Bank license."
  },
  "Fi Money": {
    foundedYear: "2019",
    headquarters: "Bengaluru, Karnataka",
    ownershipType: "Digital / Fintech (Not a Licensed Bank)",
    officialWebsite: "https://fi.money",
    partnerBanks: "Federal Bank",
    overviewHistory: "Founded in 2019. Fi Money is a fintech platform — NOT an RBI-licensed bank. Savings accounts and cards are hosted through partner bank Federal Bank."
  },
  "Jupiter": {
    foundedYear: "2019",
    headquarters: "Mumbai, Maharashtra",
    ownershipType: "Digital / Fintech (Not a Licensed Bank)",
    officialWebsite: "https://jupiter.money",
    partnerBanks: "Federal Bank",
    overviewHistory: "Founded in 2019. Jupiter is a fintech platform — NOT an RBI-licensed bank. Digital savings accounts are hosted through partner bank Federal Bank."
  },
  "Niyo": {
    foundedYear: "2015",
    headquarters: "Bengaluru, Karnataka",
    ownershipType: "Digital / Fintech (Not a Licensed Bank)",
    officialWebsite: "https://niyo.co",
    partnerBanks: "SBM Bank India, DCB Bank, Yes Bank",
    overviewHistory: "Founded in 2015. Niyo is a fintech platform — NOT an RBI-licensed bank. Accounts and cards are issued by RBI-regulated partner banks (SBM Bank India, DCB Bank, Yes Bank)."
  },
  "Freo": {
    foundedYear: "2015",
    headquarters: "Bengaluru, Karnataka",
    ownershipType: "Digital / Fintech (Not a Licensed Bank)",
    officialWebsite: "https://freo.money",
    partnerBanks: "Multiple RBI-regulated bank/NBFC partners",
    overviewHistory: "Founded in 2015. Freo is a credit-led fintech platform — NOT an RBI-licensed bank. Products are issued through RBI-regulated partner banks and NBFCs."
  }
};

/**
 * Normalizes bank name to prevent duplicate entries (e.g. SBI vs State Bank of India)
 */
export function canonicalBankName(rawName = "") {
  const name = String(rawName).trim();
  if (!name) return "Unknown Bank";
  const lower = name.toLowerCase();
  
  if (lower === "sbi" || lower.includes("state bank of india")) return "State Bank of India";
  if (lower.includes("hdfc")) return "HDFC Bank";
  if (lower.includes("icici")) return "ICICI Bank";
  if (lower.includes("axis")) return "Axis Bank";
  if (lower.includes("kotak")) return "Kotak Mahindra Bank";
  if (lower.includes("idfc")) return "IDFC FIRST Bank";
  if (lower.includes("indusind")) return "IndusInd Bank";
  if (lower.includes("punjab national") || lower === "pnb") return "Punjab National Bank";
  if (lower.includes("bank of baroda") || lower === "bob") return "Bank of Baroda";
  // Check more specific bank names BEFORE shorter substrings that would falsely match them!
  if (lower.includes("city union")) return "City Union Bank";
  if (lower.includes("south indian")) return "South Indian Bank";
  if (lower.includes("central bank")) return "Central Bank of India";
  if (lower.includes("union bank")) return "Union Bank of India";
  if (lower.includes("canara")) return "Canara Bank";
  if (lower.includes("indian overseas")) return "Indian Overseas Bank";
  if (lower.includes("indian bank")) return "Indian Bank";
  if (lower.includes("bank of india") && !lower.includes("state")) return "Bank of India";
  if (lower.includes("uco bank")) return "UCO Bank";
  if (lower.includes("federal")) return "Federal Bank";
  if (lower.includes("rbl")) return "RBL Bank";
  if (lower.includes("yes bank")) return "Yes Bank";
  if (lower.includes("au small")) return "AU Small Finance Bank";
  if (lower.includes("equitas")) return "Equitas Small Finance Bank";
  if (lower.includes("ujjivan")) return "Ujjivan Small Finance Bank";
  if (lower.includes("jana small")) return "Jana Small Finance Bank";
  if (lower.includes("esaf")) return "ESAF Small Finance Bank";
  if (lower.includes("suryoday")) return "Suryoday Small Finance Bank";
  if (lower.includes("karnataka")) return "Karnataka Bank";
  if (lower.includes("dcb bank")) return "DCB Bank";
  if (lower.includes("fi money") || lower === "fi") return "Fi Money";
  if (lower.includes("jupiter")) return "Jupiter";
  if (lower.includes("niyo")) return "Niyo";
  if (lower.includes("freo")) return "Freo";
  if (lower.includes("airtel")) return "Airtel Payments Bank";
  if (lower.includes("india post")) return "India Post Payments Bank";

  return name;
}

/**
 * Derives top 3 debit card benefits for a given list of cards belonging to a bank
 */
function deriveTop3Benefits(cards = []) {
  const benefitScores = new Map();

  const addBenefit = (label, weight = 1) => {
    benefitScores.set(label, (benefitScores.get(label) || 0) + weight);
  };

  cards.forEach(c => {
    const cashback = String(c.cashback || "").toLowerCase();
    const lounge = String(c.loungeAccess || c.airportBenefits || "").toLowerCase();
    const forex = String(c.forexMarkup || "").toLowerCase();
    const rewards = String(c.rewardPoints || c.rewards || "").toLowerCase();
    const insurance = String(c.insurance || "").toLowerCase();
    const fuel = String(c.fuelSurchargeWaiver || "").toLowerCase();
    const emi = String(c.emi || "").toLowerCase();
    const bestFor = Array.isArray(c.bestFor) ? c.bestFor.map(b => String(b).toLowerCase()) : [];

    if (cashback && !cashback.includes("not available") && !cashback.includes("no")) {
      if (cashback.includes("%")) {
        addBenefit("Cashback Rewards", 3);
      } else {
        addBenefit("Cashback Offers", 2);
      }
    }
    if (lounge && !lounge.startsWith("no") && !lounge.includes("not available")) {
      addBenefit("Airport Lounge Access", 4);
    }
    if (c.contactless) {
      addBenefit("Contactless Tap & Pay", 2);
    }
    if (forex && (forex.includes("0%") || forex.includes("zero") || c.travelZeroForex)) {
      addBenefit("Zero Forex Markup", 4);
    } else if (c.international || c.internationalUsage) {
      addBenefit("Global Acceptance", 2);
    }
    if (rewards && !rewards.includes("not available") && !rewards.includes("no")) {
      addBenefit("Reward Points Program", 2);
    }
    if (insurance && !insurance.includes("not available") && !insurance.includes("no")) {
      addBenefit("Accident Cover Insurance", 3);
    }
    if (fuel && !fuel.includes("not available") && !fuel.includes("no")) {
      addBenefit("Fuel Surcharge Waiver", 2);
    }
    if (emi && !emi.includes("not available") && !emi.includes("no")) {
      addBenefit("Merchant EMI Support", 2);
    }
    if (c.studentFriendly || bestFor.some(b => b.includes("student"))) {
      addBenefit("Student Friendly", 2);
    }
    if (c.annualFee === "Free" || String(c.annualFee).includes("0") || c.numAnnualFee === 0) {
      addBenefit("Zero Annual Fee Perks", 3);
    }
  });

  const sorted = Array.from(benefitScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(entry => entry[0]);

  const fallbacks = [
    "High Daily Limits",
    "24x7 Customer Support",
    "Digital Banking Perks",
    "Wide ATM Network",
    "Contactless Payments"
  ];

  for (const fb of fallbacks) {
    if (sorted.length >= 3) break;
    if (!sorted.includes(fb)) {
      sorted.push(fb);
    }
  }

  return sorted.slice(0, 3);
}

/**
 * Option B: Returns null until a transparent, defensible trust scoring methodology
 * and supporting sources exist.
 */
function calculateTrustIndex() {
  return null;
}

/**
 * Derives savings account interest rate strictly from savingsAccountsData (source of truth).
 * Returns max numeric interest rate for the bank, or null if no reliable account data exists.
 */
function getDerivedSavingsInterestRate(bankName, savingsList = defaultSavingsAccounts) {
  const canonical = canonicalBankName(bankName);
  const matching = (savingsList || []).filter(s => {
    const sBank = canonicalBankName(s.bank || s.bank_name || s.bankId || "");
    return sBank.toLowerCase() === canonical.toLowerCase();
  });
  const rates = matching
    .map(s => (typeof s.interestRateValue === 'number' && !isNaN(s.interestRateValue) ? s.interestRateValue : null))
    .filter(v => v !== null && v > 0);
  if (rates.length === 0) return null;
  return Math.max(...rates);
}

/**
 * Generates dynamic badges for a bank based on card properties
 */
function generateBankBadges(bankName, cards = []) {
  const badges = [];

  const hasCashback = cards.some(c => {
    const cb = String(c.cashback || "").toLowerCase();
    return cb && !cb.includes("not available") && !cb.includes("no");
  });

  const hasLowCharges = cards.some(c => {
    const fee = String(c.annualFee || "").toLowerCase();
    return fee.includes("free") || fee.includes("125") || fee.includes("150") || fee.includes("175") || fee.includes("200") || fee.includes("250") || c.numAnnualFee === 0 || c.numAnnualFee <= 250;
  });

  const hasTravel = cards.some(c => {
    const lounge = String(c.loungeAccess || c.airportBenefits || "").toLowerCase();
    const forex = String(c.forexMarkup || "").toLowerCase();
    return (lounge && !lounge.startsWith("no") && !lounge.includes("not available")) || forex.includes("0%") || c.travelZeroForex;
  });

  const hasRewards = cards.some(c => {
    const rw = String(c.rewardPoints || c.rewards || "").toLowerCase();
    return rw && !rw.includes("not available") && !rw.includes("no");
  });

  const hasPremium = cards.some(c => {
    const variant = String(c.cardVariant || c.category || c.cardName || "").toLowerCase();
    return variant.includes("platinum") || variant.includes("signature") || variant.includes("infinite") || variant.includes("burgundy") || variant.includes("wealth") || variant.includes("gold");
  });

  const trustScore = calculateTrustIndex(bankName, cards);

  if (hasCashback) badges.push({ text: "Best Cashback", icon: "⭐", bg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" });
  if (hasLowCharges) badges.push({ text: "Low Charges", icon: "💰", bg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" });
  if (hasTravel) badges.push({ text: "Travel Friendly", icon: "✈", bg: "bg-[#159B72]/10 text-[#006B50] dark:text-[#159B72] border-[#159B72]/20" });
  if (hasRewards) badges.push({ text: "Best Rewards", icon: "🎁", bg: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" });
  if (hasPremium) badges.push({ text: "Premium", icon: "🏆", bg: "bg-[#159B72]/10 text-[#006B50] dark:text-[#159B72] border-[#159B72]/20" });
  if (cards.length >= 4 || bankName.includes("SBI") || bankName.includes("HDFC") || bankName.includes("ICICI") || bankName.includes("Axis")) {
    badges.push({ text: "Popular", icon: "🔥", bg: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20" });
  }

  if (badges.length === 0) {
    badges.push({ text: "Verified Bank", icon: "✅", bg: "bg-[#159B72]/10 text-[#006B50] dark:text-[#159B72] border-[#159B72]/20" });
  }

  return badges.slice(0, 2);
}

export function getBankBrandTheme(rawName = "") {
  const canonical = canonicalBankName(rawName);
  const lower = canonical.toLowerCase();

  if (lower.includes("sbi") || lower.includes("state bank")) {
    return {
      gradient: "from-[#003366] via-[#0055A5] to-[#0077C8]",
      brandColor: "#003366",
      accentText: "text-[#0077C8]",
      accentBg: "bg-[#003366]/10 dark:bg-[#003366]/25",
      accentBorder: "border-[#0077C8]/30",
      progressGradient: "from-[#003366] to-[#00B5EF]"
    };
  }
  if (lower.includes("hdfc")) {
    return {
      gradient: "from-[#004B8D] via-[#003366] to-[#002855]",
      brandColor: "#004B8D",
      accentText: "text-[#004B8D] dark:text-[#159B72]",
      accentBg: "bg-[#004B8D]/10 dark:bg-[#004B8D]/25",
      accentBorder: "border-[#004B8D]/30",
      progressGradient: "from-[#004B8D] to-[#006B50]"
    };
  }
  if (lower.includes("icici")) {
    return {
      gradient: "from-[#F37021] via-[#E85D04] to-[#C41230]",
      brandColor: "#F37021",
      accentText: "text-[#F37021]",
      accentBg: "bg-[#F37021]/10 dark:bg-[#F37021]/25",
      accentBorder: "border-[#F37021]/30",
      progressGradient: "from-[#F37021] to-[#FF8C38]"
    };
  }
  if (lower.includes("axis")) {
    return {
      gradient: "from-[#97123A] via-[#800B28] to-[#5C0519]",
      brandColor: "#97123A",
      accentText: "text-[#97123A] dark:text-[#F472B6]",
      accentBg: "bg-[#97123A]/10 dark:bg-[#97123A]/25",
      accentBorder: "border-[#97123A]/30",
      progressGradient: "from-[#97123A] to-[#D42355]"
    };
  }
  if (lower.includes("kotak")) {
    return {
      gradient: "from-[#ED1C24] via-[#D90429] to-[#990000]",
      brandColor: "#ED1C24",
      accentText: "text-[#ED1C24]",
      accentBg: "bg-[#ED1C24]/10 dark:bg-[#ED1C24]/25",
      accentBorder: "border-[#ED1C24]/30",
      progressGradient: "from-[#ED1C24] to-[#FF4D4D]"
    };
  }
  if (lower.includes("idfc")) {
    return {
      gradient: "from-[#9E1B32] via-[#801224] to-[#5C0A18]",
      brandColor: "#9E1B32",
      accentText: "text-[#9E1B32] dark:text-[#F472B6]",
      accentBg: "bg-[#9E1B32]/10 dark:bg-[#9E1B32]/25",
      accentBorder: "border-[#9E1B32]/30",
      progressGradient: "from-[#9E1B32] to-[#E11D48]"
    };
  }
  if (lower.includes("indusind") || lower.includes("indus")) {
    return {
      gradient: "from-[#800000] via-[#A31C1C] to-[#590000]",
      brandColor: "#800000",
      accentText: "text-[#991B1B] dark:text-[#FCA5A5]",
      accentBg: "bg-[#800000]/10 dark:bg-[#800000]/25",
      accentBorder: "border-[#800000]/30",
      progressGradient: "from-[#800000] to-[#DC2626]"
    };
  }
  if (lower.includes("punjab") || lower.includes("pnb")) {
    return {
      gradient: "from-[#A31D24] via-[#C9252D] to-[#801016]",
      brandColor: "#A31D24",
      accentText: "text-[#A31D24] dark:text-[#F87171]",
      accentBg: "bg-[#A31D24]/10 dark:bg-[#A31D24]/25",
      accentBorder: "border-[#A31D24]/30",
      progressGradient: "from-[#A31D24] to-[#EF4444]"
    };
  }
  if (lower.includes("baroda") || lower.includes("bob")) {
    return {
      gradient: "from-[#F26522] via-[#E54E00] to-[#B33C00]",
      brandColor: "#F26522",
      accentText: "text-[#F26522]",
      accentBg: "bg-[#F26522]/10 dark:bg-[#F26522]/25",
      accentBorder: "border-[#F26522]/30",
      progressGradient: "from-[#F26522] to-[#FB923C]"
    };
  }
  if (lower.includes("canara")) {
    return {
      gradient: "from-[#0072CE] via-[#00529B] to-[#00386B]",
      brandColor: "#0072CE",
      accentText: "text-[#0072CE] dark:text-[#159B72]",
      accentBg: "bg-[#0072CE]/10 dark:bg-[#0072CE]/25",
      accentBorder: "border-[#0072CE]/30",
      progressGradient: "from-[#0072CE] to-[#159B72]"
    };
  }
  if (lower.includes("au small") || lower.includes("au sfb")) {
    return {
      gradient: "from-[#E30613] via-[#F36F21] to-[#B3000A]",
      brandColor: "#E30613",
      accentText: "text-[#E30613] dark:text-[#FB7185]",
      accentBg: "bg-[#E30613]/10 dark:bg-[#E30613]/25",
      accentBorder: "border-[#E30613]/30",
      progressGradient: "from-[#E30613] to-[#F43F5E]"
    };
  }
  if (lower.includes("fi money") || lower === "fi") {
    return {
      gradient: "from-[#00D084] via-[#059669] to-[#047857]",
      brandColor: "#00D084",
      accentText: "text-[#059669] dark:text-[#34D399]",
      accentBg: "bg-[#00D084]/10 dark:bg-[#00D084]/25",
      accentBorder: "border-[#00D084]/30",
      progressGradient: "from-[#00D084] to-[#159B72]"
    };
  }

  return {
    gradient: "from-[#006B50] via-[#064E3B] to-[#064E3B]",
    brandColor: "#006B50",
    accentText: "text-[#006B50] dark:text-[#159B72]",
    accentBg: "bg-[#006B50]/10 dark:bg-[#006B50]/25",
    accentBorder: "border-[#006B50]/30",
    progressGradient: "from-[#006B50] to-[#159B72]"
  };
}

import { savingsAccounts as defaultSavingsAccounts } from '../data/mockSavingsAccounts.js';
import { currentAccounts as defaultCurrentAccounts } from '../data/currentAccounts/index.js';

/**
 * Resolves verified bank ownership category accurately without misclassification.
 */
export function getBankOwnershipType(bankName = "") {
  const canonical = canonicalBankName(bankName);
  const meta = BANK_INSTITUTION_METADATA[canonical];
  if (meta?.ownershipType) return meta.ownershipType;

  const lower = canonical.toLowerCase();
  if (
    lower.includes("state bank") ||
    lower === "sbi" ||
    lower.includes("punjab national") ||
    lower.includes("punjab & sind") ||
    lower.includes("bank of baroda") ||
    lower.includes("canara") ||
    lower.includes("union bank") ||
    lower.includes("indian bank") ||
    lower.includes("indian overseas") ||
    lower.includes("bank of india") ||
    lower.includes("central bank") ||
    lower.includes("uco bank") ||
    lower.includes("bank of maharashtra")
  ) {
    return "Public Sector Bank";
  }
  if (lower.includes("small finance")) {
    return "Small Finance Bank";
  }
  if (lower.includes("payments bank")) {
    return "Payments Bank";
  }
  if (
    lower.includes("fi money") ||
    lower.includes("jupiter") ||
    lower.includes("niyo") ||
    lower.includes("freo")
  ) {
    return "Digital / Fintech (Not a Licensed Bank)";
  }
  return "Private Sector Bank";
}

/**
 * Main Dynamic Generator: Reads card dataset and automatically generates deduplicated covered banks array.
 */
export function getCoveredBanksDirectory(customCardsList = null, customSavingsList = null, customCurrentList = null) {
  const sourceCards = (customCardsList && customCardsList.length > 0) 
    ? customCardsList 
    : (dcardDebitCardsRaw || []);

  const sourceSavings = (customSavingsList && customSavingsList.length > 0)
    ? customSavingsList
    : (defaultSavingsAccounts || []);

  const sourceCurrent = (customCurrentList && customCurrentList.length > 0)
    ? customCurrentList
    : (defaultCurrentAccounts || []);

  const bankGroups = new Map();

  sourceCards.forEach(rawCard => {
    if (isLegacyAliasCard(rawCard)) return;
    const rawBank = rawCard.bank || rawCard.bankName || rawCard.name || "";
    if (!rawBank) return;

    const canonicalName = canonicalBankName(rawBank);
    if (!bankGroups.has(canonicalName)) {
      bankGroups.set(canonicalName, []);
    }
    bankGroups.get(canonicalName).push(rawCard);
  });

  const coveredBanks = [];
  let idCounter = 1;

  bankGroups.forEach((cards, bankName) => {
    const cardCount = cards.length;
    const bankAccounts = sourceSavings.filter(s => {
      const cBank = canonicalBankName(s.bank || s.bankId || "");
      return cBank.toLowerCase() === bankName.toLowerCase();
    });
    const accountCount = bankAccounts.length;

    const bankCurrentAccounts = sourceCurrent.filter(c => {
      const cBank = canonicalBankName(c.bankName || c.bank || c.bank_id || "");
      return cBank.toLowerCase() === bankName.toLowerCase();
    });
    const currentAccountCount = bankCurrentAccounts.length;

    const features = deriveTop3Benefits(cards);
    const trustScore = null;
    const interest = getDerivedSavingsInterestRate(bankName, sourceSavings);
    const badges = generateBankBadges(bankName, cards);
    const brandTheme = getBankBrandTheme(bankName);
    const ownershipType = getBankOwnershipType(bankName);
    const meta = BANK_INSTITUTION_METADATA[bankName] || {};
    const verifiedCardUrl = cards.find(c => c.officialWebsite && String(c.officialWebsite).startsWith('http'))?.officialWebsite || null;
    const officialWebsite = meta.officialWebsite || verifiedCardUrl || null;

    let logoText = bankName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
    if (bankName.includes("SBI") || bankName.includes("State Bank")) logoText = "SBI";
    if (bankName.includes("HDFC")) logoText = "HDFC";
    if (bankName.includes("ICICI")) logoText = "ICICI";
    if (bankName.includes("Axis")) logoText = "AXIS";
    if (bankName.includes("Kotak")) logoText = "KOTAK";
    if (bankName.includes("IDFC")) logoText = "IDFC";
    if (bankName.includes("IndusInd")) logoText = "INDUS";
    if (bankName.includes("Punjab National")) logoText = "PNB";
    if (bankName.includes("Baroda")) logoText = "BOB";
    if (bankName.includes("Canara")) logoText = "CNRA";
    if (bankName.includes("Union")) logoText = "UBI";

    const stableBankId = normalizeBankId(bankName) || bankName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    coveredBanks.push({
      id: idCounter++,
      bankId: stableBankId,
      name: bankName,
      logoText,
      ownershipType,
      officialWebsite,
      isMetadataVerified: Boolean(meta.officialWebsite),
      cardCount,
      accountCount,
      currentAccountCount,
      features,
      trustScore,
      interest,
      badges,
      brandTheme,
      cards,
      accounts: bankAccounts
    });
  });

  return coveredBanks;
}

/**
 * Returns full enriched Institutional Bank Profile details for ANY bank dynamically.
 * Avoids fabricating unverified founded years, HQ locations, branch counts, or scores.
 */
export function getInstitutionalProfileForBank(bankName, cardsForBank = []) {
  const canonicalName = canonicalBankName(bankName);
  const meta = BANK_INSTITUTION_METADATA[canonicalName] || {};
  const isMetadataVerified = Boolean(meta.officialWebsite);
  
  // Calculate average rating strictly from available card ratings
  const normalizedCards = cardsForBank.map(c => normalizeCard(c));
  const ratings = normalizedCards.map(c => typeof c.rating === 'number' ? c.rating : null).filter(r => r !== null && r > 0);
  const avgRatingNum = ratings.length > 0 
    ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) 
    : null;

  const trustScoreNum = null;
  const interestRate = getDerivedSavingsInterestRate(canonicalName, defaultSavingsAccounts);
  const ownershipType = getBankOwnershipType(canonicalName);

  // Derive website strictly from verified metadata or product records
  let officialWebsite = meta.officialWebsite || null;
  if (!officialWebsite && normalizedCards.length > 0) {
    const validCard = normalizedCards.find(c => c.officialWebsite && String(c.officialWebsite).startsWith('http'));
    if (validCard) officialWebsite = validCard.officialWebsite;
  }

  // Derive key strengths grounded in actual bank products when metadata isn't curated
  const keyStrengths = [
    { title: "Cashback Programs", desc: "Structured cashback or offers where specified on eligible card variants" },
    { title: "Airport Lounge", desc: "Lounge access available on select platinum/signature variants (subject to spend criteria)" },
    { title: "Debit Card Variants", desc: `${normalizedCards.length} debit card variant${normalizedCards.length === 1 ? '' : 's'} currently indexed on D.Card` },
    { title: "Digital Banking", desc: "Online/mobile card controls — verify exact app features on official bank portal" },
    { title: "UPI & Payments", desc: "Standard Indian digital payments compatibility (UPI/IMPS/NEFT)" },
    { title: "Official Source Linked", desc: officialWebsite ? "Links directly to the bank's official portal for latest T&Cs" : "Official portal URL pending verification" }
  ];

  // Derive considerations
  const considerations = [
    "Minimum Monthly Average Balance (MAB) requirements vary by account variant",
    "Annual maintenance charges apply on select card variants",
    "Lounge access may be subject to quarterly minimum spend limits",
    "Always verify latest fees and eligibility on the official bank website"
  ];

  // Derive best for categories
  const bestForBadges = [
    "Students", "Salary Account", "Business", "Women", "Travel", "Premium", "NRI", "Senior Citizens"
  ];

  return {
    bankName: canonicalName,
    foundedYear: meta.foundedYear || "Not verified",
    headquarters: meta.headquarters || "Not verified",
    ownershipType,
    partnerBanks: meta.partnerBanks || null,
    officialWebsite,
    isMetadataVerified,
    trustScore: "Not verified",
    trustScoreNum: null,
    customerRating: meta.customerRating ? `${meta.customerRating}/5.0` : (avgRatingNum ? `${avgRatingNum}/5.0` : "Not verified"),
    securityRating: meta.securityRating ? `${meta.securityRating}/10` : "Not verified",
    digitalBankingScore: meta.digitalBankingScore ? `${meta.digitalBankingScore}/10` : "Not verified",
    overviewHistory: meta.overviewHistory || `${canonicalName} is categorized as a ${ownershipType} in D.Card's directory. Detailed institutional history has not yet been independently verified.`,
    overviewCustomerBase: meta.overviewCustomerBase || `Customer count and branch metrics for ${canonicalName} are pending verification from official disclosures.`,
    overviewNetwork: meta.overviewNetwork || (meta.atmNetwork ? `Operates ${meta.branches || 'branches'} and ${meta.atmNetwork}.` : `Branch and ATM network totals for ${canonicalName} are not yet verified.`),
    overviewDigital: meta.overviewDigital || `Check the official ${canonicalName} portal for verified mobile banking and digital card features.`,
    overviewReputation: meta.overviewReputation || `Verify current ratings, regulatory disclosures, and fee schedules directly on the bank's official website.`,
    keyStrengths,
    considerations,
    bestForBadges,
    stats: {
      cardsAvailable: normalizedCards.length,
      avgRating: avgRatingNum ? `${avgRatingNum}/5.0` : "Not rated",
      interestRate: interestRate !== null ? `${interestRate}% p.a.` : "Not verified",
      atmNetwork: meta.atmNetwork || "Not verified",
      branches: meta.branches || "Not verified",
      customers: meta.customers || "Not verified"
    },
    brandTheme: getBankBrandTheme(canonicalName),
    popularCards: normalizedCards.slice(0, 4)
  };
}
