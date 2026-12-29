import { useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, ArrowLeft, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from './ui/ToastProvider';

export default function AuthPanel({ initialMode = 'login', onBack, onAuthSuccess }) {
  const { notify } = useToast();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login' ? { email, password } : { name, email, password, role: 'student' };

      const res = await api.post(endpoint, payload);
      const { user, token } = res.data.data;
      localStorage.setItem('mindmap_token', token);
      notify(mode === 'login' ? `Welcome back, ${user.name}!` : 'Account created successfully!', 'success');
      onAuthSuccess(user);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
        style={{ maxWidth: 440, width: '100%', padding: '1.75rem' }}
      >
        <div className="between" style={{ marginBottom: '1.25rem' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <div className="brand">
            <div className="brand-icon" style={{ width: 28, height: 28 }}>
              <Brain size={15} />
            </div>
            <span style={{ fontSize: '0.96rem' }}>MindMap Academy</span>
          </div>
        </div>

        <div className="row" style={{ marginBottom: '1.25rem' }}>
          <button
            type="button"
            style={{ flex: 1 }}
            className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Login
          </button>
          <button
            type="button"
            style={{ flex: 1 }}
            className={`btn ${mode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setMode('register'); setError(''); }}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div
            className="card"
            style={{
              background: 'rgba(239,68,68,0.12)',
              borderColor: 'rgba(239,68,68,0.35)',
              color: 'var(--danger)',
              padding: '0.7rem 0.9rem',
              marginBottom: '1rem',
              fontSize: '0.88rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.85rem' }}>
          {mode === 'register' && (
            <div>
              <label className="field-label">Full Name</label>
              <div style={{ position: 'relative' }}>
                <User size={16} className="muted" style={{ position: 'absolute', left: 12, top: 12 }} />
                <input
                  className="input"
                  style={{ paddingLeft: '2.2rem' }}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Alice Quantum"
                />
              </div>
            </div>
          )}

          <div>
            <label className="field-label">Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} className="muted" style={{ position: 'absolute', left: 12, top: 12 }} />
              <input
                className="input"
                style={{ paddingLeft: '2.2rem' }}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@mindmap.edu"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} className="muted" style={{ position: 'absolute', left: 12, top: 12 }} />
              <input
                className="input"
                style={{ paddingLeft: '2.2rem', paddingRight: '2.4rem' }}
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower & number"
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ position: 'absolute', right: 4, top: 4, padding: '4px 6px' }}
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '0.25rem' }}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Get Started'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
