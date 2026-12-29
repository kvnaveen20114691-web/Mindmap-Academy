import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Heart, Plus, ArrowRight, Network } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { SubjectIcon } from '../utils/iconMap';
import { useToast } from './ui/ToastProvider';

const CATEGORIES = [
  'All',
  'Computer Science',
  'Mathematics',
  'Programming Languages',
  'Other Subjects',
];

export default function SubjectsPage({
  user,
  favoriteSubjectIds = [],
  onToggleFavoriteSubject,
  onOpenSubject,
  onQuickCreateMap,
  favoritesOnly = false,
}) {
  const { notify } = useToast();
  const [subjects, setSubjects] = useState([]);
  const [subjectProgressMap, setSubjectProgressMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sortBy, setSortBy] = useState('name');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Computer Science');
  const [newDesc, setNewDesc] = useState('');

  const favSet = useMemo(() => new Set(favoriteSubjectIds.map(String)), [favoriteSubjectIds]);

  const loadSubjects = async () => {
    setLoading(true);
    try {
      const [subRes, repRes] = await Promise.all([
        api.get('/subjects?limit=100'),
        api.get('/analytics/subjects'),
      ]);
      setSubjects(subRes.data.data.subjects || []);
      const progObj = {};
      (repRes.data.data.reports || []).forEach((r) => {
        progObj[String(r.subjectId)] = r.averageProgress || 0;
      });
      setSubjectProgressMap(progObj);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = subjects.filter((s) => {
      if (favoritesOnly && !favSet.has(s._id)) return false;
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'topics') return (b.topicCount || 0) - (a.topicCount || 0);
      if (sortBy === 'maps') return (b.mindMapCount || 0) - (a.mindMapCount || 0);
      if (sortBy === 'favorites') return Number(favSet.has(b._id)) - Number(favSet.has(a._id));
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [subjects, search, category, sortBy, favoritesOnly, favSet]);

  const handleCreateCustomSubject = async (e) => {
    e.preventDefault();
    try {
      await api.post('/subjects', {
        name: newName,
        category: newCategory,
        description: newDesc,
      });
      notify('Subject created successfully', 'success');
      setShowCreateModal(false);
      setNewName('');
      setNewDesc('');
      await loadSubjects();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1.15rem' }}>
      <div className="between">
        <div>
          <h2 style={{ margin: '0 0 0.25rem' }}>
            {favoritesOnly ? 'Favorite Subjects' : 'Explore Subjects'}
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            {filteredSubjects.length} subject(s) ready for interactive knowledge mapping
          </p>
        </div>

        {(user.role === 'teacher' || user.role === 'admin') && !favoritesOnly && (
          <button type="button" className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} /> Add Custom Subject
          </button>
        )}
      </div>

      {/* Search, Category Filter & Sort */}
      <div className="card" style={{ display: 'grid', gap: '0.85rem' }}>
        <div className="between">
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search size={16} className="muted" style={{ position: 'absolute', left: 12, top: 12 }} />
            <input
              className="input"
              style={{ paddingLeft: '2.2rem' }}
              placeholder="Search subjects (e.g., Data Structures, Linear Algebra, Python)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            style={{ width: 190 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="name">Sort: Name (A–Z)</option>
            <option value="topics">Sort: Most Topics</option>
            <option value="maps">Sort: Most Mind Maps</option>
            <option value="favorites">Sort: Favorites First</option>
          </select>
        </div>

        <div className="row">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm ${category === cat ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton" style={{ height: 210 }} />
          ))}
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
          <h3 style={{ marginTop: 0 }}>No matching subjects found</h3>
          <p className="muted">Try clearing your search or switching categories.</p>
        </div>
      ) : (
        <div className="grid-3">
          {filteredSubjects.map((sub) => {
            const isFav = favSet.has(sub._id);
            const prog = subjectProgressMap[sub._id] || 0;
            return (
              <div
                key={sub._id}
                className="card card-interactive"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}
              >
                <div>
                  <div className="between" style={{ marginBottom: '0.65rem' }}>
                    <div className="row">
                      <div className="brand-icon" style={{ width: 38, height: 38 }}>
                        <SubjectIcon name={sub.icon} size={18} />
                      </div>
                      <span className="badge">{sub.category}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 6 }}
                      onClick={() => onToggleFavoriteSubject(sub._id)}
                      aria-label="Toggle favorite subject"
                    >
                      <Heart
                        size={17}
                        color={isFav ? 'var(--danger)' : 'var(--text-secondary)'}
                        fill={isFav ? 'var(--danger)' : 'none'}
                      />
                    </button>
                  </div>

                  <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.04rem' }}>{sub.name}</h3>
                  <p className="muted" style={{ margin: '0 0 0.85rem', fontSize: '0.85rem' }}>
                    {sub.description || 'Explore concepts and create visual mind maps.'}
                  </p>

                  <div className="between" style={{ fontSize: '0.8rem', marginBottom: '0.35rem' }}>
                    <span className="muted">{sub.topicCount || 0} topics</span>
                    <span className="muted">
                      <Network size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                      {sub.mindMapCount || 0} maps
                    </span>
                    <span style={{ fontWeight: 600 }}>{prog}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${prog}%` }} />
                  </div>
                </div>

                <div className="row" style={{ marginTop: '0.25rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => onOpenSubject(sub._id)}
                  >
                    Explore <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => onQuickCreateMap(sub._id, sub.name)}
                  >
                    <Plus size={14} /> Mind Map
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 style={{ marginTop: 0 }}>Add Custom Subject</h3>
            <form onSubmit={handleCreateCustomSubject} style={{ display: 'grid', gap: '0.8rem' }}>
              <div>
                <label className="field-label">Subject Name</label>
                <input
                  className="input"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Quantum Computing"
                />
              </div>
              <div>
                <label className="field-label">Category</label>
                <select className="select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Short Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                />
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">Create Subject</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}
