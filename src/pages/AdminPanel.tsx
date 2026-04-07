import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  RefreshCw, 
  Trash2, 
  Edit3, 
  CheckCircle, 
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  getComplianceMasters, 
  createComplianceMaster, 
  updateComplianceMaster,
  deleteComplianceMaster,
  logAction,
  getComplianceCalendar,
  checkCalendarEntryExists
} from '../services/complianceService';
import { ComplianceMaster, ComplianceCalendar, ComplianceType, Frequency, RiskLevel } from '../types';
import { getFinancialYear, calculateDueDate } from '../lib/fyUtils';
import { format } from 'date-fns';
import { addDoc, collection, getDocs, query } from 'firebase/firestore';
import { db } from '../firebase';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { useToast } from '../components/ToastProvider';
import { UserProfile } from '../types';
import { getRegulatorColor } from '../lib/regulatorColors';

const AdminPanel = () => {
  const { showToast } = useToast();
  const [masters, setMasters] = useState<ComplianceMaster[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newMaster, setNewMaster] = useState<Partial<ComplianceMaster>>({
    complianceType: 'Periodic',
    frequency: 'Monthly',
    riskLevel: 'Medium',
    active: true,
    dueDayOffset: 7,
    remarks: ''
  });

  const [generating, setGenerating] = useState(false);
  const [selectedFY, setSelectedFY] = useState(getFinancialYear());
  const [confirmModal, setConfirmModal] = useState<{ 
    isOpen: boolean; 
    title: string; 
    message: string; 
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  useEffect(() => {
    loadMasters();
    loadUsers();
  }, []);

  const loadMasters = async () => {
    const data = await getComplianceMasters();
    if (data) {
      const sortedData = [...data].sort((a, b) => {
        const regA = a.regulator.toLowerCase();
        const regB = b.regulator.toLowerCase();
        if (regA < regB) return -1;
        if (regA > regB) return 1;
        
        // If regulators are the same, sort by form code
        const codeA = a.formCode.toLowerCase();
        const codeB = b.formCode.toLowerCase();
        if (codeA < codeB) return -1;
        if (codeA > codeB) return 1;
        return 0;
      });
      setMasters(sortedData);
    }
  };

  const loadUsers = async () => {
    const q = query(collection(db, 'users'));
    const snapshot = await getDocs(q);
    const data = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
    setUsers(data);
  };

  const handleAddMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMaster.regulator || !newMaster.formCode || !newMaster.formName) return;

    if (editingId) {
      await updateComplianceMaster(editingId, newMaster);
      setEditingId(null);
    } else {
      await createComplianceMaster(newMaster as Omit<ComplianceMaster, 'id'>);
    }
    
    setIsAdding(false);
    setNewMaster({
      complianceType: 'Periodic',
      frequency: 'Monthly',
      riskLevel: 'Medium',
      active: true,
      dueDayOffset: 7,
      remarks: ''
    });
    loadMasters();
  };

  const handleDelete = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Compliance Master',
      message: 'Are you sure you want to PERMANENTLY delete this compliance master? This will NOT delete existing calendar entries.',
      onConfirm: async () => {
        try {
          await deleteComplianceMaster(id);
          showToast('Compliance master deleted successfully!');
          loadMasters();
        } catch (error: any) {
          console.error(error);
          const msg = error.message;
          try {
            const parsed = JSON.parse(msg);
            showToast(`Failed to delete compliance master: ${parsed.error}`, 'error');
          } catch {
            showToast(`Failed to delete compliance master: ${msg}`, 'error');
          }
        }
      }
    });
  };

  const handleClearCalendar = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Clear Calendar',
      message: `Are you sure you want to PERMANENTLY delete ALL calendar entries for ${selectedFY}? This cannot be undone.`,
      onConfirm: async () => {
        setGenerating(true);
        try {
          const { clearComplianceCalendar } = await import('../services/complianceService');
          await clearComplianceCalendar(selectedFY);
          showToast('Calendar cleared successfully');
        } catch (error: any) {
          console.error(error);
          showToast('Failed to clear calendar', 'error');
        } finally {
          setGenerating(false);
        }
      }
    });
  };

  const handleEdit = (master: ComplianceMaster) => {
    setNewMaster(master);
    setEditingId(master.id);
    setIsAdding(true);
  };

  const generateCalendar = async () => {
    setGenerating(true);
    let createdCount = 0;
    let skippedCount = 0;
    
    try {
      const activeMasters = masters.filter(m => m.active);
      const [startYearStr] = selectedFY.split('-');
      const startYear = parseInt(startYearStr);

      for (const master of activeMasters) {
        if (master.complianceType === 'Periodic') {
          const periods = [];
          if (master.frequency === 'Monthly') {
            for (let i = 0; i < 12; i++) {
              const date = new Date(startYear, 3 + i, 1); // Start from April
              periods.push({ name: formatMonth(date), date });
            }
          } else if (master.frequency === 'Quarterly') {
            for (let i = 0; i < 4; i++) {
              const date = new Date(startYear, 3 + (i * 3), 1);
              periods.push({ name: `Q${i + 1}`, date });
            }
          } else if (master.frequency === 'Half-yearly') {
            for (let i = 0; i < 2; i++) {
              const date = new Date(startYear, 3 + (i * 6), 1);
              periods.push({ name: `H${i + 1}`, date });
            }
          } else if (master.frequency === 'Annual') {
            periods.push({ name: 'Annual', date: new Date(startYear, 3, 1) });
          }

          for (const period of periods) {
            const exists = await checkCalendarEntryExists(master.id, selectedFY, period.name);
            if (exists) {
              skippedCount++;
              continue;
            }

            const dueDate = calculateDueDate('Periodic', master.frequency, master.dueDayOffset, period.date);
            const calendarEntry: Omit<ComplianceCalendar, 'id'> = {
              masterId: master.id,
              financialYear: selectedFY,
              period: period.name,
              dueDate: dueDate.toISOString(),
              status: 'Pending',
              delayDays: 0,
              escalationLevel: 0
            };
            await addDoc(collection(db, 'compliance_calendar'), calendarEntry);
            createdCount++;
          }
        }
      }
      await logAction('GENERATE_CALENDAR', undefined, { fy: selectedFY }, { created: createdCount, skipped: skippedCount });
      showToast(`Generation complete! Created: ${createdCount}, Skipped: ${skippedCount}`);
    } catch (error) {
      console.error(error);
      showToast('Failed to generate calendar', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const formatMonth = (date: Date) => {
    return date.toLocaleString('default', { month: 'long' });
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Compliance Master Management</h1>
          <p className="text-slate-500">Define and manage regulatory compliance requirements</p>
        </div>
        <button 
          onClick={() => setIsAdding(!isAdding)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-blue-200"
        >
          <Plus size={20} />
          Add New Compliance
        </button>
      </div>

      {isAdding && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="bg-white p-8 rounded-2xl border border-blue-100 shadow-sm"
        >
          <form onSubmit={handleAddMaster} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Regulator</label>
              <input 
                type="text" 
                list="regulators-list"
                placeholder="e.g., RBI, GST, ROC"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={newMaster.regulator || ''}
                onChange={e => setNewMaster({...newMaster, regulator: e.target.value})}
                required
              />
              <datalist id="regulators-list">
                {Array.from(new Set(masters.map(m => m.regulator))).sort().map(reg => (
                  <option key={reg} value={reg} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Form Code</label>
              <input 
                type="text" 
                placeholder="e.g., GSTR-1, Form 15CA"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={newMaster.formCode || ''}
                onChange={e => setNewMaster({...newMaster, formCode: e.target.value})}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Form Name</label>
              <input 
                type="text" 
                placeholder="e.g., Monthly Return"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={newMaster.formName || ''}
                onChange={e => setNewMaster({...newMaster, formName: e.target.value})}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Type</label>
              <select 
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={newMaster.complianceType}
                onChange={e => setNewMaster({...newMaster, complianceType: e.target.value as ComplianceType})}
              >
                <option value="Periodic">Periodic</option>
                <option value="Event-based">Event-based</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Frequency</label>
              <select 
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={newMaster.frequency}
                onChange={e => setNewMaster({...newMaster, frequency: e.target.value as Frequency})}
                disabled={newMaster.complianceType === 'Event-based'}
              >
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Half-yearly">Half-yearly</option>
                <option value="Annual">Annual</option>
                <option value="N/A">N/A</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Due Day Offset</label>
              <input 
                type="number" 
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={isNaN(newMaster.dueDayOffset as number) ? '' : newMaster.dueDayOffset}
                onChange={e => {
                  const val = parseInt(e.target.value);
                  setNewMaster({...newMaster, dueDayOffset: isNaN(val) ? 0 : val});
                }}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Assigned To</label>
              <select 
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={newMaster.assignedTo || ''}
                onChange={e => setNewMaster({...newMaster, assignedTo: e.target.value})}
              >
                <option value="">Unassigned</option>
                {users.map(u => (
                  <option key={u.uid} value={u.uid}>{u.displayName || u.email}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3 space-y-2">
              <label className="text-sm font-semibold text-slate-700">Remarks</label>
              <textarea 
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none min-h-[100px]"
                placeholder="Add any internal notes or remarks here..."
                value={newMaster.remarks || ''}
                onChange={e => setNewMaster({...newMaster, remarks: e.target.value})}
              />
            </div>
            <div className="md:col-span-3 flex justify-end gap-3 mt-4">
              <button 
                type="button" 
                onClick={() => setIsAdding(false)}
                className="px-6 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="px-8 py-2 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-200 hover:bg-blue-700"
              >
                Save Master
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Calendar Generation Section */}
      <div className="bg-slate-900 text-white p-8 rounded-2xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className="w-14 h-14 bg-blue-600/20 rounded-2xl flex items-center justify-center text-blue-400 border border-blue-500/30">
            <RefreshCw size={28} className={generating ? 'animate-spin' : ''} />
          </div>
          <div>
            <h3 className="text-xl font-bold">Generate Compliance Calendar</h3>
            <p className="text-slate-400 text-sm">Batch generate all periodic compliance entries for a financial year</p>
          </div>
        </div>
        <div className="flex items-center gap-4 w-full md:w-auto">
          <select 
            className="bg-slate-800 border border-slate-700 text-white px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
            value={selectedFY}
            onChange={e => setSelectedFY(e.target.value)}
          >
            <option value="2024-2025">FY 2024-2025</option>
            <option value="2025-2026">FY 2025-2026</option>
            <option value="2026-2027">FY 2026-2027</option>
          </select>
          <button 
            onClick={generateCalendar}
            disabled={generating}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-900/50"
          >
            {generating ? 'Generating...' : 'Generate Now'}
          </button>
          <button 
            onClick={handleClearCalendar}
            disabled={generating}
            className="bg-red-600/10 hover:bg-red-600 text-red-600 hover:text-white px-6 py-3 rounded-xl font-bold transition-all border border-red-600/20"
          >
            Clear FY
          </button>
        </div>
      </div>

      {/* Masters Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Regulator</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Form Code</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Form Name</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Frequency</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Risk</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Remarks</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Assigned To</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {masters.map((master) => (
              <tr key={master.id} className="hover:bg-slate-50/50 transition-colors">
                <td className={`px-6 py-4 font-bold ${getRegulatorColor(master.regulator)}`}>{master.regulator}</td>
                <td className="px-6 py-4 font-medium">{master.formCode}</td>
                <td className="px-6 py-4 text-slate-600">{master.formName}</td>
                <td className="px-6 py-4">
                  <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
                    {master.frequency}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    master.riskLevel === 'Critical' ? 'bg-red-100 text-red-600' :
                    master.riskLevel === 'High' ? 'bg-orange-100 text-orange-600' :
                    'bg-blue-100 text-blue-600'
                  }`}>
                    {master.riskLevel}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <p className="text-xs text-slate-500 max-w-[150px] truncate" title={master.remarks}>
                    {master.remarks || '-'}
                  </p>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-600 uppercase">
                      {users.find(u => u.uid === master.assignedTo)?.displayName?.charAt(0) || '?'}
                    </div>
                    <span className="text-xs text-slate-600 font-medium truncate max-w-[100px]">
                      {users.find(u => u.uid === master.assignedTo)?.displayName || 'Unassigned'}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 text-right space-x-2">
                  <button 
                    onClick={() => handleEdit(master)}
                    className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    <Edit3 size={18} />
                  </button>
                  <button 
                    onClick={() => handleDelete(master.id)}
                    className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmationModal 
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />
    </div>
  );
};

export default AdminPanel;
