import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Upload, Users, MessageSquare, History, Sparkles, GitBranch } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import InteractiveMindMap from './InteractiveMindMap';
import { useToast } from './ui/ToastProvider';

export default function MindMapWorkspace({ mindMapId, onBack }) {
  const { notify } = useToast();
  const [tab, setTab] = useState('visual');
  const [mapData, setMapData] = useState(null);
  const [nodes, setNodes] = useState([]);
  const [connections, setConnections] = useState([]);
  const [progress, setProgress] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [graphOutput, setGraphOutput] = useState(null);
  const [comments, setComments] = useState([]);
  const [resources, setResources] = useState([]);
  const [versions, setVersions] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [error, setError] = useState('');

  // Form states
  const [nodeTitle, setNodeTitle] = useState('');
  const [nodeDiff, setNodeDiff] = useState('beginner');
  const [srcNode, setSrcNode] = useState('');
  const [tgtNode, setTgtNode] = useState('');
  const [relType, setRelType] = useState('prerequisite');
  const [targetSeqNode, setTargetSeqNode] = useState('');
  const [commentText, setCommentText] = useState('');
  const [collabEmail, setCollabEmail] = useState('');
  const [collabRole, setCollabRole] = useState('viewer');
  const [versionSummary, setVersionSummary] = useState('');
  const [uploadFile, setUploadFile] = useState(null);

  const loadWorkspace = async () => {
    setError('');
    try {
      const [mapRes, progRes, recRes, comRes, resRes, verRes, colRes] = await Promise.all([
        api.get(`/mindmaps/${mindMapId}`),
        api.get(`/progress/${mindMapId}`),
        api.get(`/analytics/recommendations/${mindMapId}`),
        api.get(`/comments/mindmap/${mindMapId}`),
        api.get(`/resources/mindmap/${mindMapId}`),
        api.get(`/versions/${mindMapId}`),
        api.get(`/collaboration/${mindMapId}/collaborators`),
      ]);
      const d = mapRes.data.data;
      setMapData({ ...d.mindMap, effectiveRole: d.effectiveRole });
      setNodes(d.nodes || []);
      setConnections(d.connections || []);
      setProgress(progRes.data.data);
      setRecommendations(recRes.data.data);
      setComments(comRes.data.data.comments || []);
      setResources(resRes.data.data.resources || []);
      setVersions(verRes.data.data.versions || []);
      setCollaborators(colRes.data.data.collaborators || []);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [mindMapId]);

  const completedSet = new Set((progress?.completedConcepts || []).map((c) => c._id));

  const handleAddNode = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/nodes', { mindMapId, title: nodeTitle, difficulty: nodeDiff });
      setNodeTitle('');
      notify('Concept added', 'success');
      await loadWorkspace();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    }
  };

  const handleAddConnection = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/connections', {
        mindMapId,
        sourceNodeId: srcNode,
        targetNodeId: tgtNode,
        relationshipType: relType,
      });
      notify('Relationship added', 'success');
      await loadWorkspace();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    }
  };

  const toggleComplete = async (nodeId) => {
    setError('');
    try {
      if (completedSet.has(nodeId)) {
        await api.delete(`/progress/${mindMapId}/complete/${nodeId}`);
        notify('Concept marked incomplete', 'info');
      } else {
        await api.post(`/progress/${mindMapId}/complete/${nodeId}`);
        notify('Concept marked complete!', 'success');
      }
      await loadWorkspace();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    }
  };

  const runGraphEndpoint = async (path) => {
    setError('');
    try {
      const res = await api.get(`/graph/${mindMapId}/${path}`);
      setGraphOutput(res.data.data);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;
    setError('');
    try {
      const form = new FormData();
      form.append('mindMapId', mindMapId);
      form.append('title', uploadFile.name);
      form.append('file', uploadFile);
      await api.post('/resources', form);
      setUploadFile(null);
      notify('Resource uploaded successfully', 'success');
      await loadWorkspace();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      notify(msg, 'error');
    }
  };

  const handleDownload = async (resItem) => {
    try {
      const res = await api.get(`/resources/${resItem._id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = resItem.originalName;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div className="between">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={15} /> Back
        </button>
        {mapData && (
          <div className="row">
            <strong style={{ fontSize: '1.08rem' }}>{mapData.title}</strong>
            <span className="badge">{mapData.effectiveRole}</span>
            <span className="badge badge-success">{progress?.progressPercentage ?? 0}% complete</span>
          </div>
        )}
      </div>

      {error && (
        <div className="card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', padding: '0.75rem 1rem' }}>
          {error}
        </div>
      )}

      <div className="row">
        {[
          ['visual', 'Visual Map'],
          ['concepts', 'Concepts & Edges'],
          ['graph', 'Graph Engine'],
          ['recommendations', 'Recommendations'],
          ['collaboration', 'Files, Versions & Chat'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn btn-sm ${tab === key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'visual' && (
        <InteractiveMindMap
          mindMapId={mindMapId}
          nodes={nodes}
          connections={connections}
          completedSet={completedSet}
          recommendations={recommendations}
          canEdit={['editor', 'owner'].includes(mapData?.effectiveRole)}
          onToggleComplete={toggleComplete}
          onRefresh={loadWorkspace}
          onError={(msg) => { setError(msg); notify(msg, 'error'); }}
        />
      )}

      {tab === 'concepts' && (
        <div className="grid-2">
          <div className="card" style={{ display: 'grid', gap: '0.75rem', alignContent: 'start' }}>
            <h3 style={{ margin: 0 }}>Concepts ({nodes.length})</h3>
            {nodes.map((n) => {
              const done = completedSet.has(n._id);
              return (
                <div className="card between" key={n._id} style={{ padding: '0.75rem' }}>
                  <div>
                    <strong>{n.title}</strong> <span className="badge">{n.difficulty}</span>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${done ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleComplete(n._id)}
                  >
                    {done ? 'Completed' : 'Mark Complete'}
                  </button>
                </div>
              );
            })}

            {['editor', 'owner'].includes(mapData?.effectiveRole) && (
              <form onSubmit={handleAddNode} style={{ display: 'grid', gap: '0.6rem', marginTop: '0.5rem' }}>
                <h4 style={{ margin: 0 }}>Add Concept Node</h4>
                <input
                  className="input"
                  required
                  placeholder="Concept title..."
                  value={nodeTitle}
                  onChange={(e) => setNodeTitle(e.target.value)}
                />
                <select className="select" value={nodeDiff} onChange={(e) => setNodeDiff(e.target.value)}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm">Add Concept</button>
              </form>
            )}
          </div>

          <div className="card" style={{ display: 'grid', gap: '0.75rem', alignContent: 'start' }}>
            <h3 style={{ margin: 0 }}>Connections ({connections.length})</h3>
            {connections.map((c) => {
              const s = nodes.find((n) => n._id === c.sourceNodeId);
              const t = nodes.find((n) => n._id === c.targetNodeId);
              return (
                <div className="card between" key={c._id} style={{ padding: '0.75rem' }}>
                  <span>
                    {s?.title || c.sourceNodeId} &rarr; <strong>{t?.title || c.targetNodeId}</strong>
                  </span>
                  <span className="badge">{c.relationshipType}</span>
                </div>
              );
            })}

            {['editor', 'owner'].includes(mapData?.effectiveRole) && nodes.length >= 2 && (
              <form onSubmit={handleAddConnection} style={{ display: 'grid', gap: '0.6rem', marginTop: '0.5rem' }}>
                <h4 style={{ margin: 0 }}>Add Relationship</h4>
                <select className="select" required value={srcNode} onChange={(e) => setSrcNode(e.target.value)}>
                  <option value="">Source (Prerequisite)...</option>
                  {nodes.map((n) => <option key={n._id} value={n._id}>{n.title}</option>)}
                </select>
                <select className="select" required value={tgtNode} onChange={(e) => setTgtNode(e.target.value)}>
                  <option value="">Target Concept...</option>
                  {nodes.map((n) => <option key={n._id} value={n._id}>{n.title}</option>)}
                </select>
                <select className="select" value={relType} onChange={(e) => setRelType(e.target.value)}>
                  <option value="prerequisite">Prerequisite</option>
                  <option value="related">Related</option>
                  <option value="subtopic">Subtopic</option>
                  <option value="builds_on">Builds On</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm">Connect Nodes</button>
              </form>
            )}
          </div>
        </div>
      )}

      {tab === 'graph' && (
        <div className="card" style={{ display: 'grid', gap: '0.9rem' }}>
          <div className="row">
            <GitBranch size={18} color="var(--primary)" />
            <h3 style={{ margin: 0 }}>Knowledge Graph Engine</h3>
          </div>
          <div className="row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => runGraphEndpoint('cycles')}>Check Cycles</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => runGraphEndpoint('topological-sort')}>Topological Sort</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => runGraphEndpoint('bfs')}>Run BFS</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => runGraphEndpoint('dfs')}>Run DFS</button>
            <select
              className="select"
              style={{ width: 210 }}
              value={targetSeqNode}
              onChange={(e) => setTargetSeqNode(e.target.value)}
            >
              <option value="">Full Map Sequence</option>
              {nodes.map((n) => <option key={n._id} value={n._id}>{n.title}</option>)}
            </select>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                runGraphEndpoint(
                  targetSeqNode ? `learning-sequence?targetNodeId=${targetSeqNode}` : 'learning-sequence'
                )
              }
            >
              Generate Learning Sequence
            </button>
          </div>
          {graphOutput && (
            <pre style={{ background: '#090d1a', color: '#e2e8f0', padding: '1rem', borderRadius: 10, overflowX: 'auto', margin: 0 }}>
              {JSON.stringify(graphOutput, null, 2)}
            </pre>
          )}
        </div>
      )}

      {tab === 'recommendations' && recommendations && (
        <div className="grid-2">
          <div className="card" style={{ display: 'grid', gap: '0.65rem', alignContent: 'start' }}>
            <div className="row">
              <Sparkles size={18} color="var(--success)" />
              <h3 style={{ margin: 0 }}>Recommended Next Concepts</h3>
            </div>
            {recommendations.recommendedNext.length === 0 ? (
              <p className="muted">No pending ready concepts.</p>
            ) : (
              recommendations.recommendedNext.map((item) => (
                <div className="card" key={item.node._id} style={{ padding: '0.75rem' }}>
                  <div className="between">
                    <strong>{item.node.title}</strong>
                    <span className="badge badge-success">Ready</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>{item.reason}</div>
                </div>
              ))
            )}
          </div>

          <div className="card" style={{ display: 'grid', gap: '0.65rem', alignContent: 'start' }}>
            <h3 style={{ margin: 0 }}>Blocked (Missing Prerequisites)</h3>
            {recommendations.blockedConcepts.length === 0 ? (
              <p className="muted">No blocked concepts.</p>
            ) : (
              recommendations.blockedConcepts.map((item) => (
                <div className="card" key={item.node._id} style={{ padding: '0.75rem' }}>
                  <div className="between">
                    <strong>{item.node.title}</strong>
                    <span className="badge badge-danger">Locked</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                    Needs: {item.missingPrerequisites.map((p) => p.title).join(', ')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'collaboration' && (
        <div className="grid-2">
          <div className="card" style={{ display: 'grid', gap: '0.85rem', alignContent: 'start' }}>
            <div className="row"><Upload size={16} color="var(--primary)" /><h3 style={{ margin: 0 }}>Resources ({resources.length})</h3></div>
            {resources.map((r) => (
              <div className="card between" key={r._id} style={{ padding: '0.65rem 0.85rem' }}>
                <span style={{ fontSize: '0.88rem' }}>{r.originalName} ({Math.round(r.size / 1024)} KB)</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownload(r)}>
                  <Download size={14} /> Download
                </button>
              </div>
            ))}
            {['editor', 'owner'].includes(mapData?.effectiveRole) && (
              <form onSubmit={handleUpload} className="row">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={!uploadFile}>Upload</button>
              </form>
            )}

            <div className="row" style={{ marginTop: '0.5rem' }}>
              <History size={16} color="var(--accent)" />
              <h3 style={{ margin: 0 }}>Version Snapshots ({versions.length})</h3>
            </div>
            {['editor', 'owner'].includes(mapData?.effectiveRole) && (
              <div className="row">
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="Version summary..."
                  value={versionSummary}
                  onChange={(e) => setVersionSummary(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await api.post(`/versions/${mindMapId}`, { changeSummary: versionSummary || 'Snapshot' });
                    setVersionSummary('');
                    notify('Version snapshot saved', 'success');
                    loadWorkspace();
                  }}
                >
                  Save Version
                </button>
              </div>
            )}
            {versions.map((v) => (
              <div className="card between" key={v._id} style={{ padding: '0.65rem 0.85rem' }}>
                <span style={{ fontSize: '0.86rem' }}>v{v.versionNumber} — {v.changeSummary}</span>
              </div>
            ))}
          </div>

          <div className="card" style={{ display: 'grid', gap: '0.85rem', alignContent: 'start' }}>
            <div className="row"><Users size={16} color="var(--blue)" /><h3 style={{ margin: 0 }}>Collaborators ({collaborators.length})</h3></div>
            {collaborators.map((c) => (
              <div className="card between" key={c.userId?._id || c.userId} style={{ padding: '0.65rem 0.85rem' }}>
                <span style={{ fontSize: '0.88rem' }}>{c.userId?.email || c.userId}</span>
                <span className="badge">{c.role}</span>
              </div>
            ))}
            {mapData?.effectiveRole === 'owner' && (
              <div className="row">
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="Collaborator email..."
                  value={collabEmail}
                  onChange={(e) => setCollabEmail(e.target.value)}
                />
                <select
                  className="select"
                  style={{ width: 110 }}
                  value={collabRole}
                  onChange={(e) => setCollabRole(e.target.value)}
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={async () => {
                    try {
                      await api.post(`/collaboration/${mindMapId}/collaborators`, {
                        email: collabEmail,
                        role: collabRole,
                      });
                      setCollabEmail('');
                      notify('Collaborator added', 'success');
                      loadWorkspace();
                    } catch (err) {
                      notify(getErrorMessage(err), 'error');
                    }
                  }}
                >
                  Share
                </button>
              </div>
            )}

            <div className="row" style={{ marginTop: '0.5rem' }}>
              <MessageSquare size={16} color="var(--success)" />
              <h3 style={{ margin: 0 }}>Comments ({comments.length})</h3>
            </div>
            <div className="row">
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  if (!commentText.trim()) return;
                  await api.post('/comments', { mindMapId, content: commentText });
                  setCommentText('');
                  loadWorkspace();
                }}
              >
                Post
              </button>
            </div>
            {comments.map((cm) => (
              <div className="card" key={cm._id} style={{ padding: '0.65rem 0.85rem', fontSize: '0.88rem' }}>
                <strong>{cm.userId?.name || 'User'}</strong>: {cm.content}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
