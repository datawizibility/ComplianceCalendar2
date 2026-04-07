import React, { useState, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from 'recharts';
import { 
  AlertTriangle, CheckCircle2, Clock, ShieldAlert, 
  Calendar, Filter, ChevronRight, List
} from 'lucide-react';
import { getComplianceCalendar, getComplianceMasters } from '../services/complianceService';
import { ComplianceCalendar, ComplianceMaster } from '../types';
import { getFinancialYear, getPreviousFinancialYear, getQuarterFromDate } from '../lib/fyUtils';
import { auth } from '../firebase';
import { useUser } from '../components/UserProvider';
import { 
  parseISO, isAfter, isBefore, addDays, startOfToday, 
  differenceInDays, isSameMonth, isSameQuarter, format 
} from 'date-fns';
import { getRegulatorColor } from '../lib/regulatorColors';

const COLORS = {
  Pending: '#EAB308', // Yellow
  Filed: '#22C55E',   // Green
  Overdue: '#EF4444', // Red
  High: '#A855F7',    // Purple
  Event: '#3B82F6'    // Blue
};

const Dashboard = () => {
  const { isAdmin, user } = useUser();
  const [data, setData] = useState<ComplianceCalendar[]>([]);
  const [masters, setMasters] = useState<Record<string, ComplianceMaster>>({});
  const [periodFilter, setPeriodFilter] = useState<'Month' | 'Quarter' | 'Year'>('Month');
  
  const currentFY = getFinancialYear();
  const previousFY = getPreviousFinancialYear(currentFY);

  useEffect(() => {
    const unsubscribe = getComplianceCalendar([previousFY, currentFY], (items) => {
      setData(items);
    });
    loadMasters();
    return () => unsubscribe();
  }, [currentFY, previousFY]);

  const loadMasters = async () => {
    const m = await getComplianceMasters();
    if (m) {
      const masterMap = m.reduce((acc, curr) => ({ ...acc, [curr.id]: curr }), {});
      setMasters(masterMap);
    }
  };

  const today = startOfToday();
  const next7Days = addDays(today, 7);

  const filteredByMaster = data.filter(i => {
    const master = masters[i.masterId];
    if (!master) return false;
    // If not admin, only show assigned tasks
    if (!isAdmin && master.assignedTo && master.assignedTo !== user?.uid) return false;
    return true;
  });

  // Filter data based on selected period for specific KPIs
  const periodData = filteredByMaster.filter(i => {
    const dueDate = parseISO(i.dueDate);
    if (periodFilter === 'Month') return isSameMonth(dueDate, today);
    if (periodFilter === 'Quarter') return isSameQuarter(dueDate, today);
    return i.financialYear === currentFY; // Year filter
  });

  const stats = {
    totalTasks: periodData.length,
    filed: periodData.filter(i => i.status === 'Filed').length,
    dueSoon: filteredByMaster.filter(i => {
      const dueDate = parseISO(i.dueDate);
      return i.status === 'Pending' && 
             isAfter(dueDate, today) && 
             isBefore(dueDate, next7Days);
    }).length,
    filedPostDue: periodData.filter(i => {
      if (i.status !== 'Filed' || !i.filedDate) return false;
      return isAfter(parseISO(i.filedDate), parseISO(i.dueDate));
    }).length,
    overdue: filteredByMaster.filter(i => i.status === 'Overdue').length
  };

  const statusData = [
    { name: 'Pending', value: periodData.filter(i => i.status === 'Pending').length },
    { name: 'Filed', value: periodData.filter(i => i.status === 'Filed').length },
    { name: 'Overdue', value: periodData.filter(i => i.status === 'Overdue').length },
  ];

  const uniqueRegulators = Array.from(new Set((Object.values(masters) as ComplianceMaster[]).map(m => m.regulator))).sort();
  const regulatorData = uniqueRegulators.map(reg => ({
    name: reg,
    count: periodData.filter(i => masters[i.masterId]?.regulator === reg).length,
    overdue: periodData.filter(i => masters[i.masterId]?.regulator === reg && i.status === 'Overdue').length
  }));

  const upcomingTasks = filteredByMaster
    .filter(i => {
      const dueDate = parseISO(i.dueDate);
      return i.status === 'Pending' && isAfter(dueDate, today) && isBefore(dueDate, next7Days);
    })
    .sort((a, b) => parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime());

  const eventCompliances = filteredByMaster.filter(i => masters[i.masterId]?.complianceType === 'Event-based' && i.status !== 'Filed');

  const currentQuarter = getQuarterFromDate(today);
  const fyEndYear = currentFY.split('-')[1];
  const welcomeDateStr = `${format(today, 'do MMMM yyyy')}, ${currentQuarter[1]}QFY${fyEndYear}`;

  return (
    <div className="space-y-8">
      {/* Welcome & Date Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-8 rounded-3xl text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
          <h2 className="text-3xl font-bold tracking-tight">Welcome, {auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'User'}</h2>
          <p className="text-slate-400 mt-2 font-medium">{welcomeDateStr}</p>
        </div>
        <div className="relative z-10 flex items-center gap-2 p-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl">
          {(['Month', 'Quarter', 'Year'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriodFilter(p)}
              className={`px-6 py-2 rounded-xl text-xs font-bold transition-all ${
                periodFilter === p 
                  ? 'bg-white text-slate-900 shadow-xl' 
                  : 'text-white/70 hover:bg-white/10'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        {/* Decorative background elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/20 rounded-full blur-3xl -mr-32 -mt-32"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-600/10 rounded-full blur-3xl -ml-24 -mb-24"></div>
      </div>

      {/* KPI Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
        <KPITile 
          title={`Total Tasks (${periodFilter})`} 
          value={stats.totalTasks} 
          icon={List} 
          color="bg-slate-50 text-slate-600 border-slate-100" 
          trend="Target"
        />
        <KPITile 
          title="Filed" 
          value={stats.filed} 
          icon={CheckCircle2} 
          color="bg-green-50 text-green-600 border-green-100" 
          trend="Completed"
        />
        <KPITile 
          title="Due in 7 Days" 
          value={stats.dueSoon} 
          icon={Clock} 
          color="bg-yellow-50 text-yellow-600 border-yellow-100" 
          trend="Upcoming"
        />
        <KPITile 
          title="Filed Post Due" 
          value={stats.filedPostDue} 
          icon={ShieldAlert} 
          color="bg-purple-50 text-purple-600 border-purple-100" 
          trend="Delayed"
        />
        <KPITile 
          title="Overdue" 
          value={stats.overdue} 
          icon={AlertTriangle} 
          color="bg-red-50 text-red-600 border-red-100" 
          trend="Critical"
        />
      </div>

      {/* Row 1: Status Breakdown & Next 7 Days */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChartCard title="Compliance Status Breakdown" subtitle="Overall distribution of filing status">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={Object.values(COLORS)[index % 3]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard 
          title="Next 7 Days Compliances" 
          subtitle="Upcoming deadlines requiring immediate attention"
        >
          <div className="overflow-hidden rounded-xl border border-slate-100 mt-2">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Form</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Regulator</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Due Date</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {upcomingTasks.length > 0 ? upcomingTasks.map((item) => {
                  const master = masters[item.masterId];
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="text-xs font-bold text-slate-900">{master?.formCode}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-bold ${getRegulatorColor(master?.regulator)}`}>{master?.regulator}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-600">{format(parseISO(item.dueDate), 'dd MMM')}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          master?.riskLevel === 'High' || master?.riskLevel === 'Critical' 
                            ? 'bg-red-100 text-red-600' 
                            : master?.riskLevel === 'Medium' 
                              ? 'bg-yellow-100 text-yellow-600' 
                              : 'bg-blue-100 text-blue-600'
                        }`}>
                          {master?.riskLevel}
                        </span>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400 text-xs italic">
                      No compliances due in the next 7 days
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      {/* Row 2: Regulator-wise Exposure (Expanded) */}
      <div className="grid grid-cols-1 gap-8">
        <ChartCard 
          title="Regulator-wise Exposure" 
          subtitle="Total vs Overdue compliances per regulator"
        >
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={regulatorData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Total" />
              <Bar dataKey="overdue" fill="#EF4444" radius={[4, 4, 0, 0]} name="Overdue" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};

const KPITile = ({ title, value, icon: Icon, color, trend }: any) => (
  <div className={`p-6 rounded-2xl border ${color} shadow-sm transition-all hover:shadow-md`}>
    <div className="flex items-center justify-between mb-4">
      <div className="p-2 rounded-xl bg-white/50">
        <Icon size={24} />
      </div>
      <span className="text-xs font-bold uppercase tracking-wider opacity-70">{trend}</span>
    </div>
    <div className="space-y-1">
      <h3 className="text-3xl font-bold tracking-tight">{value}</h3>
      <p className="text-sm font-medium opacity-80">{title}</p>
    </div>
  </div>
);

const ChartCard = ({ title, subtitle, children }: any) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
    <div className="mb-6">
      <h3 className="text-lg font-bold text-slate-800">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
    </div>
    {children}
  </div>
);

export default Dashboard;
