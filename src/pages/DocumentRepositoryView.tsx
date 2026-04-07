import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Search, 
  Download, 
  Trash2, 
  History, 
  FileUp, 
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  User
} from 'lucide-react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { DocumentRecord } from '../types';
import { format, parseISO } from 'date-fns';

const DocumentRepositoryView = () => {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    const q = query(collection(db, 'document_repository'), orderBy('uploadedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDocuments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DocumentRecord)));
    });
    return () => unsubscribe();
  }, []);

  const filteredDocs = documents.filter(doc => {
    const matchesSearch = doc.fileName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'All' || doc.documentType === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Document Repository</h1>
          <p className="text-slate-500">Centralized storage for all compliance filings and acknowledgements</p>
        </div>
        <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-blue-200 font-bold">
          <FileUp size={20} />
          Upload New Document
        </button>
      </div>

      {/* Search & Filter */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-6">
        <div className="flex-1 min-w-[300px] relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input 
            type="text" 
            placeholder="Search by file name..." 
            className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="flex items-center gap-3">
          <Filter size={20} className="text-slate-400" />
          <select 
            className="bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500"
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
          >
            <option value="All">All Document Types</option>
            <option value="Acknowledgement">Acknowledgement</option>
            <option value="Challan">Challan</option>
            <option value="Return">Return</option>
            <option value="SRN">SRN</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      {/* Document Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDocs.map((doc) => (
          <div key={doc.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                <FileText size={24} />
              </div>
              <div className="flex items-center gap-2">
                <button className="p-2 text-slate-400 hover:text-blue-600 bg-slate-50 rounded-lg transition-colors">
                  <Download size={18} />
                </button>
                <button className="p-2 text-slate-400 hover:text-red-600 bg-slate-50 rounded-lg transition-colors">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            
            <h3 className="font-bold text-slate-900 mb-1 truncate" title={doc.fileName}>{doc.fileName}</h3>
            <div className="flex items-center gap-2 mb-4">
              <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold uppercase tracking-wider">
                {doc.documentType}
              </span>
              <span className="text-[10px] text-slate-400 font-bold uppercase">v{doc.version}.0</span>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <User size={14} />
                <span>Uploaded by <span className="font-semibold text-slate-700">{doc.uploadedBy.slice(0, 8)}...</span></span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Clock size={14} />
                <span>{format(parseISO(doc.uploadedAt), 'dd MMM yyyy, HH:mm')}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredDocs.length === 0 && (
        <div className="text-center py-20">
          <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
            <Search size={40} />
          </div>
          <h3 className="text-xl font-bold text-slate-800">No documents found</h3>
          <p className="text-slate-500">Try adjusting your search or filters</p>
        </div>
      )}
    </div>
  );
};

export default DocumentRepositoryView;
