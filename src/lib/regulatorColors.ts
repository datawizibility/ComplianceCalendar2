export const REGULATOR_COLORS: Record<string, string> = {
  'GST': 'text-blue-600',
  'IT': 'text-orange-600',
  'ABC': 'text-green-600',
  'ROC': 'text-purple-600',
  'RBI': 'text-red-600',
  'SEBI': 'text-indigo-600',
  'MCA': 'text-cyan-600',
  'PF': 'text-emerald-600',
  'ESI': 'text-teal-600',
};

export const getRegulatorColor = (regulator: string | undefined): string => {
  if (!regulator) return 'text-slate-600';
  const upper = regulator.toUpperCase();
  return REGULATOR_COLORS[upper] || 'text-slate-600';
};

export const getRegulatorBg = (regulator: string | undefined): string => {
  if (!regulator) return 'bg-slate-100 text-slate-600';
  const upper = regulator.toUpperCase();
  const colors: Record<string, string> = {
    'GST': 'bg-blue-50 text-blue-700 border-blue-100',
    'IT': 'bg-orange-50 text-orange-700 border-orange-100',
    'ABC': 'bg-green-50 text-green-700 border-green-100',
    'ROC': 'bg-purple-50 text-purple-700 border-purple-100',
    'RBI': 'bg-red-50 text-red-700 border-red-100',
    'SEBI': 'bg-indigo-50 text-indigo-700 border-indigo-100',
    'MCA': 'bg-cyan-50 text-cyan-700 border-cyan-100',
    'PF': 'bg-emerald-50 text-emerald-700 border-emerald-100',
    'ESI': 'bg-teal-50 text-teal-700 border-teal-100',
  };
  return colors[upper] || 'bg-slate-50 text-slate-700 border-slate-100';
};
