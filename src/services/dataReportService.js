import {
  db,
  collection,
  addDoc,
  serverTimestamp
} from '../lib/firebase';

const COLLECTION_NAME = 'data_reports';

export const ALLOWED_ENTITY_TYPES = ['bank', 'debit_card', 'savings_account', 'current_account'];

export const dataReportService = {
  /**
   * Submit an incorrect-data report to Cloud Firestore `data_reports` collection.
   * Write-only for public visitors and users; readable/manageable by admins only.
   */
  async submitReport({
    pageUrl,
    pageTitle,
    entityType,
    entityId,
    entityName,
    reportedField,
    description,
    reporterEmail,
    user
  }) {
    const cleanField = String(reportedField || '').trim();
    const cleanDescription = String(description || '').trim();
    const cleanEntityType = ALLOWED_ENTITY_TYPES.includes(entityType) ? entityType : 'bank';
    const cleanEntityName = String(entityName || '').trim().slice(0, 150);
    const cleanEntityId = String(entityId || '').trim().slice(0, 120);
    const cleanPageUrl = String(pageUrl || (typeof window !== 'undefined' ? window.location.pathname : '')).trim().slice(0, 300);
    const cleanPageTitle = String(pageTitle || (typeof document !== 'undefined' ? document.title : '')).trim().slice(0, 200);

    if (cleanField.length < 2) {
      throw new Error('Please select or specify the field that looks incorrect.');
    }
    if (cleanDescription.length < 10) {
      throw new Error('Please describe what is incorrect (at least 10 characters).');
    }

    const authUid = user?.uid || null;
    const authEmail = user?.email || null;
    const cleanEmail = authUid
      ? authEmail
      : (reporterEmail && String(reporterEmail).trim() ? String(reporterEmail).trim().slice(0, 150) : null);

    const payload = {
      pageUrl: cleanPageUrl,
      pageTitle: cleanPageTitle,
      entityType: cleanEntityType,
      entityId: cleanEntityId,
      entityName: cleanEntityName,
      reportedField: cleanField.slice(0, 100),
      description: cleanDescription.slice(0, 2000),
      userId: authUid,
      reporterEmail: cleanEmail,
      status: 'Pending',
      createdAt: serverTimestamp(),
      submittedDate: new Date().toISOString().split('T')[0]
    };

    try {
      const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
      return { id: docRef.id, success: true };
    } catch (error) {
      console.error('Data report submission error:', error);
      throw error;
    }
  }
};

export default dataReportService;
