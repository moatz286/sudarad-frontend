import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Plus, Pencil, Trash2, Eye, X } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { KbArticle } from '../../../api/support';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

const CATEGORIES = ['GETTING_STARTED', 'UPLOAD_METHODS', 'SCANNER_CONFIG', 'STUDY_REQUESTS', 'VIEWER', 'TROUBLESHOOTING', 'BILLING'];

const emptyArticle = (): Partial<KbArticle> => ({
  slug: '', title: '', titleAr: '', content: '', contentAr: '', category: CATEGORIES[0], tags: [], order: 0, published: false,
});

const KnowledgeBaseManager: React.FC = () => {
  const [articles, setArticles] = useState<KbArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<KbArticle> | null>(null);
  const [tagsInput, setTagsInput] = useState('');

  const load = () => {
    setLoading(true);
    supportApi.listKbArticles().then(setArticles).finally(() => setLoading(false));
  };

  // Mount-only fetch — skips load()'s setLoading(true) since `loading`
  // already starts true; load() itself stays as the reusable manual-refresh
  // handler (used by save/delete below), where that call is not redundant.
  useEffect(() => {
    supportApi.listKbArticles().then(setArticles).finally(() => setLoading(false));
  }, []);

  const grouped = CATEGORIES.map((c) => ({ category: c, items: articles.filter((a) => a.category === c) }));

  const startNew = () => { setEditing(emptyArticle()); setTagsInput(''); };
  const startEdit = (a: KbArticle) => { setEditing(a); setTagsInput(a.tags.join(', ')); };

  const save = async () => {
    if (!editing) return;
    const payload = { ...editing, tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean) };
    if (editing.id) {
      await supportApi.updateKbArticle(editing.id, payload);
    } else {
      await supportApi.createKbArticle(payload);
    }
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    await supportApi.deleteKbArticle(id);
    load();
  };

  if (editing) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 max-w-4xl">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-secondary-900">{editing.id ? 'Edit article' : 'New article'}</h1>
          <Button variant="secondary" onClick={() => setEditing(null)} className="p-2"><X size={16} /></Button>
        </div>

        <div className="card p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <input placeholder="Slug" value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
          <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </select>
          <input placeholder="Title (English)" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
          <input placeholder="Title (Arabic)" value={editing.titleAr ?? ''} onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })} dir="rtl" className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
          <input placeholder="Tags (comma separated)" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
          <input type="number" placeholder="Order" value={editing.order ?? 0} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })} className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-4">
            <p className="text-xs text-secondary-500 mb-2">Content (Markdown, English)</p>
            <textarea rows={14} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm font-mono" />
          </div>
          <div className="card p-4">
            <p className="text-xs text-secondary-500 mb-2">Content (Markdown, Arabic)</p>
            <textarea rows={14} dir="rtl" value={editing.contentAr ?? ''} onChange={(e) => setEditing({ ...editing, contentAr: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm font-mono" />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-secondary-400">
            <input type="checkbox" checked={!!editing.published} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} />
            Published
          </label>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing({ ...editing, published: false })} >Save as draft</Button>
            <Button variant="primary" onClick={save} >Save</Button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
          <BookOpen size={22} className="text-blue-500" /> Knowledge Base
        </h1>
        <Button variant="primary" onClick={startNew} className="flex items-center gap-2"><Plus size={16} /> New Article</Button>
      </div>

      {loading && <p className="text-secondary-500">Loading…</p>}

      {!loading && grouped.map(({ category, items }) => items.length > 0 && (
        <div key={category} className="space-y-3">
          <h2 className="text-sm font-semibold text-secondary-400 uppercase tracking-wide">{category.replace(/_/g, ' ')} ({items.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((a) => {
              const total = a.helpful + a.notHelpful;
              const ratio = total > 0 ? Math.round((a.helpful / total) * 100) : null;
              return (
                <div key={a.id} className="card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-secondary-100 text-sm">{a.title}</p>
                    <span className={cn('badge-info shrink-0', a.published ? 'badge-success' : 'badge-warning')}>
                      {a.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-secondary-500">
                    <span className="flex items-center gap-1"><Eye size={12} /> {a.viewCount}</span>
                    {ratio !== null && <span>{ratio}% helpful</span>}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button variant="secondary" onClick={() => startEdit(a)} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs"><Pencil size={12} /> Edit</Button>
                    <Button variant="secondary" onClick={() => remove(a.id)} className="flex items-center justify-center py-1.5 px-2 text-xs text-rose-400"><Trash2 size={12} /></Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </motion.div>
  );
};

export default KnowledgeBaseManager;
