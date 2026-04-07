export type UserRole = 'Admin' | 'Compliance Officer' | 'CFO' | 'Board';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export type ComplianceType = 'Periodic' | 'Event-based';
export type Frequency = 'Monthly' | 'Quarterly' | 'Half-yearly' | 'Annual' | 'N/A';
export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type ComplianceStatus = 'Pending' | 'Filed' | 'Overdue';

export interface ComplianceMaster {
  id: string;
  regulator: string;
  formCode: string;
  formName: string;
  complianceType: ComplianceType;
  frequency: Frequency;
  dueDayOffset: number;
  riskLevel: RiskLevel;
  active: boolean;
  description?: string;
  remarks?: string;
  assignedTo?: string; // User UID
}

export interface ComplianceCalendar {
  id: string;
  masterId: string;
  financialYear: string;
  period: string;
  dueDate: string;
  status: ComplianceStatus;
  delayDays: number;
  filedDate?: string;
  remarks?: string;
  notifiedRoles?: UserRole[];
  escalationLevel: number;
  eventTriggerDate?: string;
  master?: ComplianceMaster; // Joined data
}

export interface RiskEscalationMatrix {
  id: string;
  delayDaysMin: number;
  delayDaysMax: number;
  escalationRole: string;
  notificationTemplate: string;
}

export interface DocumentRecord {
  id: string;
  calendarId: string;
  documentType: 'Acknowledgement' | 'Challan' | 'Return' | 'SRN' | 'Other';
  fileUrl: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  version: number;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  action: string;
  complianceId?: string;
  oldValue?: any;
  newValue?: any;
  timestamp: string;
  deleted: boolean;
}
