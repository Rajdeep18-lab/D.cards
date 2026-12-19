import React, { useState, useEffect } from 'react';
import { X, Flag, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import { dataReportService } from '../services/dataReportService';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';

const FIELD_OPTIONS = {
  bank: [
    'Bank Name / Category',
    'Official Website URL',
    'Headquarters / Founded Year',
    'Branches / ATM Network',
    'Interest Rate',
    'Product Listing Missing/Outdated',
    'Other'
  ],
  debit_card: [
    'Annual / Joining Fee',
    'ATM / POS Limit',
    'Lounge Access',
    'Cashback / Rewards',
    'Forex Markup',
    'Eligibility / Account Linkage',
    'Official Apply Link',
    'Verification Date / Status',
    'Other'
  ],
  savings_account: [
    'Interest Rate',
    'Minimum Balance (MAB/AMB)',
    'Non-Maintenance Charges',
    'Linked Debit Card',
    'Eligibility / Opening Process',
    'Official Source Link',
    'Other'
  ],
  current_account: [
    'Minimum Balance (MAB/AQB)',
    'Non-Maintenance Penalty',
    'Cash Deposit Limit',
    'Cheque Leaves / NEFT / RTGS',
    'Linked Business Debit Card',
    'Eligibility / Business Type',
    'Official Source Link',
    'Other'
  ]
};

export default function ReportDataModal({
  isOpen,
  onClose,
  entityType = 'bank',
  entityId = '',
  entityName = '',
  pageUrl = ''
}) {
  const { user } = useAuth();
  const { isHindi } = useLanguage();
  const options = FIELD_OPTIONS[entityType] || FIELD_OPTIONS.bank;

  const [reportedField, setReportedField] = useState(options[0]);
  const [description, setDescription] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReportedField((FIELD_OPTIONS[entityType] || FIELD_OPTIONS.bank)[0]);
      setDescription('');
      setReporterEmail(user?.email || '');
      setSubmitted(false);
      setError('');
    }
  }, [isOpen, entityType, user]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (description.trim().length < 10) {
      setError(
        isHindi
          ? 'कृपया कम से कम 10 अक्षरों में गलत जानकारी का विवरण लिखें।'
          : 'Please describe what looks incorrect (at least 10 characters).'
      );
      return;
    }

    setSubmitting(true);
    try {
      await dataReportService.submitReport({
        pageUrl: pageUrl || (typeof window !== 'undefined' ? window.location.pathname : ''),
        pageTitle: typeof document !== 'undefined' ? document.title : '',
        entityType,
        entityId,
        entityName,
        reportedField,
        description,
        reporterEmail: user?.email || reporterEmail,
        user
      });
      setSubmitted(true);
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError(
          isHindi
            ? 'रिपोर्ट सेवा अभी अस्थायी रूप से अनुपलब्ध है। कृपया संपर्क पृष्ठ के माध्यम से रिपोर्ट करें।'
            : 'Reporting is temporarily unavailable. Please notify us via the Contact page.'
        );
      } else {
        setError(
          err?.message ||
          (isHindi ? 'रिपोर्ट भेजने में समस्या आई। कृपया पुनः प्रयास करें।' : 'Could not submit report. Please try again.')
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-data-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-slate-700 shadow-2xl text-left">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-[#E5E7EB] dark:border-slate-800 sticky top-0 bg-white dark:bg-[#1E293B] z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="report-data-modal-title" className="text-base font-bold text-[#1F2937] dark:text-white">
                {isHindi ? 'गलत जानकारी रिपोर्ट करें' : 'Report Incorrect Data'}
              </h2>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate max-w-[200px] sm:max-w-[300px]">
                {entityName || (isHindi ? 'चयनित पृष्ठ' : 'Current page')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#6B7280] hover:text-[#1F2937] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="text-center py-6 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="text-base font-bold text-[#1F2937] dark:text-white">
                {isHindi ? 'धन्यवाद! आपकी रिपोर्ट प्राप्त हुई।' : 'Thank you! Report received.'}
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-sm mx-auto">
                {isHindi
                  ? 'आपकी रिपोर्ट सुरक्षित रूप से दर्ज कर ली गई है और हमारी टीम इसे आधिकारिक बैंक स्रोतों से सत्यापित करेगी। आपकी जानकारी सार्वजनिक नहीं की जाएगी।'
                  : 'Your report has been stored privately for review against official bank sources. It will not be displayed publicly.'}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
              >
                {isHindi ? 'बंद करें' : 'Close'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#374151] dark:text-slate-300 mb-1.5">
                  {isHindi ? 'कौन सी जानकारी गलत है?' : 'Which field looks incorrect?'}
                </label>
                <select
                  value={reportedField}
                  onChange={(e) => setReportedField(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-xs text-[#1F2937] dark:text-white focus:outline-none focus:border-[#2563EB]"
                >
                  {options.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#374151] dark:text-slate-300 mb-1.5">
                  {isHindi ? 'सही विवरण और स्रोत (यदि ज्ञात हो)' : 'What should be updated? (include official link if known)'}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  required
                  placeholder={
                    isHindi
                      ? 'जैसे: वार्षिक शुल्क आधिकारिक वेबसाइट के अनुसार बदल गया है...'
                      : 'Example: The annual fee shown differs from the latest bank fee schedule...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-xs text-[#1F2937] dark:text-white focus:outline-none focus:border-[#2563EB] resize-none"
                />
                <div className="text-[10px] text-[#6B7280] dark:text-slate-400 text-right mt-1">
                  {description.length}/2000
                </div>
              </div>

              {!user && (
                <div>
                  <label className="block text-xs font-bold text-[#374151] dark:text-slate-300 mb-1.5">
                    {isHindi ? 'आपका ईमेल (वैकल्पिक — निजी रखा जाएगा)' : 'Your Email (optional — kept private)'}
                  </label>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    maxLength={150}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-xs text-[#1F2937] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <p className="text-[10.5px] text-[#6B7280] dark:text-slate-400">
                {isHindi
                  ? 'गोपनीयता नोट: रिपोर्ट केवल D.CARD समीक्षा टीम के लिए निजी रूप से सहेजी जाती हैं।'
                  : 'Privacy note: Reports are stored privately for D.CARD verification review and are never shown publicly.'}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? (isHindi ? 'भेज रहे हैं...' : 'Submitting...') : (isHindi ? 'रिपोर्ट भेजें' : 'Submit Report')}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
