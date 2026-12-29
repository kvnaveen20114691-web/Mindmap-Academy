import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { BookOpen, CheckCircle2, Network, TrendingUp } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from './ui/ToastProvider';

export default function ProgressPage() {
  const { notify } = useToast();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState({ totalMapsStarted: 0, completedMaps: 0, averageProgress: 0 });
  const [subjectReports, setSubjectReports] = useState([]);
  const [weeklyActivity, setWeeklyActivity] = useState([]);
  const [totalMapsCreated, setTotalMapsCreated] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.get('/analytics/overview'),
      api.get('/analytics/subjects'),
      api.get('/analytics/activity'),
      api.get('/mindmaps?mine=true&limit=100'),
    ])
      .then(([ovRes, repRes, actRes, mapRes]) => {
        if (!active) return;
        setOverview(ovRes.data.data.overview || {});
        setSubjectReports(repRes.data.data.reports || []);
        setWeeklyActivity(actRes.data.data.weeklyActivity || []);
        setTotalMapsCreated(mapRes.data.meta?.total ?? (mapRes.data.data.mindMaps || []).length);
      })
      .catch((err) => {
        if (active) notify(getErrorMessage(err), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [notify]);

  const totalTopicsCompleted = subjectReports.reduce(
    (sum, r) => sum + (r.totalConceptsCompleted || 0),
    0
  );

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: '1rem' }}>
        <div className="grid-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 95 }} />)}
        </div>
        <div className="skeleton" style={{ height: 300 }} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1.25rem' }}>
      <div>
        <h2 style={{ margin: '0 0 0.25rem' }}>Learning Progress &amp; Analytics</h2>
        <p className="muted" style={{ margin: 0 }}>
          Real-time metrics aggregated directly from your MongoDB Atlas activity and progress records.
        </p>
      </div>

      <div className="grid-4">
        <div className="card">
          <div className="between"><span className="muted">Subjects Explored</span><BookOpen size={18} color="var(--primary)" /></div>
          <div style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: 6 }}>{subjectReports.length}</div>
        </div>
        <div className="card">
          <div className="between"><span className="muted">Topics Completed</span><CheckCircle2 size={18} color="var(--success)" /></div>
          <div style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: 6 }}>{totalTopicsCompleted}</div>
        </div>
        <div className="card">
          <div className="between"><span className="muted">Mind Maps Created</span><Network size={18} color="var(--blue)" /></div>
          <div style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: 6 }}>{totalMapsCreated}</div>
        </div>
        <div className="card">
          <div className="between"><span className="muted">Average Completion</span><TrendingUp size={18} color="var(--accent)" /></div>
          <div style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: 6 }}>{overview.averageProgress || 0}%</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Weekly Learning Activity (Last 7 Days)</h3>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: '#0f172a',
                    border: '1px solid rgba(148,163,184,0.25)',
                    borderRadius: 8,
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="actions" name="Study Actions" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completions" name="Concepts Completed" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Subject-Wise Progress</h3>
          {subjectReports.length === 0 ? (
            <p className="muted">Complete concepts inside any mind map to populate subject progress charts.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.85rem' }}>
              {subjectReports.map((rep) => (
                <div key={rep.subjectId}>
                  <div className="between" style={{ fontSize: '0.86rem', marginBottom: 4 }}>
                    <strong>{rep.subjectName}</strong>
                    <span>{rep.averageProgress}% ({rep.totalConceptsCompleted} completed)</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${rep.averageProgress}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
