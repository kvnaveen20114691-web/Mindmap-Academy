import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Network,
  CheckCircle2,
  TrendingUp,
  Plus,
  ArrowRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { SubjectIcon } from '../utils/iconMap';
import { useToast } from './ui/ToastProvider';

export default function Dashboard({
  user,
  onNavigate,
  onOpenSubject,
  onOpenMap,
  onQuickCreateMap,
}) {
  const { notify } = useToast();
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [mindMaps, setMindMaps] = useState([]);
  const [overview, setOverview] = useState({ totalMapsStarted: 0, completedMaps: 0, averageProgress: 0 });
  const [subjectReports, setSubjectReports] = useState([]);
  const [progressRecords, setProgressRecords] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.get('/subjects?limit=100'),
      api.get('/mindmaps?limit=50&sortBy=updatedAt&order=desc'),
      api.get('/analytics/overview'),
      api.get('/analytics/subjects'),
    ])
      .then(([subRes, mapRes, ovRes, repRes]) => {
        if (!active) return;
        setSubjects(subRes.data.data.subjects || []);
        setMindMaps(mapRes.data.data.mindMaps || []);
        setOverview(ovRes.data.data.overview || {});
        setProgressRecords(ovRes.data.data.records || []);
        setSubjectReports(repRes.data.data.reports || []);
      })
      .catch((err) => {
        if (active) notify(getErrorMessage(err), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [notify]);

  const totalCompletedTopics = subjectReports.reduce(
    (sum, r) => sum + (r.totalConceptsCompleted || 0),
    0
  );

  const startedSubjectIds = new Set(subjectReports.map((r) => String(r.subjectId)));
  const recommendedSubjects = subjects.filter((s) => !startedSubjectIds.has(s._id)).slice(0, 4);

  const progressByMapId = new Map(progressRecords.map((r) => [String(r.mindMapId), r]));
  const continueMaps = mindMaps.slice(0, 4);

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: '1rem' }}>
        <div className="skeleton" style={{ height: 110 }} />
        <div className="grid-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: 100 }} />
          ))}
        </div>
        <div className="skeleton" style={{ height: 260 }} />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ display: 'grid', gap: '1.25rem' }}
    >
      {/* Welcome Banner */}
      <div className="card between" style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.18), rgba(139,92,246,0.12))' }}>
        <div>
          <h2 style={{ margin: '0 0 0.3rem' }}>Welcome back, {user.name}!</h2>
          <p className="muted" style={{ margin: 0 }}>
            Continue building your knowledge graphs or explore a predefined subject.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('subjects')}>
            <BookOpen size={16} /> Explore Subjects
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onQuickCreateMap()}>
            <Plus size={16} /> Quick Create Mind Map
          </button>
        </div>
      </div>

      {/* 4 Real Stats */}
      <div className="grid-4">
        <div className="card">
          <div className="between">
            <span className="muted">Total Subjects</span>
            <BookOpen size={18} color="var(--primary)" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>{subjects.length}</div>
        </div>
        <div className="card">
          <div className="between">
            <span className="muted">Total Mind Maps</span>
            <Network size={18} color="var(--blue)" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>{mindMaps.length}</div>
        </div>
        <div className="card">
          <div className="between">
            <span className="muted">Completed Topics</span>
            <CheckCircle2 size={18} color="var(--success)" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>{totalCompletedTopics}</div>
        </div>
        <div className="card">
          <div className="between">
            <span className="muted">Learning Progress</span>
            <TrendingUp size={18} color="var(--accent)" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {overview.averageProgress || 0}%
          </div>
        </div>
      </div>

      {/* Continue Learning & Recently Accessed Mind Maps */}
      <div className="grid-2">
        <div className="card">
          <div className="between" style={{ marginBottom: '0.9rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Continue Learning</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('mindmaps')}>
              View all <ArrowRight size={14} />
            </button>
          </div>

          {continueMaps.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem' }}>
              <p className="muted">No mind maps yet. Create your first visual map from any subject.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onQuickCreateMap()}>
                <Plus size={14} /> Create Mind Map
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {continueMaps.map((m) => {
                const prog = progressByMapId.get(m._id);
                const pct = prog ? prog.progressPercentage : 0;
                return (
                  <div
                    key={m._id}
                    className="card card-interactive"
                    style={{ padding: '0.85rem', cursor: 'pointer' }}
                    onClick={() => onOpenMap(m._id)}
                  >
                    <div className="between" style={{ marginBottom: '0.4rem' }}>
                      <strong>{m.title}</strong>
                      <span className="badge">{m.subjectId?.name || m.category}</span>
                    </div>
                    <div className="progress-track" style={{ marginBottom: '0.4rem' }}>
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="between">
                      <span className="muted" style={{ fontSize: '0.78rem' }}>
                        <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        Updated {new Date(m.updatedAt).toLocaleDateString()}
                      </span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recently Studied Subjects */}
        <div className="card">
          <div className="between" style={{ marginBottom: '0.9rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Recently Studied Subjects</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('progress')}>
              Analytics <ArrowRight size={14} />
            </button>
          </div>

          {subjectReports.length === 0 ? (
            <p className="muted">
              Complete concepts inside a mind map to see your subject mastery here.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {subjectReports.slice(0, 4).map((rep) => (
                <div key={rep.subjectId} className="card" style={{ padding: '0.85rem' }}>
                  <div className="between" style={{ marginBottom: '0.4rem' }}>
                    <strong>{rep.subjectName}</strong>
                    <span className="badge badge-success">{rep.averageProgress}%</span>
                  </div>
                  <div className="progress-track" style={{ marginBottom: '0.35rem' }}>
                    <div className="progress-fill" style={{ width: `${rep.averageProgress}%` }} />
                  </div>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    {rep.totalConceptsCompleted} concepts completed across {rep.mapsStarted} map(s)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recommended Predefined Subjects */}
      <div className="card">
        <div className="between" style={{ marginBottom: '0.9rem' }}>
          <div className="row">
            <Sparkles size={18} color="var(--accent)" />
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Recommended Subjects to Explore</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('subjects')}>
            Browse all {subjects.length} <ArrowRight size={14} />
          </button>
        </div>

        <div className="grid-4">
          {recommendedSubjects.map((sub) => (
            <div key={sub._id} className="card card-interactive" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div className="between" style={{ marginBottom: '0.5rem' }}>
                  <div className="brand-icon" style={{ width: 32, height: 32 }}>
                    <SubjectIcon name={sub.icon} size={16} />
                  </div>
                  <span className="badge">{sub.topicCount || 0} topics</span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{sub.name}</div>
                <div className="muted" style={{ fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                  {sub.category}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenSubject(sub._id)}
              >
                Explore Subject <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
