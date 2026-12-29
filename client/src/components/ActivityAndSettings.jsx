import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Sun, Moon, Save, Lock } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from './ui/ToastProvider';

export function ActivityPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/activity')
      .then((res) => setLogs(res.data.data.recentActivities || []))
      .catch((err) => notify(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1rem' }}>
      <div>
        <h2 style={{ margin: '0 0 0.25rem' }}>Recent Activity</h2>
        <p className="muted" style={{ margin: 0 }}>Audit log of your recent mind map, resource, and learning actions.</p>
      </div>

      <div className="card">
        {loading ? (
          <div className="skeleton" style={{ height: 220 }} />
        ) : logs.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No activity recorded yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {logs.map((log) => (
              <div key={log._id} className="card between" style={{ padding: '0.75rem 0.9rem' }}>
                <div className="row">
                  <Activity size={16} color="var(--primary)" />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{log.details || log.action}</div>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      {log.mindMapId?.title ? `${log.mindMapId.title} • ` : ''}
                      {new Date(log.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
                <span className="badge">{log.action}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function SettingsPage({ user, theme, onToggleTheme, onUserUpdated }) {
  const { notify } = useToast();
  const [name, setName] = useState(user.name || '');
  const [bio, setBio] = useState(user.profile?.bio || '');
  const [institution, setInstitution] = useState(user.profile?.institution || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/users/profile', {
        name,
        profile: { bio, institution },
      });
      onUserUpdated(res.data.data.user);
      notify('Profile updated successfully', 'success');
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api.patch('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated! Use your new password on next login.', 'success');
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="between">
        <div>
          <h2 style={{ margin: '0 0 0.25rem' }}>Settings</h2>
          <p className="muted" style={{ margin: 0 }}>Manage your profile, appearance, and account security.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onToggleTheme}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
        </button>
      </div>

      <div className="grid-2">
        <form onSubmit={handleSaveProfile} className="card" style={{ display: 'grid', gap: '0.8rem' }}>
          <h3 style={{ margin: 0 }}>Profile Details</h3>
          <div>
            <label className="field-label">Full Name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="field-label">Institution / College</label>
            <input className="input" value={institution} onChange={(e) => setInstitution(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Bio</label>
            <textarea className="textarea" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">
            <Save size={15} /> Save Profile
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="card" style={{ display: 'grid', gap: '0.8rem', alignContent: 'start' }}>
          <h3 style={{ margin: 0 }}>Change Password</h3>
          <div>
            <label className="field-label">Current Password</label>
            <input
              type="password"
              className="input"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">New Password</label>
            <input
              type="password"
              className="input"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, upper, lower & number"
            />
          </div>
          <button type="submit" className="btn btn-secondary">
            <Lock size={15} /> Update Password
          </button>
        </form>
      </div>
    </motion.div>
  );
}
