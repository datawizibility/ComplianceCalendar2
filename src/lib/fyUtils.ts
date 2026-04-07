import { format, addDays, startOfMonth, endOfMonth, isAfter, differenceInDays, parseISO, startOfQuarter, endOfQuarter, addMonths } from 'date-fns';

export const getFinancialYear = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed, 0 is Jan
  if (month >= 3) { // April onwards
    return `${year}-${year + 1}`;
  } else {
    return `${year - 1}-${year}`;
  }
};

export const getPreviousFinancialYear = (fy: string): string => {
  const [startYearStr] = fy.split('-');
  const startYear = parseInt(startYearStr);
  return `${startYear - 1}-${startYear}`;
};

export const getFYQuarters = (fy: string) => {
  const [startYearStr] = fy.split('-');
  const startYear = parseInt(startYearStr);
  
  return [
    { name: 'Q1', start: new Date(startYear, 3, 1), end: new Date(startYear, 5, 30) },
    { name: 'Q2', start: new Date(startYear, 6, 1), end: new Date(startYear, 8, 30) },
    { name: 'Q3', start: new Date(startYear, 9, 1), end: new Date(startYear, 11, 31) },
    { name: 'Q4', start: new Date(startYear + 1, 0, 1), end: new Date(startYear + 1, 2, 31) },
  ];
};

export const calculateDueDate = (
  type: 'Periodic' | 'Event-based',
  frequency: string,
  offset: number,
  periodDate: Date,
  triggerDate?: Date
): Date => {
  if (type === 'Event-based' && triggerDate) {
    return addDays(triggerDate, offset);
  }

  let baseDate: Date;
  if (frequency === 'Monthly') {
    baseDate = endOfMonth(periodDate);
  } else if (frequency === 'Quarterly') {
    baseDate = endOfQuarter(periodDate);
  } else if (frequency === 'Half-yearly') {
    // H1: April to Sept (End: Sept 30), H2: Oct to March (End: March 31)
    const month = periodDate.getMonth();
    if (month >= 3 && month <= 8) { // April to Sept
      baseDate = new Date(periodDate.getFullYear(), 8, 30); // Sept 30
    } else {
      // Oct to March
      const year = month < 3 ? periodDate.getFullYear() : periodDate.getFullYear() + 1;
      baseDate = new Date(year, 2, 31); // March 31
    }
  } else if (frequency === 'Annual') {
    // FY end is March 31st
    const fy = getFinancialYear(periodDate);
    const endYear = parseInt(fy.split('-')[1]);
    baseDate = new Date(endYear, 2, 31);
  } else {
    baseDate = periodDate;
  }

  return addDays(baseDate, offset);
};

export const getStatusAndDelay = (dueDateStr: string, filedDateStr?: string) => {
  const now = new Date();
  const dueDate = parseISO(dueDateStr);
  const filedDate = filedDateStr ? parseISO(filedDateStr) : null;

  if (filedDate) {
    return { status: 'Filed' as const, delayDays: 0 };
  }

  if (isAfter(now, dueDate)) {
    const delay = differenceInDays(now, dueDate);
    return { status: 'Overdue' as const, delayDays: delay };
  }

  return { status: 'Pending' as const, delayDays: 0 };
};

export const getEscalationLevel = (delayDays: number) => {
  if (delayDays >= 8) return 3;
  if (delayDays >= 4) return 2;
  if (delayDays >= 1) return 1;
  return 0;
};

export const getEscalationRole = (level: number) => {
  switch (level) {
    case 1: return 'Compliance Officer';
    case 2: return 'CFO';
    case 3: return 'Board';
    default: return null;
  }
};

export const getQuarterFromDate = (date: Date): string => {
  const month = date.getMonth(); // 0-11
  if (month >= 3 && month <= 5) return 'Q1';
  if (month >= 6 && month <= 8) return 'Q2';
  if (month >= 9 && month <= 11) return 'Q3';
  return 'Q4';
};
