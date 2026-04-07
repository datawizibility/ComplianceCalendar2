import React, { useState } from 'react';
import { User, Mail, Shield, Save, CheckCircle2 } from 'lucide-react';
import { useUser } from '../components/UserProvider';
import { useToast } from '../components/ToastProvider';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { motion } from 'motion/react';

const ProfileSettings = () => {
  const { profile, user } = useUser();
  const { showToast } = useToast();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [saving, setSaving] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !displayName.trim()) return;

    setSaving(true);
    try {
      // Update Firebase Auth
      await updateProfile(user, { displayName });

      // Update Firestore
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { displayName });

      showToast('Profile updated successfully!');
    } catch (error) {
      console.error(error);
      showToast('Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Profile Settings</h1>
        <p className="text-slate-500 text-sm">Manage your personal information and preferences</p>
      </header>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
      >
        <div className="p-8 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 rounded-2xl bg-blue-600 flex items-center justify-center text-white text-3xl font-bold shadow-lg shadow-blue-200">
              {displayName.charAt(0) || 'U'}
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{displayName || 'User'}</h2>
              <p className="text-slate-500 text-sm">{profile?.email}</p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider">
                <Shield size={12} />
                {profile?.role}
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleUpdateProfile} className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <User size={14} />
              Display Name
            </label>
            <input 
              type="text" 
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50 transition-all outline-none font-medium"
              placeholder="Enter your name"
              required
            />
          </div>

          <div className="space-y-2 opacity-60">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Mail size={14} />
              Email Address (Read-only)
            </label>
            <div className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl font-medium text-slate-600">
              {profile?.email}
            </div>
          </div>

          <div className="pt-4">
            <button 
              type="submit"
              disabled={saving}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-4 px-6 rounded-2xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 shadow-xl shadow-slate-200"
            >
              {saving ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save size={20} />
              )}
              Save Changes
            </button>
          </div>
        </form>
      </motion.div>

      <div className="bg-blue-50 border border-blue-100 p-6 rounded-2xl flex gap-4">
        <div className="p-2 bg-blue-100 text-blue-600 rounded-xl h-fit">
          <CheckCircle2 size={20} />
        </div>
        <div>
          <h4 className="text-sm font-bold text-blue-900">Account Verified</h4>
          <p className="text-xs text-blue-700 mt-1 leading-relaxed">
            Your account is verified and secured with role-based access control. Any changes to your role must be requested from the system administrator.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;
