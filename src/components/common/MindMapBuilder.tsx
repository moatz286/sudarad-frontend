import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, ChevronDown, ChevronRight, Info, X, Upload } from 'lucide-react';
import api from '../../api/axios';
import Button from './Button';

export interface MindMapNode {
  id: string;
  label: string;
  info?: string;
  imageUrl?: string;
  children: MindMapNode[];
}

const uid = () => Math.random().toString(36).slice(2, 9);

/** Depth-first search for a node by id in the mind-map tree. */
const findNode = (root: MindMapNode, id: string): MindMapNode | null => {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
};

/** Returns a new tree with the node matching `id` removed from wherever it sits (immutable — the mind-map tree is treated as persistent data). */
const deleteNode = (root: MindMapNode, id: string): MindMapNode => ({
  ...root,
  children: root.children
    .filter(c => c.id !== id)
    .map(c => deleteNode(c, id)),
});

/** Returns a new tree with the node matching `id` shallow-merged with `updates`, immutably. */
const updateNode = (root: MindMapNode, id: string, updates: Partial<MindMapNode>): MindMapNode => {
  if (root.id === id) return { ...root, ...updates };
  return { ...root, children: root.children.map(c => updateNode(c, id, updates)) };
};

/** Returns a new tree with `newNode` appended as a child of the node matching `parentId`, immutably. */
const addChildNode = (root: MindMapNode, parentId: string, newNode: MindMapNode): MindMapNode => {
  if (root.id === parentId) return { ...root, children: [...root.children, newNode] };
  return { ...root, children: root.children.map(c => addChildNode(c, parentId, newNode)) };
};

interface NodeRowProps {
  node: MindMapNode;
  depth: number;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onEdit: (node: MindMapNode) => void;
  onDelete: (id: string) => void;
  onAddChild: (parentId: string) => void;
  isRoot: boolean;
}

const NodeRow: React.FC<NodeRowProps> = ({ node, depth, expanded, onToggle, onEdit, onDelete, onAddChild, isRoot }) => {
  const isExpanded = expanded.has(node.id);
  const hasChildren = node.children.length > 0;

  return (
    <div>
      <motion.div
        layout
        className={`flex items-center gap-2 py-2 px-3 rounded-lg group hover:bg-slate-50 cursor-pointer transition-colors`}
        style={{ paddingLeft: `${depth * 20 + 12}px` }}
      >
        <Button
          variant="ghost"
          onClick={() => onToggle(node.id)}
          className={`w-5 h-5 p-0 text-slate-400 shrink-0 hover:bg-transparent ${!hasChildren && 'invisible'}`}
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </Button>

        <div
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${depth === 0 ? 'bg-blue-500' : depth === 1 ? 'bg-violet-400' : 'bg-emerald-400'}`}
        />

        {node.imageUrl && (
          <img src={node.imageUrl} alt="" className="w-7 h-7 rounded object-cover border border-slate-200 shrink-0" />
        )}

        <span className="flex-1 text-sm text-slate-800 font-medium truncate" onClick={() => onEdit(node)}>
          {node.label}
        </span>

        {node.info && (
          <span title={node.info}>
            <Info size={13} className="text-slate-400 shrink-0" />
          </span>
        )}

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="ghost"
            icon
            size="xs"
            onClick={() => onAddChild(node.id)}
            className="rounded text-blue-500 hover:bg-blue-50"
            title="Add child node"
          >
            <Plus size={13} />
          </Button>
          {!isRoot && (
            <Button
              variant="ghost"
              icon
              size="xs"
              onClick={() => onDelete(node.id)}
              className="rounded text-red-400 hover:bg-red-50"
              title="Delete node"
            >
              <Trash2 size={13} />
            </Button>
          )}
        </div>
      </motion.div>

      <AnimatePresence initial={false}>
        {isExpanded && node.children.map(child => (
          <motion.div
            key={child.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
          >
            <NodeRow
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
              onAddChild={onAddChild}
              isRoot={false}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

interface NodeEditModalProps {
  node: MindMapNode;
  root: MindMapNode;
  onSave: (updates: Partial<MindMapNode>) => void;
  onClose: () => void;
}

const NodeEditModal: React.FC<NodeEditModalProps> = ({ node, onSave, onClose }) => {
  const [label, setLabel] = useState(node.label);
  const [info, setInfo] = useState(node.info ?? '');
  const [imageUrl, setImageUrl] = useState(node.imageUrl ?? '');
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/upload/library-image', form);
      const url = res.data?.url ?? res.data?.data?.url;
      if (url) setImageUrl(url);
    } catch {
      // fallback — use local object URL for preview
      setImageUrl(URL.createObjectURL(file));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-800">Edit Node</h3>
          <Button variant="link" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </Button>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Label <span className="text-red-400">*</span></label>
          <input
            value={label}
            onChange={e => setLabel(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/30"
            placeholder="Node label…"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Info / Description</label>
          <textarea
            value={info}
            onChange={e => setInfo(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400/30"
            placeholder="Additional explanation or notes…"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Image</label>
          <div className="flex items-center gap-3">
            {imageUrl ? (
              <div className="relative">
                <img src={imageUrl} alt="node" className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
                <Button
                  variant="ghost"
                  onClick={() => setImageUrl('')}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 p-0 rounded-full bg-red-500 text-white"
                >
                  <X size={10} />
                </Button>
              </div>
            ) : (
              <label className="w-16 h-16 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors">
                {uploading ? (
                  <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Upload size={16} className="text-slate-400" />
                    <span className="text-[10px] text-slate-400 mt-1">Upload</span>
                  </>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
            )}
            <div className="flex-1">
              <input
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400/30"
                placeholder="Or paste image URL…"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button variant="ghost" onClick={onClose} className="flex-1 border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">
            Cancel
          </Button>
          <Button
            variant="ghost"
            onClick={() => { onSave({ label, info: info || undefined, imageUrl: imageUrl || undefined }); onClose(); }}
            disabled={!label.trim()}
            className="flex-1 bg-blue-600 text-white hover:bg-blue-500"
          >
            Save Node
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

interface MindMapBuilderProps {
  value: MindMapNode;
  onChange: (node: MindMapNode) => void;
}

/**
 * Admin editor for a {@link MindMapNode} tree (the teaching-library mind map
 * content): expandable node list with add/edit/delete, each node carrying a
 * label, optional info text, and an optional image uploaded through the
 * same `/upload/library-image` endpoint as {@link ImageUploadField}.
 */
const MindMapBuilder: React.FC<MindMapBuilderProps> = ({ value, onChange }) => {
  const [expanded, setExpanded] = useState<Set<string>>(new Set([value.id]));
  const [editingNode, setEditingNode] = useState<MindMapNode | null>(null);
  const [addingChildOf, setAddingChildOf] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');

  const toggle = useCallback((id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleDelete = (id: string) => onChange(deleteNode(value, id));

  const handleSaveEdit = (updates: Partial<MindMapNode>) => {
    if (!editingNode) return;
    onChange(updateNode(value, editingNode.id, updates));
  };

  const handleAddChild = (parentId: string) => {
    setAddingChildOf(parentId);
    setNewLabel('');
    setExpanded(prev => new Set([...prev, parentId]));
  };

  const confirmAddChild = () => {
    if (!addingChildOf || !newLabel.trim()) return;
    const newNode: MindMapNode = { id: uid(), label: newLabel.trim(), children: [] };
    onChange(addChildNode(value, addingChildOf, newNode));
    setExpanded(prev => new Set([...prev, addingChildOf!]));
    setAddingChildOf(null);
    setNewLabel('');
  };

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Mind Map Tree</span>
        <Button
          variant="link"
          onClick={() => handleAddChild(value.id)}
          className="gap-1.5 text-xs text-blue-600 hover:text-blue-400 font-medium"
        >
          <Plus size={13} /> Add Branch
        </Button>
      </div>

      <div className="p-2 min-h-[200px] max-h-[400px] overflow-y-auto">
        <NodeRow
          node={value}
          depth={0}
          expanded={expanded}
          onToggle={toggle}
          onEdit={setEditingNode}
          onDelete={handleDelete}
          onAddChild={handleAddChild}
          isRoot
        />
      </div>

      <AnimatePresence>
        {addingChildOf && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="border-t border-slate-200 bg-blue-50 px-4 py-3 flex items-center gap-3"
          >
            <Plus size={14} className="text-blue-500 shrink-0" />
            <input
              autoFocus
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') confirmAddChild(); if (e.key === 'Escape') setAddingChildOf(null); }}
              className="flex-1 px-3 py-1.5 rounded-lg border border-blue-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/30"
              placeholder={`New child of "${findNode(value, addingChildOf)?.label ?? '…'}"`}
            />
            <Button variant="ghost" size="xs" onClick={confirmAddChild} disabled={!newLabel.trim()} className="rounded-lg bg-blue-600 text-white hover:bg-blue-500">Add</Button>
            <Button variant="ghost" size="xs" onClick={() => setAddingChildOf(null)} className="rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100">Cancel</Button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingNode && (
          <NodeEditModal
            node={editingNode}
            root={value}
            onSave={handleSaveEdit}
            onClose={() => setEditingNode(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default MindMapBuilder;
