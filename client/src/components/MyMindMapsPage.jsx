import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Heart, Plus, Edit3, Trash2, Network, Clock } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from './ui/ToastProvider';

export default function MyMindMapsPage({
  favoriteMindMapIds = [],
  onToggleFavoriteMap,
  onOpenMap,
  onQuickCreateMap,
  favoritesOnly = false,
}) {
  const { notify, confirm } = useToast();
  const [mindMaps, setMindMaps] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updatedAt');

  const favSet = useMemo(() => new Set(favoriteMindMapIds.map(String)), [favoriteMindMapIds]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mapRes, subRes] = await Promise.all([
        api.get('/mindmaps?limit=100'),
        api.get('/subjects?limit=100'),
      ]);
      setMindMaps(mapRes.data.data.mindMaps || []);
      setSubjects(subRes.data.data.subjects || []);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredMaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = mindMaps.filter((m) => {
      if (favoritesOnly && !favSet.has(m._id)) return false;
      if (subjectFilter !== 'All' && String(m.subjectId?._id || m.subjectId) !== subjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q) ||
        (m.subjectId?.name || '').toLowerCase().includes(q)
      );
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'favorites') return Number(favSet.has(b._id)) - Number(favSet.has(a._id));
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
    return list;
  }, [mindMaps, search, subjectFilter, sortBy, favoritesOnly, favSet]);

  const handleDeleteMap = async (map) => {
    const ok = await confirm(
      'Delete Mind Map',
      `Are you sure you want to delete "${map.title}" and all its nodes, connections, and resources?`,
      'Delete'
    );
    if (!ok) return;
    try {
      await api.delete(`/mindmaps/${map._id}`);
      notify('Mind map deleted', 'success');
      await loadData();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1.15rem' }}>
      <div className="between">
        <div>
          <h2 style={{ margin: '0 0 0.25rem' }}>
            {favoritesOnly ? 'Favorite Mind Maps' : 'My Mind Maps'}
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            {filteredMaps.length} saved knowledge map(s) in MongoDB Atlas
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onQuickCreateMap()}>
          <Plus size={16} /> Create Mind Map
        </button>
      </div>

      {/* Filters */}
      <div className="card row">
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={16} className="muted" style={{ position: 'absolute', left: 12, top: 12 }} />
          <input
            className="input"
            style={{ paddingLeft: '2.2rem' }}
            placeholder="Search mind maps..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          style={{ width: 210 }}
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
        >
          <option value="All">All Subjects</option>
          {subjects.map((s) => (
            <option key={s._id} value={s._id}>{s.name}</option>
          ))}
        </select>
        <select
          className="select"
          style={{ width: 180 }}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="updatedAt">Sort: Last Modified</option>
          <option value="title">Sort: Title (A–Z)</option>
          <option value="favorites">Sort: Favorites First</option>
        </select>
      </div>

      {loading ? (
        <div className="grid-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 190 }} />
          ))}
        </div>
      ) : filteredMaps.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
          <Network size={36} color="var(--primary)" style={{ marginBottom: '0.6rem' }} />
          <h3 style={{ margin: '0 0 0.35rem' }}>No mind maps found</h3>
          <p className="muted" style={{ marginBottom: '1rem' }}>
            Create your first interactive mind map to start connecting concepts.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onQuickCreateMap()}>
            <Plus size={16} /> Create Mind Map
          </button>
        </div>
      ) : (
        <div className="grid-3">
          {filteredMaps.map((m) => {
            const isFav = favSet.has(m._id);
            return (
              <div
                key={m._id}
                className="card card-interactive"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}
              >
                <div>
                  <div className="between" style={{ marginBottom: '0.55rem' }}>
                    <span className="badge">{m.subjectId?.name || m.category}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 6 }}
                      onClick={() => onToggleFavoriteMap(m._id)}
                      aria-label="Toggle favorite mind map"
                    >
                      <Heart
                        size={17}
                        color={isFav ? 'var(--danger)' : 'var(--text-secondary)'}
                        fill={isFav ? 'var(--danger)' : 'none'}
                      />
                    </button>
                  </div>

                  <h3 style={{ margin: '0 0 0.3rem', fontSize: '1.04rem' }}>{m.title}</h3>
                  <p className="muted" style={{ margin: '0 0 0.7rem', fontSize: '0.84rem' }}>
                    {m.description || 'Visual knowledge map'}
                  </p>
                  <div className="between" style={{ fontSize: '0.78rem' }}>
                    <span className="muted">
                      <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {new Date(m.updatedAt).toLocaleDateString()}
                    </span>
                    <span className="badge">{m.visibility}</span>
                  </div>
                </div>

                <div className="row">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => onOpenMap(m._id)}
                  >
                    <Edit3 size={14} /> Edit / Open
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteMap(m)}
                    aria-label="Delete mind map"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
