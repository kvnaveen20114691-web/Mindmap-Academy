import { useEffect, useState } from 'react';
import {
  Brain,
  LayoutDashboard,
  BookOpen,
  Network,
  Activity,
  Heart,
  TrendingUp,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import api, { getErrorMessage } from './api/client';
import { useToast } from './components/ui/ToastProvider';
import LandingPage from './components/LandingPage';
import AuthPanel from './components/AuthPanel';
import Dashboard from './components/Dashboard';
import SubjectsPage from './components/SubjectsPage';
import SubjectDetailPage from './components/SubjectDetailPage';
import MyMindMapsPage from './components/MyMindMapsPage';
import MindMapWorkspace from './components/MindMapWorkspace';
import ProgressPage from './components/ProgressPage';
import { ActivityPage, SettingsPage } from './components/ActivityAndSettings';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'Explore Subjects', icon: BookOpen },
  { id: 'mindmaps', label: 'My Mind Maps', icon: Network },
  { id: 'activity', label: 'Recent Activity', icon: Activity },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const { notify } = useToast();
  const [theme, setTheme] = useState(() => localStorage.getItem('mindmap_theme') || 'dark');
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authView, setAuthView] = useState(null); // null | 'login' | 'register'
  const [activePage, setActivePage] = useState('dashboard');
  const [activeSubjectId, setActiveSubjectId] = useState(null);
  const [activeMapId, setActiveMapId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Quick Create Mind Map Modal
  const [createModal, setCreateModal] = useState(null); // null | { subjectId, title }
  const [subjectsList, setSubjectsList] = useState([]);
  const [newMapTitle, setNewMapTitle] = useState('');
  const [newMapDesc, setNewMapDesc] = useState('');
  const [newMapSubjectId, setNewMapSubjectId] = useState('');
  const [newMapVisibility, setNewMapVisibility] = useState('private');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('mindmap_theme', theme);
  }, [theme]);

  useEffect(() => {
    const token = localStorage.getItem('mindmap_token');
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.data.user))
      .catch(() => localStorage.removeItem('mindmap_token'))
      .finally(() => setCheckingAuth(false));
  }, []);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const handleLogout = () => {
    localStorage.removeItem('mindmap_token');
    setUser(null);
    setActiveMapId(null);
    setActiveSubjectId(null);
    setAuthView(null);
    notify('Logged out', 'info');
  };

  const navigateTo = (pageId) => {
    setActivePage(pageId);
    setActiveMapId(null);
    setActiveSubjectId(null);
    setSidebarOpen(false);
  };

  const openQuickCreateModal = async (preselectSubjectId = '', preselectSubjectName = '') => {
    try {
      const res = await api.get('/subjects?limit=100');
      const subs = res.data.data.subjects || [];
      setSubjectsList(subs);
      setNewMapSubjectId(preselectSubjectId || subs[0]?._id || '');
      setNewMapTitle(preselectSubjectName ? `${preselectSubjectName} Mind Map` : '');
      setNewMapDesc('');
      setNewMapVisibility('private');
      setCreateModal({ open: true });
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleCreateMapSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/mindmaps', {
        title: newMapTitle,
        description: newMapDesc,
        subjectId: newMapSubjectId,
        visibility: newMapVisibility,
      });
      const created = res.data.data.mindMap;
      // Create an initial Central Topic node so the visual canvas opens ready to map
      await api.post('/nodes', {
        mindMapId: created._id,
        title: created.title,
        difficulty: 'beginner',
        position: { x: 250, y: 140 },
        color: '#4f46e5',
      });
      setCreateModal(null);
      notify('Mind map created!', 'success');
      setActiveSubjectId(null);
      setActiveMapId(created._id);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleToggleFavoriteSubject = async (subjectId) => {
    try {
      const res = await api.post(`/users/favorites/subjects/${subjectId}`);
      setUser((prev) => ({
        ...prev,
        favoriteSubjectIds: res.data.data.favoriteSubjectIds,
      }));
      notify(res.data.message, 'success');
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleToggleFavoriteMap = async (mindMapId) => {
    try {
      const res = await api.post(`/users/favorites/mindmaps/${mindMapId}`);
      setUser((prev) => ({
        ...prev,
        favoriteMindMapIds: res.data.data.favoriteMindMapIds,
      }));
      notify(res.data.message, 'success');
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  if (checkingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div className="card">Loading MindMap Academy...</div>
      </div>
    );
  }

  if (!user) {
    if (authView) {
      return (
        <AuthPanel
          initialMode={authView}
          onBack={() => setAuthView(null)}
          onAuthSuccess={(u) => { setUser(u); setAuthView(null); }}
        />
      );
    }
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenAuth={(mode) => setAuthView(mode)}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div>
          <div className="between">
            <div className="brand">
              <div className="brand-icon"><Brain size={18} /></div>
              <span>MindMap Academy</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = !activeMapId && !activeSubjectId && activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button type="button" className="nav-item" onClick={handleLogout} style={{ color: 'var(--danger)' }}>
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar">
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            <span className="muted" style={{ fontWeight: 500 }}>
              {activeMapId
                ? 'Mind Map Workspace'
                : activeSubjectId
                ? 'Subject Details'
                : NAV_ITEMS.find((n) => n.id === activePage)?.label}
            </span>
          </div>

          <div className="row">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openQuickCreateModal()}>
              <Plus size={15} /> New Map
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <span className="badge">{user.role}</span>
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{user.name}</span>
          </div>
        </header>

        <main className="page-content">
          {activeMapId ? (
            <MindMapWorkspace
              mindMapId={activeMapId}
              onBack={() => setActiveMapId(null)}
            />
          ) : activeSubjectId ? (
            <SubjectDetailPage
              subjectId={activeSubjectId}
              onBack={() => setActiveSubjectId(null)}
              onOpenMap={(id) => { setActiveSubjectId(null); setActiveMapId(id); }}
              onQuickCreateMap={openQuickCreateModal}
            />
          ) : activePage === 'dashboard' ? (
            <Dashboard
              user={user}
              onNavigate={navigateTo}
              onOpenSubject={(id) => setActiveSubjectId(id)}
              onOpenMap={(id) => setActiveMapId(id)}
              onQuickCreateMap={openQuickCreateModal}
            />
          ) : activePage === 'subjects' ? (
            <SubjectsPage
              user={user}
              favoriteSubjectIds={user.favoriteSubjectIds || []}
              onToggleFavoriteSubject={handleToggleFavoriteSubject}
              onOpenSubject={(id) => setActiveSubjectId(id)}
              onQuickCreateMap={openQuickCreateModal}
            />
          ) : activePage === 'mindmaps' ? (
            <MyMindMapsPage
              favoriteMindMapIds={user.favoriteMindMapIds || []}
              onToggleFavoriteMap={handleToggleFavoriteMap}
              onOpenMap={(id) => setActiveMapId(id)}
              onQuickCreateMap={openQuickCreateModal}
            />
          ) : activePage === 'favorites' ? (
            <div style={{ display: 'grid', gap: '2rem' }}>
              <SubjectsPage
                user={user}
                favoritesOnly
                favoriteSubjectIds={user.favoriteSubjectIds || []}
                onToggleFavoriteSubject={handleToggleFavoriteSubject}
                onOpenSubject={(id) => setActiveSubjectId(id)}
                onQuickCreateMap={openQuickCreateModal}
              />
              <MyMindMapsPage
                favoritesOnly
                favoriteMindMapIds={user.favoriteMindMapIds || []}
                onToggleFavoriteMap={handleToggleFavoriteMap}
                onOpenMap={(id) => setActiveMapId(id)}
                onQuickCreateMap={openQuickCreateModal}
              />
            </div>
          ) : activePage === 'activity' ? (
            <ActivityPage />
          ) : activePage === 'progress' ? (
            <ProgressPage />
          ) : (
            <SettingsPage
              user={user}
              theme={theme}
              onToggleTheme={toggleTheme}
              onUserUpdated={setUser}
            />
          )}
        </main>
      </div>

      {/* Quick Create Mind Map Modal */}
      {createModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 style={{ marginTop: 0 }}>Create New Mind Map</h3>
            <form onSubmit={handleCreateMapSubmit} style={{ display: 'grid', gap: '0.8rem' }}>
              <div>
                <label className="field-label">Mind Map Title</label>
                <input
                  className="input"
                  required
                  value={newMapTitle}
                  onChange={(e) => setNewMapTitle(e.target.value)}
                  placeholder="e.g., Trees & Graph Algorithms"
                />
              </div>
              <div>
                <label className="field-label">Subject</label>
                <select
                  className="select"
                  required
                  value={newMapSubjectId}
                  onChange={(e) => setNewMapSubjectId(e.target.value)}
                >
                  {subjectsList.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Description</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={newMapDesc}
                  onChange={(e) => setNewMapDesc(e.target.value)}
                  placeholder="Short summary..."
                />
              </div>
              <div>
                <label className="field-label">Visibility</label>
                <select
                  className="select"
                  value={newMapVisibility}
                  onChange={(e) => setNewMapVisibility(e.target.value)}
                >
                  <option value="private">Private</option>
                  <option value="shared">Shared</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setCreateModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">Create &amp; Open</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
