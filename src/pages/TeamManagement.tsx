import React, { useState, useEffect } from 'react';
import { 
  Users, UserPlus, Shield, Mail, Trash2, 
  MoreVertical, Search, Filter, CheckCircle2, 
  XCircle, AlertCircle, Edit2, Save, X
} from 'lucide-react';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, UserRole } from '../types';
import { useToast } from '../components/ToastProvider';
import { motion, AnimatePresence } from 'motion/react';
import ConfirmationModal from '../components/ConfirmationModal';

const TeamManagement = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'All'>('All');
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('Compliance Officer');
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setUsers(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleUpdateRole = async (uid: string) => {
    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, { role: editRole });
      showToast('User role updated successfully!');
      setEditingUser(null);
    } catch (error) {
      console.error(error);
      showToast('Failed to update role', 'error');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserId) return;
    try {
      await deleteDoc(doc(db, 'users', deleteUserId));
      showToast('User removed from team');
      setDeleteUserId(null);
    } catch (error) {
      console.error(error);
      showToast('Failed to remove user', 'error');
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'All' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Team Management</h1>
          <p className="text-slate-500 text-sm">Manage user roles and compliance-wise access permissions</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Search team..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm w-64 focus:border-blue-500 outline-none transition-all"
            />
          </div>
          <select 
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:border-blue-500 outline-none transition-all font-medium"
          >
            <option value="All">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Compliance Officer">Compliance Officer</option>
            <option value="CFO">CFO</option>
            <option value="Board">Board</option>
          </select>
        </div>
      </header>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Joined</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-slate-500 text-sm">Loading team members...</p>
                  </td>
                </tr>
              ) : filteredUsers.length > 0 ? filteredUsers.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                        {u.displayName?.charAt(0) || u.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{u.displayName || 'Unnamed User'}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {editingUser === u.uid ? (
                      <div className="flex items-center gap-2">
                        <select 
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value as UserRole)}
                          className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium outline-none"
                        >
                          <option value="Admin">Admin</option>
                          <option value="Compliance Officer">Compliance Officer</option>
                          <option value="CFO">CFO</option>
                          <option value="Board">Board</option>
                        </select>
                        <button onClick={() => handleUpdateRole(u.uid)} className="p-1 text-green-600 hover:bg-green-50 rounded">
                          <Save size={14} />
                        </button>
                        <button onClick={() => setEditingUser(null)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          u.role === 'Compliance Officer' ? 'bg-blue-50 text-blue-600' :
                          u.role === 'CFO' ? 'bg-purple-50 text-purple-600' : 'bg-orange-50 text-orange-600'
                        }`}>
                          {u.role}
                        </span>
                        <button 
                          onClick={() => {
                            setEditingUser(u.uid);
                            setEditRole(u.role);
                          }}
                          className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                        >
                          <Edit2 size={12} />
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-green-600 text-[10px] font-bold uppercase tracking-wider">
                      <CheckCircle2 size={12} />
                      Active
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-xs text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => setDeleteUserId(u.uid)}
                      className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm italic">
                    No team members found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-100 p-6 rounded-3xl flex gap-4">
        <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl h-fit">
          <Shield size={24} />
        </div>
        <div>
          <h4 className="text-lg font-bold text-blue-900">Compliance-wise Access Control</h4>
          <p className="text-sm text-blue-700 mt-1 leading-relaxed">
            As an administrator, you can assign specific team members to compliance masters in the <strong>Admin Panel</strong>. 
            Once assigned, those team members will be responsible for the associated calendar entries. 
            Future updates will include filtered views for non-admin users to see only their assigned tasks.
          </p>
        </div>
      </div>

      <ConfirmationModal 
        isOpen={!!deleteUserId}
        onCancel={() => setDeleteUserId(null)}
        onConfirm={handleDeleteUser}
        title="Remove Team Member"
        message="Are you sure you want to remove this user from the team? This will not delete their account but will remove their access to this application."
      />
    </div>
  );
};

export default TeamManagement;
