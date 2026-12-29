import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Brain,
  ArrowRight,
  Sparkles,
  BookOpen,
  Layers,
  TrendingUp,
  FolderKanban,
  Compass,
  Sun,
  Moon,
} from 'lucide-react';
import api from '../api/client';
import { SubjectIcon } from '../utils/iconMap';

const FEATURES = [
  {
    icon: Brain,
    title: 'Interactive Mind Maps',
    desc: 'Drag, connect, color-code, and zoom through visual knowledge graphs powered by React Flow.',
  },
  {
    icon: BookOpen,
    title: 'Predefined Subjects',
    desc: 'Start immediately with 27 curated CS, Math, Programming, and Aptitude subjects and topic trees.',
  },
  {
    icon: Sparkles,
    title: 'Smart Learning',
    desc: 'Detect circular dependencies, run topological sorting, and discover exact prerequisite paths.',
  },
  {
    icon: FolderKanban,
    title: 'Organized Notes',
    desc: 'Attach PDFs, diagrams, and topic-level comments directly inside each concept node.',
  },
  {
    icon: TrendingUp,
    title: 'Progress Tracking',
    desc: 'Monitor real completion percentages, weekly study activity, and subject-wise mastery.',
  },
  {
    icon: Compass,
    title: 'Personalized Learning',
    desc: 'Rule-based graph recommendations highlight what you are ready to learn next.',
  },
];

export default function LandingPage({ theme, onToggleTheme, onOpenAuth }) {
  const [subjects, setSubjects] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    api
      .get('/subjects/public?limit=27')
      .then((res) => setSubjects(res.data.data.subjects || []))
      .catch(() => {});
  }, []);

  const categories = ['All', 'Computer Science', 'Mathematics', 'Programming Languages', 'Other Subjects'];
  const visibleSubjects =
    selectedCategory === 'All'
      ? subjects.slice(0, 8)
      : subjects.filter((s) => s.category === selectedCategory).slice(0, 8);

  return (
    <div id="home">
      {/* Navbar */}
      <header className="topbar" style={{ padding: '0.9rem 2rem' }}>
        <div className="brand">
          <div className="brand-icon">
            <Brain size={19} />
          </div>
          <span>MindMap Academy</span>
        </div>

        <nav className="row" style={{ gap: '1.25rem' }}>
          <a href="#home" className="muted" style={{ fontWeight: 500 }}>Home</a>
          <a href="#subjects" className="muted" style={{ fontWeight: 500 }}>Explore Subjects</a>
          <a href="#features" className="muted" style={{ fontWeight: 500 }}>Features</a>
          <a href="#about" className="muted" style={{ fontWeight: 500 }}>About</a>
        </nav>

        <div className="row">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenAuth('login')}>
            Login
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenAuth('register')}>
            Get Started
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="page-content" style={{ paddingTop: '3.5rem', paddingBottom: '3rem' }}>
        <div className="grid-2" style={{ alignItems: 'center', gap: '2.5rem' }}>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <span className="badge" style={{ marginBottom: '1rem' }}>
              <Sparkles size={13} /> Visual Knowledge Graph Platform
            </span>
            <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3.2rem)', lineHeight: 1.12, margin: '0 0 1rem' }}>
              Turn Your Learning Into Visual Connections.
            </h1>
            <p className="muted" style={{ fontSize: '1.05rem', marginBottom: '1.75rem', maxWidth: 540 }}>
              Stop memorizing isolated notes. Map prerequisites, explore 27 predefined engineering
              subjects, track real progress, and master complex topics step by step.
            </p>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('register')}>
                Get Started <ArrowRight size={17} />
              </button>
              <a href="#subjects" className="btn btn-secondary">
                Explore Subjects
              </a>
            </div>
          </motion.div>

          {/* Animated Mind Map Illustration */}
          <motion.div
            className="card"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            style={{ padding: '1.75rem', position: 'relative', overflow: 'hidden' }}
          >
            <div className="between" style={{ marginBottom: '1rem' }}>
              <span className="badge badge-success">Live Knowledge Graph</span>
              <span className="muted" style={{ fontSize: '0.8rem' }}>Topological Sequence</span>
            </div>
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div className="card" style={{ textAlign: 'center', borderColor: 'rgba(99,102,241,0.5)' }}>
                <strong>Data Structures &amp; Algorithms</strong>
                <div className="muted" style={{ fontSize: '0.8rem' }}>Central Concept</div>
              </div>
              <div className="grid-3">
                {[
                  ['Arrays', 'Completed', 'badge-success'],
                  ['Trees', 'Ready', 'badge'],
                  ['Graphs', 'Next', 'badge-warning'],
                ].map(([title, status, cls]) => (
                  <motion.div
                    key={title}
                    whileHover={{ y: -3 }}
                    className="card"
                    style={{ padding: '0.8rem', textAlign: 'center' }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{title}</div>
                    <span className={`badge ${cls}`} style={{ marginTop: 6 }}>{status}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="page-content" style={{ paddingTop: '2.5rem', paddingBottom: '2.5rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h2 style={{ margin: '0 0 0.5rem' }}>Built for Deep Understanding</h2>
          <p className="muted">Everything students need to structure, connect, and retain technical subjects.</p>
        </div>
        <div className="grid-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <motion.div key={f.title} whileHover={{ y: -4 }} className="card card-interactive">
                <div className="brand-icon" style={{ width: 40, height: 40, marginBottom: '0.85rem' }}>
                  <Icon size={20} />
                </div>
                <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.04rem' }}>{f.title}</h3>
                <p className="muted" style={{ margin: 0 }}>{f.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Explore Predefined Subjects Preview */}
      <section id="subjects" className="page-content" style={{ paddingTop: '2.5rem', paddingBottom: '2.5rem' }}>
        <div className="between" style={{ marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ margin: '0 0 0.25rem' }}>Explore Predefined Subjects</h2>
            <p className="muted" style={{ margin: 0 }}>
              Jump straight into curated Computer Science, Mathematics, and Programming roadmaps.
            </p>
          </div>
          <div className="row">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${selectedCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-4">
          {visibleSubjects.map((sub) => (
            <div key={sub._id} className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div className="between" style={{ marginBottom: '0.65rem' }}>
                  <div className="brand-icon" style={{ width: 36, height: 36 }}>
                    <SubjectIcon name={sub.icon} size={18} />
                  </div>
                  <span className="badge">{sub.category}</span>
                </div>
                <h4 style={{ margin: '0 0 0.35rem' }}>{sub.name}</h4>
                <p className="muted" style={{ fontSize: '0.84rem', margin: '0 0 0.85rem' }}>
                  {sub.description}
                </p>
              </div>
              <div className="between">
                <span className="muted" style={{ fontSize: '0.8rem' }}>{sub.topicCount || 0} topics</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenAuth('register')}
                >
                  Explore <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section id="about" className="page-content" style={{ paddingBottom: '3.5rem' }}>
        <div className="card between">
          <div style={{ maxWidth: 680 }}>
            <div className="row" style={{ marginBottom: '0.4rem' }}>
              <Layers size={18} color="var(--primary)" />
              <strong>About MindMap Academy</strong>
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Built on Node.js, Express, MongoDB Atlas, and React Flow. MindMap Academy combines
              real graph algorithms (BFS, DFS, Cycle Detection, Topological Sort) with collaborative
              visual learning workspaces.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('register')}>
            Start Mapping Free
          </button>
        </div>
      </section>
    </div>
  );
}
