import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  Clock,
  Search,
  FileUp,
  ExternalLink,
  X,
  Download,
  Trash2
} from 'lucide-react';
import { 
  getComplianceCalendar, 
  bulkFileCompliances, 
  getComplianceMasters, 
  uploadDocument, 
  getDocumentsForCompliance,
  deleteComplianceCalendarEntry,
  fileCompliance,
  updateComplianceDueDate
} from '../services/complianceService';
import { ComplianceCalendar, ComplianceMaster, ComplianceStatus, DocumentRecord, UserRole } from '../types';
import { getFinancialYear, getFYQuarters, getQuarterFromDate } from '../lib/fyUtils';
import { format, parseISO, isSameMonth, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { useUser } from '../components/UserProvider';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { useToast } from '../components/ToastProvider';
import { getRegulatorColor } from '../lib/regulatorColors';

const ComplianceCalendarView = () => {
  const { isAdmin, user } = useUser();
  const { showToast } = useToast();
  const [data, setData] = useState<ComplianceCalendar[]>([]);
  const [masters, setMasters] = useState<Record<string, ComplianceMaster>>({});
  const [selectedFY, setSelectedFY] = useState(getFinancialYear());
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'List' | 'Calendar'>('List');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [selectedCompliance, setSelectedCompliance] = useState<ComplianceCalendar | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string } | null>(null);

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
    }
  };

  const filteredData = data
    .filter(item => {
      const master = masters[item.masterId];
      if (!master) return false;
      // If not admin, only show assigned tasks
      if (!isAdmin && master.assignedTo && master.assignedTo !== user?.uid) return false;
      return true;
    })
    .sort((a, b) => {
      const masterA = masters[a.masterId];
      const masterB = masters[b.masterId];
      if (!masterA || !masterB) return 0;
      
      const regA = masterA.regulator.toLowerCase();
      const regB = masterB.regulator.toLowerCase();
      if (regA < regB) return -1;
      if (regA > regB) return 1;
      
      // Secondary sort by due date
      return parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime();
    });

  const handleBulkFile = async () => {
    if (selectedItems.length === 0) return;
    const date = new Date().toISOString();
    await bulkFileCompliances(selectedItems, date);
    setSelectedItems([]);
    showToast('Compliances marked as filed!');
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteComplianceCalendarEntry(id);
      showToast('Entry deleted successfully!');
    } catch (error: any) {
      console.error(error);
      const msg = error.message;
      try {
        const parsed = JSON.parse(msg);
        showToast(`Failed to delete entry: ${parsed.error}`, 'error');
      } catch {
        showToast(`Failed to delete entry: ${msg}`, 'error');
      }
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedItems(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Compliance Calendar</h1>
            <p className="text-slate-500">Track and manage regulatory deadlines for {selectedFY}</p>
          </div>
          {isAdmin && (
            <div className="px-3 py-1 bg-blue-100 text-blue-600 rounded-lg text-[10px] font-bold uppercase tracking-wider border border-blue-200">
              Admin Mode
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
            <button 
              onClick={() => setViewMode('List')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'List' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              List View
            </button>
            <button 
              onClick={() => setViewMode('Calendar')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'Calendar' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Calendar View
            </button>
          </div>
          
          {selectedItems.length > 0 && (
            <button 
              onClick={handleBulkFile}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-green-200"
            >
              <CheckCircle2 size={18} />
              Bulk File ({selectedItems.length})
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar removed as requested */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <CalendarIcon size={18} className="text-slate-400" />
          <select 
            className="bg-transparent border-none text-sm font-bold text-slate-700 outline-none cursor-pointer"
            value={selectedFY}
            onChange={e => setSelectedFY(e.target.value)}
          >
            <option value="2024-2025">FY 2024-2025</option>
            <option value="2025-2026">FY 2025-2026</option>
            <option value="2026-2027">FY 2026-2027</option>
          </select>
        </div>
      </div>

      {viewMode === 'List' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 w-10">
                  <input 
                    type="checkbox" 
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    onChange={(e) => {
                      if (e.target.checked) setSelectedItems(filteredData.map(i => i.id));
                      else setSelectedItems([]);
                    }}
                  />
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Compliance Details</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Regulator</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Due Date</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Risk</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredData.map((item) => {
                const master = masters[item.masterId];
                return (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <input 
                        type="checkbox" 
                        checked={selectedItems.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{master?.formCode}</div>
                      <div className="text-xs text-slate-500 truncate max-w-[200px]">{master?.formName}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-sm font-semibold ${getRegulatorColor(master?.regulator)}`}>{master?.regulator}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium">{format(parseISO(item.dueDate), 'dd MMM yyyy')}</div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold">{item.period}</div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={item.status} delay={item.delayDays} filedDate={item.filedDate} />
                    </td>
                    <td className="px-6 py-4">
                      <RiskBadge risk={master?.riskLevel || 'Low'} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => setSelectedCompliance(item)}
                          className="p-2 text-slate-400 hover:text-blue-600 bg-slate-100 rounded-lg"
                          title="Upload Proof"
                        >
                          <FileUp size={16} />
                        </button>
                        <button 
                          onClick={() => setSelectedCompliance(item)}
                          className="p-2 text-slate-400 hover:text-blue-600 bg-slate-100 rounded-lg"
                          title="View Details"
                        >
                          <ExternalLink size={16} />
                        </button>
                        {isAdmin && (
                          <button 
                            onClick={() => setConfirmDelete({ id: item.id })}
                            className="p-2 text-slate-400 hover:text-red-600 bg-slate-100 rounded-lg"
                            title="Delete Entry"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <CalendarGrid 
          data={filteredData} 
          masters={masters} 
          currentMonth={currentMonth} 
          setCurrentMonth={setCurrentMonth} 
          onSelect={setSelectedCompliance}
        />
      )}

      <AnimatePresence>
        {selectedCompliance && (
          <ComplianceDetailModal 
            item={selectedCompliance} 
            master={masters[selectedCompliance.masterId]} 
            onClose={() => setSelectedCompliance(null)} 
          />
        )}
      </AnimatePresence>

      <ConfirmationModal 
        isOpen={!!confirmDelete}
        title="Delete Calendar Entry"
        message="Are you sure you want to delete this compliance calendar entry? This action cannot be undone."
        onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)}
        onCancel={() => setConfirmDelete(null)}
        confirmText="Delete"
        isDestructive={true}
      />
    </div>
  );
};

const ComplianceDetailModal = ({ item, master, onClose }: { item: ComplianceCalendar, master: ComplianceMaster, onClose: () => void }) => {
  const { isAdmin } = useUser();
  const { showToast } = useToast();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  
  // Filing form state
  const [filingDate, setFilingDate] = useState(item.filedDate ? format(parseISO(item.filedDate), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
  const [remarks, setRemarks] = useState(item.remarks || '');
  const [notifiedRoles, setNotifiedRoles] = useState<UserRole[]>(item.notifiedRoles || []);
  const [isFiling, setIsFiling] = useState(false);
  const [isEditingDueDate, setIsEditingDueDate] = useState(false);
  const [newDueDate, setNewDueDate] = useState(format(parseISO(item.dueDate), 'yyyy-MM-dd'));
  const [isUpdatingDueDate, setIsUpdatingDueDate] = useState(false);

  useEffect(() => {
    const unsubscribe = getDocumentsForCompliance(item.id, setDocs);
    return () => unsubscribe();
  }, [item.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      // In a real app, we would upload to S3/Firebase Storage here
      // For this demo, we'll simulate a successful upload with a placeholder URL
      const fileUrl = `https://example.com/docs/${file.name}`;
      await uploadDocument(item.id, {
        calendarId: item.id,
        documentType: 'Acknowledgement',
        fileName: file.name,
        fileUrl: fileUrl
      });
      showToast('Document uploaded successfully!');
    } catch (error) {
      console.error(error);
      showToast('Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteComplianceCalendarEntry(item.id);
      showToast('Entry deleted successfully!');
      onClose();
    } catch (error: any) {
      console.error(error);
      const msg = error.message;
      try {
        const parsed = JSON.parse(msg);
        showToast(`Failed to delete entry: ${parsed.error}`, 'error');
      } catch {
        showToast(`Failed to delete entry: ${msg}`, 'error');
      }
    }
  };

  const handleFileReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsFiling(true);
    try {
      await fileCompliance(item.id, new Date(filingDate).toISOString(), remarks, notifiedRoles);
      showToast('Compliance filed successfully!');
    } catch (error) {
      console.error(error);
      showToast('Failed to file compliance', 'error');
    } finally {
      setIsFiling(false);
    }
  };

  const handleUpdateDueDate = async () => {
    setIsUpdatingDueDate(true);
    try {
      await updateComplianceDueDate(item.id, new Date(newDueDate).toISOString());
      showToast('Due date updated successfully!');
      setIsEditingDueDate(false);
    } catch (error) {
      console.error(error);
      showToast('Failed to update due date', 'error');
    } finally {
      setIsUpdatingDueDate(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
      >
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{master?.formCode}</h2>
            <p className="text-sm text-slate-500">{master?.formName}</p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button 
                onClick={() => setShowConfirmDelete(true)}
                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                title="Delete Entry"
              >
                <Trash2 size={20} />
              </button>
            )}
            <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-8">
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Due Date</p>
              {isEditingDueDate ? (
                <div className="flex items-center gap-2">
                  <input 
                    type="date" 
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button 
                    onClick={handleUpdateDueDate}
                    disabled={isUpdatingDueDate}
                    className="p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isUpdatingDueDate ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle2 size={16} />}
                  </button>
                  <button 
                    onClick={() => {
                      setIsEditingDueDate(false);
                      setNewDueDate(format(parseISO(item.dueDate), 'yyyy-MM-dd'));
                    }}
                    className="p-1.5 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="text-lg font-semibold text-slate-900">{format(parseISO(item.dueDate), 'dd MMMM yyyy')}</p>
                  {isAdmin && (
                    <button 
                      onClick={() => setIsEditingDueDate(true)}
                      className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                      title="Edit Due Date"
                    >
                      <Clock size={16} />
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Regulator</p>
              <p className="text-lg font-semibold text-blue-600">{master?.regulator}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Status</p>
              <StatusBadge status={item.status} delay={item.delayDays} filedDate={item.filedDate} />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Risk Level</p>
              <RiskBadge risk={master?.riskLevel || 'Low'} />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Documents & Proofs</h3>
              <label className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-200">
                <FileUp size={18} />
                {uploading ? 'Uploading...' : 'Upload Proof'}
                <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
              </label>
            </div>

            <div className="space-y-3">
              {docs.length > 0 ? docs.map(doc => (
                <div key={doc.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 group">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                      <FileText size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{doc.fileName}</p>
                      <p className="text-[10px] text-slate-400 uppercase font-bold">
                        {format(parseISO(doc.uploadedAt), 'dd MMM yyyy, HH:mm')}
                      </p>
                    </div>
                  </div>
                  <a 
                    href={doc.fileUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    <Download size={18} />
                  </a>
                </div>
              )) : (
                <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <p className="text-sm text-slate-400 font-medium">No documents uploaded yet</p>
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleFileReturn} className="space-y-6 pt-6 border-t border-slate-100">
            <h3 className="text-lg font-bold text-slate-800">File Return Details</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Date of Filing</label>
                <input 
                  type="date" 
                  value={filingDate}
                  onChange={(e) => setFilingDate(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-blue-500 outline-none transition-all"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Notify Stakeholders</label>
                <div className="flex gap-4 pt-2">
                  {(['CFO', 'Board'] as UserRole[]).map(role => (
                    <label key={role} className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        checked={notifiedRoles.includes(role)}
                        onChange={(e) => {
                          if (e.target.checked) setNotifiedRoles([...notifiedRoles, role]);
                          else setNotifiedRoles(notifiedRoles.filter(r => r !== role));
                        }}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm font-medium text-slate-700 group-hover:text-blue-600 transition-colors">{role}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Remarks / Comments</label>
              <textarea 
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add any filing notes or compliance remarks..."
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-blue-500 outline-none transition-all h-24 resize-none"
              />
            </div>

            <button 
              type="submit"
              disabled={isFiling}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-xl shadow-slate-200"
            >
              {isFiling ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <CheckCircle2 size={20} />
              )}
              {item.status === 'Filed' ? 'Update Filing Details' : 'Mark as Filed & Notify'}
            </button>
          </form>
        </div>

        <ConfirmationModal 
          isOpen={showConfirmDelete}
          title="Delete Calendar Entry"
          message="Are you sure you want to PERMANENTLY delete this calendar entry? This action cannot be undone."
          onConfirm={handleDelete}
          onCancel={() => setShowConfirmDelete(false)}
          confirmText="Delete"
          isDestructive={true}
        />
      </motion.div>
    </div>
  );
};

// ... existing helper components ...

const StatusBadge = ({ status, delay, filedDate }: { status: ComplianceStatus, delay: number, filedDate?: string }) => {
  const styles = {
    Filed: 'bg-green-100 text-green-700 border-green-200',
    Pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    Overdue: 'bg-red-100 text-red-700 border-red-200'
  };

  return (
    <div className="flex flex-col gap-1">
      <div className={`px-3 py-1 rounded-full border text-[10px] font-bold inline-flex items-center gap-1.5 w-fit ${styles[status]}`}>
        {status === 'Filed' && <CheckCircle2 size={12} />}
        {status === 'Pending' && <Clock size={12} />}
        {status === 'Overdue' && <AlertTriangle size={12} />}
        {status} {delay > 0 && `(${delay}d)`}
      </div>
      {filedDate && (
        <span className="text-[9px] text-slate-400 font-bold px-1">
          {format(parseISO(filedDate), 'dd MMM, HH:mm')}
        </span>
      )}
    </div>
  );
};

const RiskBadge = ({ risk }: { risk: string }) => {
  const styles: Record<string, string> = {
    Critical: 'text-red-600',
    High: 'text-orange-600',
    Medium: 'text-blue-600',
    Low: 'text-slate-600'
  };
  return <span className={`text-xs font-bold uppercase tracking-wider ${styles[risk]}`}>{risk}</span>;
};

const CalendarGrid = ({ data, masters, currentMonth, setCurrentMonth, onSelect }: any) => {
  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth)
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-slate-200 flex items-center justify-between">
        <h3 className="text-xl font-bold text-slate-800">{format(currentMonth, 'MMMM yyyy')}</h3>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => {
              const prev = new Date(currentMonth);
              prev.setMonth(prev.getMonth() - 1);
              setCurrentMonth(prev);
            }} 
            className="p-2 hover:bg-slate-100 rounded-lg"
          >
            <ChevronLeft size={20} />
          </button>
          <button onClick={() => setCurrentMonth(new Date())} className="px-4 py-2 text-sm font-bold text-blue-600 hover:bg-blue-50 rounded-lg">Today</button>
          <button 
            onClick={() => {
              const next = new Date(currentMonth);
              next.setMonth(next.getMonth() + 1);
              setCurrentMonth(next);
            }} 
            className="p-2 hover:bg-slate-100 rounded-lg"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-b border-slate-200">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
          <div key={d} className="px-4 py-3 text-xs font-bold text-slate-400 text-center uppercase tracking-widest">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, idx) => {
          const dayCompliances = data.filter((item: any) => isSameDay(parseISO(item.dueDate), day));
          return (
            <div key={idx} className={`min-h-[140px] p-2 border-r border-b border-slate-100 ${!isSameMonth(day, currentMonth) ? 'bg-slate-50/50' : ''}`}>
              <div className={`text-sm font-bold mb-2 w-7 h-7 flex items-center justify-center rounded-full ${isSameDay(day, new Date()) ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>
                {format(day, 'd')}
              </div>
              <div className="space-y-1">
                {dayCompliances.map((item: any) => (
                  <div 
                    key={item.id} 
                    onClick={() => onSelect(item)}
                    className={`p-1.5 rounded-lg text-[10px] font-bold truncate cursor-pointer transition-transform hover:scale-105 ${
                      item.status === 'Filed' ? 'bg-green-100' :
                      item.status === 'Overdue' ? 'bg-red-100' :
                      'bg-yellow-100'
                    } ${getRegulatorColor(masters[item.masterId]?.regulator)}`}
                    title={`${masters[item.masterId]?.formCode}: ${item.status}`}
                  >
                    {masters[item.masterId]?.formCode}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ComplianceCalendarView;

