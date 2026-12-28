/**
 * Explicit canonical Indian State & Union Territory normalizer (36 total: 28 States + 8 UTs).
 * Maps all 42 raw labels observed in RBI 2025 India Geodata without guessing unknown labels.
 */

export const CANONICAL_INDIA_STATES_UTS = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal'
];

export const RAW_STATE_EXPLICIT_MAP = {
  'Andaman & Nicobar': 'Andaman and Nicobar Islands',
  'Andhra Pradesh': 'Andhra Pradesh',
  'Arunachal Pradesh': 'Arunachal Pradesh',
  'Assam': 'Assam',
  'Bihar': 'Bihar',
  'Chandigarh': 'Chandigarh',
  'Chhattisgarh': 'Chhattisgarh',
  'DADRA AND NAGAR HAVELI AND DAMAN AND DIU': 'Dadra and Nagar Haveli and Daman and Diu',
  'Dadra and Nagar Haveli and Daman and Diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi': 'Delhi',
  'Goa': 'Goa',
  'Gujarat': 'Gujarat',
  'Haryana': 'Haryana',
  'Himachal Pradesh': 'Himachal Pradesh',
  'Jammu & Kashmir': 'Jammu and Kashmir',
  'Jharkhand': 'Jharkhand',
  'KARNATAKA': 'Karnataka',
  'Karnataka': 'Karnataka',
  'Kerala': 'Kerala',
  'LAKSHADWEEP': 'Lakshadweep',
  'Ladakh': 'Ladakh',
  'Lakshadweep': 'Lakshadweep',
  'MAHARASHTRA': 'Maharashtra',
  'Madhya Pradesh': 'Madhya Pradesh',
  'Maharashtra': 'Maharashtra',
  'Manipur': 'Manipur',
  'Meghalaya': 'Meghalaya',
  'Mizoram': 'Mizoram',
  'Nagaland': 'Nagaland',
  'Odisha': 'Odisha',
  'Puducherry': 'Puducherry',
  'Punjab': 'Punjab',
  'Rajasthan': 'Rajasthan',
  'Sikkim': 'Sikkim',
  'TAMIL NADU': 'Tamil Nadu',
  'Tamil Nadu': 'Tamil Nadu',
  'Telangana': 'Telangana',
  'Tripura': 'Tripura',
  'Uttar Pradesh': 'Uttar Pradesh',
  'Uttarakhand': 'Uttarakhand',
  'WEST BENGAL': 'West Bengal',
  'West Bengal': 'West Bengal'
};

/**
 * Normalizes a raw state label while preserving originalSourceLabel.
 * Never silently guesses unknown or ambiguous labels.
 */
export function normalizeIndianState(rawLabel) {
  const original = String(rawLabel ?? '').trim();
  if (!original) {
    return { canonicalState: null, originalSourceLabel: original, isAmbiguous: true };
  }
  const direct = RAW_STATE_EXPLICIT_MAP[original];
  if (direct) {
    return { canonicalState: direct, originalSourceLabel: original, isAmbiguous: false };
  }
  // Exact case-insensitive match against canonical 36 States/UTs
  const canonicalMatch = CANONICAL_INDIA_STATES_UTS.find(
    (s) => s.toLowerCase() === original.toLowerCase()
  );
  if (canonicalMatch) {
    return { canonicalState: canonicalMatch, originalSourceLabel: original, isAmbiguous: false };
  }
  // Exact case-insensitive check against explicit keys only
  const foundKey = Object.keys(RAW_STATE_EXPLICIT_MAP).find(
    (k) => k.toLowerCase() === original.toLowerCase()
  );
  if (foundKey) {
    return { canonicalState: RAW_STATE_EXPLICIT_MAP[foundKey], originalSourceLabel: original, isAmbiguous: false };
  }
  return { canonicalState: null, originalSourceLabel: original, isAmbiguous: true };
}
