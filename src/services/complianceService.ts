import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  Timestamp,
  serverTimestamp,
  getDoc,
  setDoc,
  deleteDoc
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { 
  ComplianceMaster, 
  ComplianceCalendar, 
  ComplianceStatus, 
  AuditLogEntry, 
  DocumentRecord,
  UserRole
} from '../types';
import { getStatusAndDelay, getEscalationLevel } from '../lib/fyUtils';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Audit Logging Helper
export const logAction = async (action: string, complianceId?: string, oldValue?: any, newValue?: any) => {
  if (!auth.currentUser) return;
  
  const log: any = {
    userId: auth.currentUser.uid,
    action,
    complianceId: complianceId ?? null,
    oldValue: oldValue ?? null,
    newValue: newValue ?? null,
    timestamp: new Date().toISOString(),
    deleted: false
  };

  try {
    await addDoc(collection(db, 'audit_log'), log);
  } catch (error) {
    console.error('Failed to log action:', error);
  }
};

// Compliance Master Services
export const getComplianceMasters = async () => {
  try {
    const q = query(collection(db, 'compliance_master'), where('active', '==', true));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ComplianceMaster));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'compliance_master');
  }
};

export const createComplianceMaster = async (master: Omit<ComplianceMaster, 'id'>) => {
  try {
    const docRef = await addDoc(collection(db, 'compliance_master'), master);
    await logAction('CREATE_COMPLIANCE_MASTER', docRef.id, null, master);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'compliance_master');
  }
};

export const updateComplianceMaster = async (id: string, updates: Partial<ComplianceMaster>) => {
  try {
    const docRef = doc(db, 'compliance_master', id);
    const oldSnap = await getDoc(docRef);
    const oldData = oldSnap.data();
    await updateDoc(docRef, updates);
    await logAction('UPDATE_COMPLIANCE_MASTER', id, oldData, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'compliance_master');
  }
};

export const deleteComplianceMaster = async (id: string) => {
  try {
    // 1. Delete the master document
    const docRef = doc(db, 'compliance_master', id);
    await deleteDoc(docRef);

    // 2. Find and delete all associated calendar entries
    const q = query(collection(db, 'compliance_calendar'), where('masterId', '==', id));
    const snapshot = await getDocs(q);
    const calendarIds = snapshot.docs.map(d => d.id);
    
    const deleteCalendarPromises = snapshot.docs.map(d => deleteDoc(doc(db, 'compliance_calendar', d.id)));
    await Promise.all(deleteCalendarPromises);

    // 3. Find and delete all associated documents for those calendar entries
    if (calendarIds.length > 0) {
      // Firestore 'in' query limit is 10, but we can just loop or do multiple queries if needed.
      // For simplicity and safety with potential large numbers, we'll loop in chunks or just delete all docs matching each calendarId.
      for (const calId of calendarIds) {
        const docQ = query(collection(db, 'document_repository'), where('calendarId', '==', calId));
        const docSnap = await getDocs(docQ);
        const deleteDocPromises = docSnap.docs.map(d => deleteDoc(doc(db, 'document_repository', d.id)));
        await Promise.all(deleteDocPromises);
      }
    }

    await logAction('DELETE_COMPLIANCE_MASTER', id, { deleted: true, entriesDeleted: calendarIds.length }, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'compliance_master');
  }
};

export const deleteComplianceCalendarEntry = async (id: string) => {
  try {
    console.log('Attempting to delete calendar entry:', id);
    const docRef = doc(db, 'compliance_calendar', id);
    await deleteDoc(docRef);
    console.log('Successfully deleted calendar entry:', id);
    await logAction('DELETE_COMPLIANCE_CALENDAR', id, { deleted: true }, null);
  } catch (error) {
    console.error('Error in deleteComplianceCalendarEntry:', error);
    handleFirestoreError(error, OperationType.DELETE, 'compliance_calendar');
  }
};

export const clearComplianceCalendar = async (fy: string) => {
  try {
    const q = query(collection(db, 'compliance_calendar'), where('financialYear', '==', fy));
    const snapshot = await getDocs(q);
    const promises = snapshot.docs.map(d => deleteDoc(doc(db, 'compliance_calendar', d.id)));
    await Promise.all(promises);
    await logAction('CLEAR_COMPLIANCE_CALENDAR', undefined, { fy }, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'compliance_calendar');
  }
};

// Compliance Calendar Services
export const checkCalendarEntryExists = async (masterId: string, fy: string, period: string) => {
  try {
    const q = query(
      collection(db, 'compliance_calendar'),
      where('masterId', '==', masterId),
      where('financialYear', '==', fy),
      where('period', '==', period)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'compliance_calendar');
    return false;
  }
};

export const getComplianceCalendar = (fys: string | string[], callback: (data: ComplianceCalendar[]) => void) => {
  const fyList = Array.isArray(fys) ? fys : [fys];
  const q = query(
    collection(db, 'compliance_calendar'), 
    where('financialYear', 'in', fyList),
    orderBy('dueDate', 'asc')
  );

  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ComplianceCalendar));
    callback(data);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'compliance_calendar');
  });
};

export const updateComplianceStatus = async (calendarId: string, filedDate?: string) => {
  try {
    const docRef = doc(db, 'compliance_calendar', calendarId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) throw new Error('Compliance record not found');
    
    const data = docSnap.data() as ComplianceCalendar;
    const { status, delayDays } = getStatusAndDelay(data.dueDate, filedDate);
    const escalationLevel = getEscalationLevel(delayDays);

    const updates: Partial<ComplianceCalendar> = {
      status,
      delayDays,
      filedDate,
      escalationLevel
    };

    await updateDoc(docRef, updates);
    await logAction('UPDATE_COMPLIANCE_STATUS', calendarId, data, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'compliance_calendar');
  }
};

export const updateComplianceDueDate = async (calendarId: string, newDueDate: string) => {
  try {
    const docRef = doc(db, 'compliance_calendar', calendarId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) throw new Error('Compliance record not found');

    const data = docSnap.data() as ComplianceCalendar;
    const { status, delayDays } = getStatusAndDelay(newDueDate, data.filedDate);
    const escalationLevel = getEscalationLevel(delayDays);

    const updates: Partial<ComplianceCalendar> = {
      dueDate: newDueDate,
      status,
      delayDays,
      escalationLevel
    };

    await updateDoc(docRef, updates);
    await logAction('UPDATE_COMPLIANCE_DUE_DATE', calendarId, data, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'compliance_calendar');
  }
};

export const fileCompliance = async (calendarId: string, filedDate: string, remarks?: string, notifiedRoles?: UserRole[]) => {
  try {
    const docRef = doc(db, 'compliance_calendar', calendarId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) throw new Error('Compliance record not found');
    
    const data = docSnap.data() as ComplianceCalendar;
    const { status, delayDays } = getStatusAndDelay(data.dueDate, filedDate);
    const escalationLevel = getEscalationLevel(delayDays);

    const updates: Partial<ComplianceCalendar> = {
      status,
      delayDays,
      filedDate,
      remarks,
      notifiedRoles,
      escalationLevel
    };

    await updateDoc(docRef, updates);
    await logAction('FILE_COMPLIANCE', calendarId, data, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'compliance_calendar');
  }
};

export const bulkFileCompliances = async (calendarIds: string[], filedDate: string) => {
  try {
    const promises = calendarIds.map(id => updateComplianceStatus(id, filedDate));
    await Promise.all(promises);
    await logAction('BULK_FILE_COMPLIANCES', undefined, { count: calendarIds.length }, { filedDate });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'compliance_calendar');
  }
};

// Document Services
export const uploadDocument = async (calendarId: string, docData: Omit<DocumentRecord, 'id' | 'uploadedAt' | 'uploadedBy' | 'version'>) => {
  try {
    if (!auth.currentUser) throw new Error('User not authenticated');
    
    const newDoc: Omit<DocumentRecord, 'id'> = {
      ...docData,
      calendarId,
      uploadedBy: auth.currentUser.uid,
      uploadedAt: new Date().toISOString(),
      version: 1 // Simple versioning for now
    };

    const docRef = await addDoc(collection(db, 'document_repository'), newDoc);
    
    // Also mark compliance as filed if it wasn't already
    await updateComplianceStatus(calendarId, new Date().toISOString());
    
    await logAction('UPLOAD_DOCUMENT', calendarId, null, newDoc);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'document_repository');
  }
};

export const getDocumentsForCompliance = (calendarId: string, callback: (docs: DocumentRecord[]) => void) => {
  const q = query(
    collection(db, 'document_repository'),
    where('calendarId', '==', calendarId),
    orderBy('uploadedAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DocumentRecord)));
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'document_repository');
  });
};
