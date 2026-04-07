import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Filter, 
  Search, 
  Download, 
  FileText, 
  ExternalLink,
  BarChart2,
  PieChart as PieChartIcon,
  Table as TableIcon
} from 'lucide-react';
import { getComplianceCalendar, getComplianceMasters } from '../services/complianceService';
import { ComplianceCalendar, ComplianceMaster } from '../types';
import { getFinancialYear } from '../lib/fyUtils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { getRegulatorColor, getRegulatorBg } from '../lib/regulatorColors';

const RegulatorView = () => {
  const [data, setData] = useState<ComplianceCalendar[]>([]);
  const [masters, setMasters] = useState<Record<string, ComplianceMaster>>({});
  const [selectedRegulator, setSelectedRegulator] = useState('');
  const [selectedFY, setSelectedFY] = useState(getFinancialYear());
  const [filterStatus, setFilterStatus] = useState('All');

  useEffect(() => {
    const unsubscribe = getComplianceCalendar(selectedFY, (items) => {
      setData(items);
    });
    loadMasters();
    return () => unsubscribe();
  }, [selectedFY]);

  const loadMasters = async () => {
    const m = await getComplianceMasters();
    if (m) {
      const masterMap = m.reduce((acc, curr) => ({ ...acc, [curr.id]: curr }), {});
      setMasters(masterMap);
      
      // Set initial regulator if not set
      const uniqueRegulators = Array.from(new Set(m.map(item => item.regulator))).sort();
      if (uniqueRegulators.length > 0 && !selectedRegulator) {
        setSelectedRegulator(uniqueRegulators[0]);
      }
    }
  };

  const regulators = Array.from(new Set(Object.values(masters).map((m: any) => m.regulator))).sort();

  const filteredData = data.filter(item => {
    const master = masters[item.masterId];
    if (!master || master.regulator !== selectedRegulator) return false;
    if (filterStatus !== 'All' && item.status !== filterStatus) return false;
    return true;
  });

  const chartData = [
    { name: 'Filed', value: filteredData.filter(i => i.status === 'Filed').length },
    { name: 'Pending', value: filteredData.filter(i => i.status === 'Pending').length },
    { name: 'Overdue', value: filteredData.filter(i => i.status === 'Overdue').length },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Regulator Dedicated View</h1>
          <p className="text-slate-500">Compliance tracking for {selectedRegulator}</p>
        </div>
        
        <div className="flex items-center gap-2 p-1 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
          {regulators.map(reg => (
            <button
              key={reg}
              onClick={() => setSelectedRegulator(reg)}
              className={`px-6 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                selectedRegulator === reg 
                  ? `${getRegulatorBg(reg)} shadow-lg` 
                  : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              {reg}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Stats & Chart */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
              <BarChart2 size={20} className="text-blue-600" />
              Status Visualization
            </h3>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={
                        entry.name === 'Filed' ? '#22C55E' : 
                        entry.name === 'Overdue' ? '#EF4444' : '#EAB308'
                      } />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-xl">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Quick Stats</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-800 rounded-xl">
                <p className="text-2xl font-bold">{filteredData.length}</p>
                <p className="text-xs text-slate-400">Total Forms</p>
              </div>
              <div className="p-4 bg-slate-800 rounded-xl">
                <p className="text-2xl font-bold text-red-400">{filteredData.filter(i => i.status === 'Overdue').length}</p>
                <p className="text-xs text-slate-400">Overdue</p>
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Filter size={18} className="text-slate-400" />
              <select 
                className="bg-transparent border-none text-sm font-bold text-slate-700 outline-none cursor-pointer"
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="Pending">Pending</option>
                <option value="Filed">Filed</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
            <div className="flex-1" />
            <button className="flex items-center gap-2 text-sm font-bold text-blue-600 hover:bg-blue-50 px-4 py-2 rounded-xl transition-colors">
              <Download size={18} />
              Export Report
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Form Code</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Period</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Due Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredData.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{masters[item.masterId]?.formCode}</div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">{masters[item.masterId]?.riskLevel} Risk</div>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-600">{item.period}</td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-900">{item.dueDate.split('T')[0]}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        item.status === 'Filed' ? 'bg-green-100 text-green-600' :
                        item.status === 'Overdue' ? 'bg-red-100 text-red-600' :
                        'bg-yellow-100 text-yellow-600'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="p-2 text-slate-400 hover:text-blue-600 transition-colors">
                        <ExternalLink size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegulatorView;
