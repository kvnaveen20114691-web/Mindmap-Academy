import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Plus, Clock, ArrowRight, Network } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { SubjectIcon } from '../utils/iconMap';
import { useToast } from './ui/ToastProvider';

export default function SubjectDetailPage({
  subjectId,
  onBack,
  onOpenMap,
  onQuickCreateMap,
}) {
  const { notify } = useToast();
  const [subject, setSubject] = useState(null);
  const [relatedMaps, setRelatedMaps] = useState([]);
  const [subjectProgress, setSubjectProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creatingTopic, setCreatingTopic] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.get(`/subjects/${subjectId}`),
      api.get('/analytics/subjects'),
    ])
      .then(([subRes, repRes]) => {
        if (!active) return;
        setSubject(subRes.data.data.subject);
        setRelatedMaps(subRes.data.data.relatedMindMaps || []);
        const match = (repRes.data.data.reports || []).find(
          (r) => String(r.subjectId) === String(subjectId)
        );
        setSubjectProgress(match ? match.averageProgress : 0);
      })
      .catch((err) => {
        if (active) notify(getErrorMessage(err), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [subjectId, notify]);

  const handleCreateMapForTopic = async (topic) => {
    setCreatingTopic(topic.title);
    try {
      const mapRes = await api.post('/mindmaps', {
        title: `${subject.name}: ${topic.title}`,
        description: topic.description || `Mind map for ${topic.title}`,
        subjectId: subject._id,
        category: subject.category,
        visibility: 'private',
      });
      const newMapId = mapRes.data.data.mindMap._id;
      await api.post('/nodes', {
        mindMapId: newMapId,
        title: topic.title,
        description: topic.description || '',
        difficulty: topic.difficulty || 'beginner',
        estimatedMinutes: topic.estimatedMinutes || 35,
        position: { x: 250, y: 150 },
        color: '#6366f1',
      });
      notify(`Created mind map for "${topic.title}"`, 'success');
      onOpenMap(newMapId);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    } finally {
      setCreatingTopic('');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: '1rem' }}>
        <div className="skeleton" style={{ height: 140 }} />
        <div className="grid-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton" style={{ height: 125 }} />
          ))}
        </div>
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="card">
        <p>Subject not found.</p>
        <button type="button" className="btn btn-secondary" onClick={onBack}>Back</button>
      </div>
    );
  }

  const topics = subject.topics || [];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1.25rem' }}>
      <div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Back to Subjects
        </button>
      </div>

      {/* Subject Header */}
      <div className="card">
        <div className="between" style={{ marginBottom: '0.85rem' }}>
          <div className="row">
            <div className="brand-icon" style={{ width: 46, height: 46 }}>
              <SubjectIcon name={subject.icon} size={22} />
            </div>
            <div>
              <span className="badge">{subject.category}</span>
              <h2 style={{ margin: '0.25rem 0 0' }}>{subject.name}</h2>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onQuickCreateMap(subject._id, subject.name)}
          >
            <Plus size={16} /> Create Mind Map
          </button>
        </div>

        <p className="muted" style={{ marginTop: 0 }}>{subject.description}</p>

        <div style={{ maxWidth: 420 }}>
          <div className="between" style={{ fontSize: '0.82rem', marginBottom: '0.35rem' }}>
            <span className="muted">Subject Learning Progress</span>
            <strong>{subjectProgress}%</strong>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${subjectProgress}%` }} />
          </div>
        </div>
      </div>

      {/* Topics Grid */}
      <div>
        <h3 style={{ margin: '0 0 0.75rem' }}>Topics ({topics.length})</h3>
        {topics.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              No predefined topics listed for this custom subject yet. Click "Create Mind Map" above to start mapping!
            </p>
          </div>
        ) : (
          <div className="grid-3">
            {topics.map((topic, idx) => (
              <div
                key={topic._id || topic.title}
                className="card card-interactive"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.75rem' }}
              >
                <div>
                  <div className="between" style={{ marginBottom: '0.45rem' }}>
                    <span className="badge">Topic {idx + 1}</span>
                    <span
                      className={`badge ${
                        topic.difficulty === 'advanced'
                          ? 'badge-danger'
                          : topic.difficulty === 'intermediate'
                          ? 'badge-warning'
                          : 'badge-success'
                      }`}
                    >
                      {topic.difficulty}
                    </span>
                  </div>
                  <h4 style={{ margin: '0 0 0.3rem' }}>{topic.title}</h4>
                  <p className="muted" style={{ margin: 0, fontSize: '0.83rem' }}>
                    {topic.description}
                  </p>
                </div>

                <div className="between">
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    ~{topic.estimatedMinutes || 35} min
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={creatingTopic === topic.title}
                    onClick={() => handleCreateMapForTopic(topic)}
                  >
                    <Plus size={14} />
                    {creatingTopic === topic.title ? 'Creating...' : 'Create Map'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Related Mind Maps */}
      <div className="card">
        <h3 style={{ margin: '0 0 0.85rem' }}>Related Mind Maps ({relatedMaps.length})</h3>
        {relatedMaps.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No mind maps created for this subject yet. Select any topic above to create one!
          </p>
        ) : (
          <div className="grid-2">
            {relatedMaps.map((m) => (
              <div key={m._id} className="card card-interactive between" style={{ padding: '0.9rem' }}>
                <div>
                  <div className="row">
                    <Network size={16} color="var(--primary)" />
                    <strong>{m.title}</strong>
                    <span className="badge">{m.visibility}</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                    Updated {new Date(m.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenMap(m._id)}>
                  Open <ArrowRight size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
