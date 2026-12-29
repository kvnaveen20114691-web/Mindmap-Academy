import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import {
  Plus,
  GitFork,
  Trash2,
  Download,
  Maximize2,
  Minimize2,
  Save,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from './ui/ToastProvider';

const NODE_COLORS = [
  { label: 'Default', value: '' },
  { label: 'Indigo', value: '#4f46e5' },
  { label: 'Blue', value: '#2563eb' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Amber', value: '#d97706' },
  { label: 'Rose', value: '#e11d48' },
  { label: 'Violet', value: '#7c3aed' },
];

export default function InteractiveMindMap({
  mindMapId,
  nodes: apiNodes,
  connections: apiConnections,
  completedSet,
  recommendations,
  canEdit,
  onToggleComplete,
  onRefresh,
  onError,
}) {
  const { notify, confirm } = useToast();
  const canvasWrapperRef = useRef(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Quick-add & edit states
  const [newNodeTitle, setNewNodeTitle] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editColor, setEditColor] = useState('');
  const [savingNode, setSavingNode] = useState(false);

  const readySet = useMemo(
    () => new Set((recommendations?.recommendedNext || []).map((r) => r.node._id)),
    [recommendations]
  );

  const selectedNode = useMemo(
    () => apiNodes.find((n) => n._id === selectedNodeId) || null,
    [apiNodes, selectedNodeId]
  );

  useEffect(() => {
    if (selectedNode) {
      setEditTitle(selectedNode.title || '');
      setEditColor(selectedNode.color || '');
    }
  }, [selectedNode]);

  const initialFlowNodes = useMemo(() => {
    return apiNodes.map((n, index) => {
      let status = 'locked';
      if (completedSet.has(n._id)) status = 'completed';
      else if (readySet.has(n._id)) status = 'ready';

      const defaultStyle =
        status === 'completed'
          ? { background: '#065f46', border: '2px solid #10b981', color: '#ecfdf5' }
          : status === 'ready'
          ? { background: '#1e3a8a', border: '2px solid #3b82f6', color: '#eff6ff' }
          : { background: '#1e293b', border: '2px solid #64748b', color: '#f8fafc' };

      const customStyle = n.color
        ? {
            background: n.color,
            border: selectedNodeId === n._id ? '3px solid #f8fafc' : '2px solid rgba(255,255,255,0.35)',
            color: '#ffffff',
          }
        : {
            ...defaultStyle,
            border: selectedNodeId === n._id ? '3px solid #a5b4fc' : defaultStyle.border,
          };

      const pos =
        n.position && (n.position.x !== 0 || n.position.y !== 0)
          ? n.position
          : { x: 100 + (index % 4) * 230, y: 70 + Math.floor(index / 4) * 140 };

      return {
        id: n._id,
        position: pos,
        data: {
          label: `${n.title}\n(${n.difficulty} • ${status})`,
        },
        style: {
          ...customStyle,
          borderRadius: 12,
          padding: '10px 14px',
          fontSize: '0.85rem',
          fontWeight: 600,
          whiteSpace: 'pre-line',
          textAlign: 'center',
          minWidth: 170,
          boxShadow: '0 8px 20px rgba(2, 6, 23, 0.35)',
        },
      };
    });
  }, [apiNodes, completedSet, readySet, selectedNodeId]);

  const initialFlowEdges = useMemo(() => {
    return apiConnections.map((c) => ({
      id: c._id,
      source: c.sourceNodeId,
      target: c.targetNodeId,
      label: c.relationshipType,
      animated: c.relationshipType === 'prerequisite',
      style: {
        stroke: c.relationshipType === 'prerequisite' ? '#6366f1' : '#94a3b8',
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: c.relationshipType === 'prerequisite' ? '#6366f1' : '#94a3b8',
      },
    }));
  }, [apiConnections]);

  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState(initialFlowNodes);
  const [flowEdges, setFlowEdges, onEdgesChange] = useEdgesState(initialFlowEdges);

  useEffect(() => { setFlowNodes(initialFlowNodes); }, [initialFlowNodes, setFlowNodes]);
  useEffect(() => { setFlowEdges(initialFlowEdges); }, [initialFlowEdges, setFlowEdges]);

  const handleNodeDragStop = async (_event, node) => {
    if (!canEdit) return;
    try {
      await api.put(`/nodes/${node.id}`, {
        position: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
      });
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleConnect = async (params) => {
    if (!canEdit) {
      onError('Editor or Owner permission is required to connect nodes.');
      return;
    }
    try {
      await api.post('/connections', {
        mindMapId,
        sourceNodeId: params.source,
        targetNodeId: params.target,
        relationshipType: 'prerequisite',
      });
      notify('Connected concepts', 'success');
      await onRefresh();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const createNodeAt = async (mode) => {
    const title = newNodeTitle.trim() || (mode === 'central' ? 'Central Topic' : mode === 'child' ? 'Child Concept' : 'Sibling Concept');
    setSavingNode(true);
    try {
      let position = { x: 240, y: 120 };
      if (selectedNode?.position) {
        if (mode === 'child') {
          position = { x: selectedNode.position.x + 40, y: selectedNode.position.y + 150 };
        } else if (mode === 'sibling') {
          position = { x: selectedNode.position.x + 240, y: selectedNode.position.y };
        }
      } else if (apiNodes.length > 0) {
        position = { x: 120 + (apiNodes.length % 4) * 220, y: 100 + Math.floor(apiNodes.length / 4) * 140 };
      }

      const res = await api.post('/nodes', {
        mindMapId,
        title,
        difficulty: 'beginner',
        position,
        color: mode === 'central' ? '#4f46e5' : '',
      });
      const createdId = res.data.data.node._id;

      if (mode === 'child' && selectedNode) {
        await api.post('/connections', {
          mindMapId,
          sourceNodeId: selectedNode._id,
          targetNodeId: createdId,
          relationshipType: 'prerequisite',
        });
      }

      setNewNodeTitle('');
      setSelectedNodeId(createdId);
      notify(`Added "${title}"`, 'success');
      await onRefresh();
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setSavingNode(false);
    }
  };

  const handleSaveNodeChanges = async (e) => {
    e.preventDefault();
    if (!selectedNode || !canEdit) return;
    setSavingNode(true);
    try {
      await api.put(`/nodes/${selectedNode._id}`, {
        title: editTitle.trim(),
        color: editColor,
      });
      notify('Node updated', 'success');
      await onRefresh();
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setSavingNode(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedNode || !canEdit) return;
    const ok = await confirm(
      'Delete Concept Node',
      `Remove "${selectedNode.title}" and all its connected edges?`,
      'Delete Node'
    );
    if (!ok) return;
    try {
      await api.delete(`/nodes/${selectedNode._id}`);
      setSelectedNodeId(null);
      notify('Node deleted', 'success');
      await onRefresh();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleExportPng = async () => {
    if (!canvasWrapperRef.current) return;
    try {
      const dataUrl = await toPng(canvasWrapperRef.current, {
        backgroundColor: '#080c17',
        pixelRatio: 2,
      });
      const a = document.createElement('a');
      a.download = `mindmap-${mindMapId}.png`;
      a.href = dataUrl;
      a.click();
      notify('Exported mind map as PNG', 'success');
    } catch (err) {
      notify('Could not export PNG: ' + err.message, 'error');
    }
  };

  const handleExportPdf = () => {
    window.print();
  };

  const handleSaveSnapshot = async () => {
    try {
      await api.post(`/versions/${mindMapId}`, { changeSummary: 'Saved from Visual Editor' });
      notify('Mind map version snapshot saved!', 'success');
      await onRefresh();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const toggleFullscreen = async () => {
    if (!canvasWrapperRef.current) return;
    if (!document.fullscreenElement) {
      await canvasWrapperRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div className="card" style={{ display: 'grid', gap: '0.9rem' }}>
      {/* Miro-style Toolbar */}
      <div className="between">
        <div className="row">
          {canEdit && (
            <>
              <input
                className="input"
                style={{ width: 210 }}
                placeholder="New node title..."
                value={newNodeTitle}
                onChange={(e) => setNewNodeTitle(e.target.value)}
              />
              {apiNodes.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={savingNode}
                  onClick={() => createNodeAt('central')}
                >
                  <Plus size={14} /> Central Topic
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={savingNode || !selectedNode}
                    title={selectedNode ? `Add child under ${selectedNode.title}` : 'Select a node first'}
                    onClick={() => createNodeAt('child')}
                  >
                    <GitFork size={14} /> Add Child
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={savingNode}
                    onClick={() => createNodeAt('sibling')}
                  >
                    <Plus size={14} /> Add Sibling
                  </button>
                </>
              )}
            </>
          )}
        </div>

        <div className="row">
          {canEdit && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSaveSnapshot}>
              <Save size={14} /> Save Snapshot
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPng}>
            <Download size={14} /> PNG
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPdf}>
            <Printer size={14} /> PDF
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={toggleFullscreen}>
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        ref={canvasWrapperRef}
        style={{
          width: '100%',
          height: isFullscreen ? '88vh' : 500,
          border: '1px solid var(--border-strong)',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#080c17',
        }}
      >
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={handleNodeDragStop}
          onConnect={handleConnect}
          onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
          fitView
        >
          <Background color="#1e293b" gap={18} />
          <Controls />
          <MiniMap nodeColor="#6366f1" maskColor="rgba(8, 12, 23, 0.75)" />
        </ReactFlow>
      </div>

      {/* Selected Node Inspector */}
      {selectedNode ? (
        <form onSubmit={handleSaveNodeChanges} className="card" style={{ padding: '0.9rem' }}>
          <div className="between" style={{ gap: '0.85rem' }}>
            <div className="row" style={{ flex: 1 }}>
              {canEdit ? (
                <>
                  <input
                    className="input"
                    style={{ width: 220 }}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                  />
                  <div className="row" style={{ gap: '0.35rem' }}>
                    {NODE_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={c.label}
                        onClick={() => setEditColor(c.value)}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          border: editColor === c.value ? '2px solid #fff' : '1px solid var(--border-strong)',
                          background: c.value || '#334155',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingNode}>
                    Save Node
                  </button>
                </>
              ) : (
                <strong>{selectedNode.title}</strong>
              )}
            </div>

            <div className="row">
              <button
                type="button"
                className={`btn btn-sm ${completedSet.has(selectedNode._id) ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => onToggleComplete(selectedNode._id)}
              >
                <CheckCircle2 size={14} />
                {completedSet.has(selectedNode._id) ? 'Completed' : 'Mark Complete'}
              </button>
              {canEdit && (
                <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteSelected}>
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>
          </div>
        </form>
      ) : (
        <div className="muted" style={{ fontSize: '0.82rem' }}>
          Tip: Click any node to edit its text/color, add a child concept, mark it complete, or drag from handle to handle to connect prerequisites.
        </div>
      )}
    </div>
  );
}
