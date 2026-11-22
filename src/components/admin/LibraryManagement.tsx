import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, BookOpen, HelpCircle, Brain, Eye, X as XIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { libraryApi } from '../../api/library';
import type { LibraryPost, LibraryQuestion, LibraryMindMap, LibraryPostInput, LibraryQuestionInput, LibraryMindMapInput } from '../../api/library';
import { toast } from 'react-toastify';
import Button from '../common/Button';
import MindMapBuilder, { type MindMapNode } from '../common/MindMapBuilder';
import MindMapViewer from '../common/MindMapViewer';
import MindMapCasesPanel from './MindMapCasesPanel';

type Tab = 'posts' | 'questions' | 'mindmaps';

// ── Posts ─────────────────────────────────────────────────────────

import api from '../../api/axios';

/** Uploads an image (via `/upload/library-image`) and reports its resulting URL, or lets the URL be typed/pasted directly — used for post/mind-map cover images in the library admin forms. */
const ImageUploadField: React.FC<{ value: string; onChange: (url: string) => void; label?: string }> = ({ value, onChange, label }) => {
  const { t } = useTranslation('admin');
  const [uploading, setUploading] = useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const resolvedLabel = label ?? t('libraryManagement.imageUpload.label');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/upload/library-image', form);
      const url = res.data?.data?.url ?? res.data?.url;
      if (url) onChange(url);
    } catch {
      toast.error(t('libraryManagement.imageUpload.uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{resolvedLabel}</label>
      <div className="flex items-center gap-3">
        {value ? (
          <div className="relative shrink-0">
            <img src={value} alt={t('libraryManagement.imageUpload.previewAlt')} className="w-16 h-16 object-cover rounded-xl border border-slate-200" />
            <Button type="button" variant="ghost" onClick={() => onChange('')} className="absolute -top-1.5 -end-1.5 w-5 h-5 rounded-full bg-red-500 text-white p-0 text-xs">✕</Button>
          </div>
        ) : (
          <label className="w-16 h-16 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors shrink-0">
            {uploading ? <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" /> : <span className="text-slate-400 text-xs text-center">{t('libraryManagement.imageUpload.uploadLabel')}</span>}
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          </label>
        )}
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={t('libraryManagement.imageUpload.urlPlaceholder')}
          className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
        />
      </div>
    </div>
  );
};

const PostModal: React.FC<{
  post: Partial<LibraryPost> | null;
  onClose: () => void;
  onSave: (data: LibraryPostInput) => Promise<void>;
}> = ({ post, onClose, onSave }) => {
  const { t } = useTranslation(['admin', 'common']);
  const [form, setForm] = useState({
    title: post?.title ?? '',
    content: post?.content ?? '',
    imageUrl: post?.imageUrl ?? '',
    category: post?.category ?? '',
    tags: post?.tags?.join(', ') ?? '',
    isPinned: post?.isPinned ?? false,
    isPublished: post?.isPublished ?? true,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...form,
        tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        imageUrl: form.imageUrl || undefined,
        category: form.category || undefined,
      });
      onClose();
    } catch {
      toast.error(t('admin:libraryManagement.postModal.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800 text-lg">{post?.id ? t('admin:libraryManagement.postModal.editTitle') : t('admin:libraryManagement.postModal.newTitle')}</h2>
          <Button variant="link" onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl">✕</Button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.postModal.titleLabel')}</label>
            <input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.postModal.contentLabel')}</label>
            <textarea required rows={8} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-y" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.postModal.categoryLabel')}</label>
              <input value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                placeholder={t('admin:libraryManagement.postModal.categoryPlaceholder')} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.postModal.tagsLabel')}</label>
              <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                placeholder={t('admin:libraryManagement.postModal.tagsPlaceholder')} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
          </div>
          <ImageUploadField value={form.imageUrl} onChange={url => setForm(f => ({ ...f, imageUrl: url }))} />
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.isPinned} onChange={e => setForm(f => ({ ...f, isPinned: e.target.checked }))} className="rounded" />
              {t('admin:libraryManagement.postModal.pinToTop')}
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.isPublished} onChange={e => setForm(f => ({ ...f, isPublished: e.target.checked }))} className="rounded" />
              {t('admin:libraryManagement.postModal.published')}
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="link" onClick={onClose} className="text-sm text-slate-600 hover:text-slate-800">{t('common:actions.cancel')}</Button>
            <Button type="submit" variant="primary" disabled={saving} className="px-5 py-2 text-sm">
              {saving ? t('admin:libraryManagement.saving') : t('common:actions.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Questions ─────────────────────────────────────────────────────

interface QuestionFormOption { text: string; isCorrect: boolean }

const QuestionModal: React.FC<{
  question: Partial<LibraryQuestion> | null;
  onClose: () => void;
  onSave: (data: LibraryQuestionInput) => Promise<void>;
}> = ({ question, onClose, onSave }) => {
  const { t } = useTranslation(['admin', 'common']);
  const [form, setForm] = useState({
    question: question?.question ?? '',
    explanation: question?.explanation ?? '',
    imageUrl: question?.imageUrl ?? '',
    category: question?.category ?? 'FRCR',
    difficulty: question?.difficulty ?? 'MEDIUM',
    tags: question?.tags?.join(', ') ?? '',
    isPremium: question?.isPremium ?? true,
  });
  const [options, setOptions] = useState<QuestionFormOption[]>(
    question?.options?.map(o => ({ text: o.text, isCorrect: o.isCorrect })) ?? [
      { text: '', isCorrect: true },
      { text: '', isCorrect: false },
    ]
  );
  const [saving, setSaving] = useState(false);
  const [optionsError, setOptionsError] = useState('');

  const filledOptions = options.filter(o => o.text.trim());

  const addOption = () => {
    if (options.length >= 6) return;
    setOptions(opts => [...opts, { text: '', isCorrect: false }]);
  };

  const removeOption = (i: number) => {
    if (options.length <= 2) return; // minimum 2
    setOptions(opts => {
      const next = opts.filter((_, j) => j !== i);
      // if removed option was correct, mark first as correct
      if (opts[i].isCorrect) next[0].isCorrect = true;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filledOptions.length < 2) {
      setOptionsError(t('admin:libraryManagement.questionModal.optionsMinError'));
      return;
    }
    setOptionsError('');
    if (!options.some(o => o.isCorrect && o.text.trim())) { toast.error(t('admin:libraryManagement.questionModal.correctAnswerRequired')); return; }
    setSaving(true);
    try {
      await onSave({
        ...form,
        tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        imageUrl: form.imageUrl || undefined,
        options: options.filter(o => o.text.trim()).map((o, i) => ({ ...o, order: i })),
      });
      onClose();
    } catch {
      toast.error(t('admin:libraryManagement.questionModal.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800 text-lg">{question?.id ? t('admin:libraryManagement.questionModal.editTitle') : t('admin:libraryManagement.questionModal.newTitle')}</h2>
          <Button variant="link" onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl">✕</Button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.questionModal.questionLabel')}</label>
            <textarea required rows={3} value={form.question} onChange={e => setForm(f => ({ ...f, question: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-none" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.questionModal.categoryLabel')}</label>
              {/* Category values are backend preset identifiers (FRCR, MD, ...) used for
                  content filtering elsewhere in the app; left untranslated deliberately. */}
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300">
                <option>FRCR</option><option>MD</option><option>General</option><option>Anatomy</option><option>Physics</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.questionModal.difficultyLabel')}</label>
              <select value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300">
                <option value="EASY">{t('admin:libraryManagement.difficultyLabels.EASY')}</option>
                <option value="MEDIUM">{t('admin:libraryManagement.difficultyLabels.MEDIUM')}</option>
                <option value="HARD">{t('admin:libraryManagement.difficultyLabels.HARD')}</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.isPremium} onChange={e => setForm(f => ({ ...f, isPremium: e.target.checked }))} className="rounded" />
                {t('admin:libraryManagement.questionModal.premium')}
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-slate-700">
                {t('admin:libraryManagement.questionModal.answerOptionsLabel')} <span className="text-rose-500">*</span>
                <span className="ms-1.5 text-xs font-normal text-slate-400">{t('admin:libraryManagement.questionModal.minMaxHint')}</span>
              </label>
              <span className={`text-xs font-medium ${filledOptions.length >= 2 ? 'text-emerald-600' : 'text-rose-500'}`}>
                {t('admin:libraryManagement.questionModal.filledCount', { count: filledOptions.length })}
              </span>
            </div>
            <div className="space-y-2">
              {options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correct"
                    checked={opt.isCorrect}
                    onChange={() => setOptions(opts => opts.map((o, j) => ({ ...o, isCorrect: j === i })))}
                    className="shrink-0 accent-blue-600"
                    title={t('admin:libraryManagement.questionModal.markCorrect')}
                  />
                  <span className="shrink-0 w-6 text-center text-xs font-bold text-slate-400">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <input
                    value={opt.text}
                    onChange={e => {
                      setOptions(opts => opts.map((o, j) => j === i ? { ...o, text: e.target.value } : o));
                      if (optionsError) setOptionsError('');
                    }}
                    placeholder={t('admin:libraryManagement.questionModal.optionPlaceholder', {
                      letter: String.fromCharCode(65 + i),
                      context: i < 2 ? 'required' : undefined,
                    })}
                    className={`flex-1 border rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 ${
                      i < 2 && !opt.text.trim() ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'
                    }`}
                  />
                  {opt.isCorrect && opt.text.trim() && (
                    <span className="shrink-0 text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">✓ {t('admin:libraryManagement.questionModal.correctBadge')}</span>
                  )}
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => removeOption(i)}
                    disabled={options.length <= 2}
                    className="shrink-0 text-slate-300 hover:text-rose-500 disabled:opacity-30"
                    title={t('admin:libraryManagement.questionModal.removeOption')}
                  >
                    <XIcon size={14} />
                  </Button>
                </div>
              ))}
            </div>
            {optionsError && (
              <p className="text-xs text-rose-600 font-medium mt-1.5">{optionsError}</p>
            )}
            <div className="flex items-center justify-between mt-2">
              <p className="text-xs text-slate-400">{t('admin:libraryManagement.questionModal.radioHint')}</p>
              {options.length < 6 && (
                <Button
                  type="button"
                  variant="link"
                  onClick={addOption}
                  className="gap-1 text-xs text-blue-600 hover:text-blue-400 font-medium"
                >
                  <Plus size={12} /> {t('admin:libraryManagement.questionModal.addOption')}
                </Button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.questionModal.explanationLabel')}</label>
            <textarea rows={3} value={form.explanation} onChange={e => setForm(f => ({ ...f, explanation: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-none" />
          </div>
          <ImageUploadField value={form.imageUrl} onChange={url => setForm(f => ({ ...f, imageUrl: url }))} />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.questionModal.tagsLabel')}</label>
              <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                placeholder={t('admin:libraryManagement.questionModal.tagsPlaceholder')} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="link" onClick={onClose} className="text-sm text-slate-600 hover:text-slate-800">{t('common:actions.cancel')}</Button>
            <Button type="submit" variant="primary" disabled={saving} className="px-5 py-2 text-sm">
              {saving ? t('admin:libraryManagement.saving') : t('common:actions.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Mind Maps ─────────────────────────────────────────────────────

const getDefaultMindMap = (t: (key: string) => string): MindMapNode => ({
  id: 'root',
  label: t('admin:libraryManagement.mindMapModal.rootTopic'),
  children: [
    { id: 'b1', label: t('admin:libraryManagement.mindMapModal.branch1'), children: [] },
    { id: 'b2', label: t('admin:libraryManagement.mindMapModal.branch2'), children: [] },
  ],
});

const MindMapModal: React.FC<{
  mindmap: Partial<LibraryMindMap> | null;
  onClose: () => void;
  onSave: (data: LibraryMindMapInput) => Promise<void>;
}> = ({ mindmap, onClose, onSave }) => {
  const { t } = useTranslation(['admin', 'common']);
  const [form, setForm] = useState({
    title: mindmap?.title ?? '',
    description: mindmap?.description ?? '',
    category: mindmap?.category ?? '',
    coverUrl: mindmap?.coverUrl ?? '',
    isPremium: mindmap?.isPremium ?? true,
  });
  const [treeData, setTreeData] = useState<MindMapNode>(
    mindmap?.data ? (mindmap.data as unknown as MindMapNode) : getDefaultMindMap(t)
  );
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        title: form.title,
        description: form.description || undefined,
        category: form.category || undefined,
        coverUrl: form.coverUrl || undefined,
        isPremium: form.isPremium,
        data: treeData,
      });
      onClose();
    } catch {
      toast.error(t('admin:libraryManagement.mindMapModal.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  if (previewing) {
    return <MindMapViewer data={treeData} title={form.title || t('admin:libraryManagement.mindMapModal.previewFallbackTitle')} onClose={() => setPreviewing(false)} />;
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800 text-lg">{mindmap?.id ? t('admin:libraryManagement.mindMapModal.editTitle') : t('admin:libraryManagement.mindMapModal.newTitle')}</h2>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPreviewing(true)}
              className="gap-1.5 px-3 py-1.5 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100"
            >
              <Eye size={13} /> {t('admin:libraryManagement.mindMapModal.preview')}
            </Button>
            <Button variant="link" onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl">✕</Button>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.mindMapModal.titleLabel')}</label>
            <input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.mindMapModal.categoryLabel')}</label>
              <input value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                placeholder={t('admin:libraryManagement.mindMapModal.categoryPlaceholder')} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.mindMapModal.coverUrlLabel')}</label>
              <input value={form.coverUrl} onChange={e => setForm(f => ({ ...f, coverUrl: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin:libraryManagement.mindMapModal.descriptionLabel')}</label>
            <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">{t('admin:libraryManagement.mindMapModal.structureLabel')}</label>
            <MindMapBuilder value={treeData} onChange={setTreeData} />
          </div>
          {mindmap?.id && <MindMapCasesPanel mindMapId={mindmap.id} tree={treeData} />}
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.isPremium} onChange={e => setForm(f => ({ ...f, isPremium: e.target.checked }))} className="rounded" />
            {t('admin:libraryManagement.mindMapModal.premiumSubscription')}
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="link" onClick={onClose} className="text-sm text-slate-600 hover:text-slate-800">{t('common:actions.cancel')}</Button>
            <Button type="submit" variant="primary" disabled={saving} className="px-5 py-2 text-sm">
              {saving ? t('admin:libraryManagement.saving') : t('common:actions.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────

const LibraryManagement: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const [tab, setTab] = useState<Tab>('posts');
  const [posts, setPosts] = useState<LibraryPost[]>([]);
  const [questions, setQuestions] = useState<LibraryQuestion[]>([]);
  const [mindMaps, setMindMaps] = useState<LibraryMindMap[]>([]);
  const [loading, setLoading] = useState(true);

  const [postModal, setPostModal] = useState<Partial<LibraryPost> | null | false>(false);
  const [questionModal, setQuestionModal] = useState<Partial<LibraryQuestion> | null | false>(false);
  const [mindMapModal, setMindMapModal] = useState<Partial<LibraryMindMap> | null | false>(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, q, m] = await Promise.all([
        libraryApi.getPosts(),
        libraryApi.getQuestions(),
        libraryApi.getMindMaps(),
      ]);
      setPosts(Array.isArray(p) ? p : []);
      setQuestions(Array.isArray(q) ? q : []);
      setMindMaps(Array.isArray(m) ? m : []);
    } catch { toast.error(t('admin:libraryManagement.loadFailed')); }
    finally { setLoading(false); }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const handleDeletePost = async (id: string) => {
    if (!confirm(t('admin:libraryManagement.deleteConfirm.post'))) return;
    try { await libraryApi.deletePost(id); toast.success(t('admin:libraryManagement.deleteSuccess')); load(); } catch { toast.error(t('admin:libraryManagement.deleteFailed')); }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm(t('admin:libraryManagement.deleteConfirm.question'))) return;
    try { await libraryApi.deleteQuestion(id); toast.success(t('admin:libraryManagement.deleteSuccess')); load(); } catch { toast.error(t('admin:libraryManagement.deleteFailed')); }
  };

  const handleDeleteMindMap = async (id: string) => {
    if (!confirm(t('admin:libraryManagement.deleteConfirm.mindmap'))) return;
    try { await libraryApi.deleteMindMap(id); toast.success(t('admin:libraryManagement.deleteSuccess')); load(); } catch { toast.error(t('admin:libraryManagement.deleteFailed')); }
  };

  const tabs = [
    { id: 'posts' as Tab, label: t('admin:libraryManagement.tabs.posts'), icon: <BookOpen size={15} />, count: posts.length },
    { id: 'questions' as Tab, label: t('admin:libraryManagement.tabs.questions'), icon: <HelpCircle size={15} />, count: questions.length },
    { id: 'mindmaps' as Tab, label: t('admin:libraryManagement.tabs.mindmaps'), icon: <Brain size={15} />, count: mindMaps.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{t('admin:libraryManagement.header.title')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('admin:libraryManagement.header.subtitle')}</p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            if (tab === 'posts') setPostModal({});
            else if (tab === 'questions') setQuestionModal({});
            else setMindMapModal({});
          }}
          className="gap-2 text-sm"
        >
          <Plus size={16} />
          {t(`admin:libraryManagement.addButton.${tab}`)}
        </Button>
      </div>

      <div className="overflow-x-auto">
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        {tabs.map(tabItem => (
          <Button key={tabItem.id} variant="ghost" onClick={() => setTab(tabItem.id)}
            className={`gap-1.5 rounded-lg text-sm ${tab === tabItem.id ? 'bg-slate-100 text-slate-800 shadow-sm hover:bg-slate-100' : 'text-slate-500 hover:text-slate-700 hover:bg-transparent'}`}>
            {tabItem.icon} {tabItem.label}
            {tabItem.count > 0 && <span className="ms-0.5 px-1.5 py-0.5 text-xs bg-blue-100 text-blue-600 rounded-full">{tabItem.count}</span>}
          </Button>
        ))}
      </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
          {/* Posts */}
          {tab === 'posts' && (
            posts.length === 0 ? (
              <div className="p-12 text-center text-slate-400"><BookOpen size={36} className="mx-auto mb-3 opacity-40" /><p>{t('admin:libraryManagement.postsTable.empty')}</p></div>
            ) : (
              <>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                      <tr>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.postsTable.title')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.postsTable.category')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.postsTable.status')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.postsTable.pinned')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.postsTable.actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {posts.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-medium text-slate-800 max-w-xs truncate">{p.title}</td>
                          <td className="px-5 py-3 text-slate-500">{p.category ?? '—'}</td>
                          <td className="px-5 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.isPublished ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                              {p.isPublished ? t('admin:libraryManagement.postsTable.published') : t('admin:libraryManagement.postsTable.draft')}
                            </span>
                          </td>
                          <td className="px-5 py-3">{p.isPinned ? '📌' : '—'}</td>
                          <td className="px-5 py-3 flex gap-2">
                            <Button variant="ghost" icon size="xs" onClick={() => setPostModal(p)} className="text-blue-500 hover:text-blue-400 hover:bg-transparent"><Pencil size={15} /></Button>
                            <Button variant="ghost" icon size="xs" onClick={() => handleDeletePost(p.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={15} /></Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-100 sm:hidden">
                  {posts.map(p => (
                    <div key={p.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{p.title}</p>
                          <p className="text-xs text-slate-500">{p.category ?? '—'}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${p.isPublished ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                          {p.isPublished ? t('admin:libraryManagement.postsTable.published') : t('admin:libraryManagement.postsTable.draft')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500">{p.isPinned ? `📌 ${t('admin:libraryManagement.postsTable.pinned')}` : t('admin:libraryManagement.postsTable.notPinned')}</span>
                        <div className="flex shrink-0 gap-2">
                          <Button variant="ghost" icon size="xs" onClick={() => setPostModal(p)} className="text-blue-500 hover:text-blue-400 hover:bg-transparent"><Pencil size={15} /></Button>
                          <Button variant="ghost" icon size="xs" onClick={() => handleDeletePost(p.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={15} /></Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )
          )}

          {/* Questions */}
          {tab === 'questions' && (
            questions.length === 0 ? (
              <div className="p-12 text-center text-slate-400"><HelpCircle size={36} className="mx-auto mb-3 opacity-40" /><p>{t('admin:libraryManagement.questionsTable.empty')}</p></div>
            ) : (
              <>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                      <tr>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.questionsTable.question')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.questionsTable.category')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.questionsTable.difficulty')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.questionsTable.premium')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.questionsTable.actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {questions.map(q => (
                        <tr key={q.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 text-slate-800 max-w-sm truncate">{q.question}</td>
                          <td className="px-5 py-3 text-slate-500">{q.category}</td>
                          <td className="px-5 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${q.difficulty === 'HARD' ? 'bg-red-100 text-red-600' : q.difficulty === 'MEDIUM' ? 'bg-amber-100 text-amber-600' : 'bg-green-100 text-green-600'}`}>
                              {t(`admin:libraryManagement.difficultyLabels.${q.difficulty}`, { defaultValue: q.difficulty })}
                            </span>
                          </td>
                          <td className="px-5 py-3">{q.isPremium ? '🔒' : '—'}</td>
                          <td className="px-5 py-3 flex gap-2">
                            <Button variant="ghost" icon size="xs" onClick={() => setQuestionModal(q)} className="text-blue-500 hover:text-blue-400 hover:bg-transparent"><Pencil size={15} /></Button>
                            <Button variant="ghost" icon size="xs" onClick={() => handleDeleteQuestion(q.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={15} /></Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-100 sm:hidden">
                  {questions.map(q => (
                    <div key={q.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 truncate text-slate-800">{q.question}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${q.difficulty === 'HARD' ? 'bg-red-100 text-red-600' : q.difficulty === 'MEDIUM' ? 'bg-amber-100 text-amber-600' : 'bg-green-100 text-green-600'}`}>
                          {t(`admin:libraryManagement.difficultyLabels.${q.difficulty}`, { defaultValue: q.difficulty })}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500">{q.category}{q.isPremium ? ` · ${t('admin:libraryManagement.premiumBadge')}` : ''}</span>
                        <div className="flex shrink-0 gap-2">
                          <Button variant="ghost" icon size="xs" onClick={() => setQuestionModal(q)} className="text-blue-500 hover:text-blue-400 hover:bg-transparent"><Pencil size={15} /></Button>
                          <Button variant="ghost" icon size="xs" onClick={() => handleDeleteQuestion(q.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={15} /></Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )
          )}

          {/* Mind Maps */}
          {tab === 'mindmaps' && (
            mindMaps.length === 0 ? (
              <div className="p-12 text-center text-slate-400"><Brain size={36} className="mx-auto mb-3 opacity-40" /><p>{t('admin:libraryManagement.mindmapsTable.empty')}</p></div>
            ) : (
              <>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                      <tr>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.mindmapsTable.title')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.mindmapsTable.category')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.mindmapsTable.premium')}</th>
                        <th className="px-5 py-3 text-start">{t('admin:libraryManagement.mindmapsTable.actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {mindMaps.map(m => (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-medium text-slate-800">{m.title}</td>
                          <td className="px-5 py-3 text-slate-500">{m.category ?? '—'}</td>
                          <td className="px-5 py-3">{m.isPremium ? '🔒' : '—'}</td>
                          <td className="px-5 py-3 flex gap-2">
                            <Button variant="ghost" icon size="xs" onClick={() => setMindMapModal(m)} className="text-blue-500 hover:text-blue-400 hover:bg-transparent"><Pencil size={15} /></Button>
                            <Button variant="ghost" icon size="xs" onClick={() => handleDeleteMindMap(m.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={15} /></Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-100 sm:hidden">
                  {mindMaps.map(m => (
                    <div key={m.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{m.title}</p>
                          <p className="text-xs text-slate-500">{m.category ?? '—'}</p>
                        </div>
                        {m.isPremium && <span className="shrink-0 text-xs text-slate-500">{t('admin:libraryManagement.premiumBadge')}</span>}
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" icon size="xs" onClick={() => setMindMapModal(m)} className="text-blue-500 hover:text-blue-400 hover:bg-transparent"><Pencil size={15} /></Button>
                        <Button variant="ghost" icon size="xs" onClick={() => handleDeleteMindMap(m.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={15} /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* Modals */}
      {postModal !== false && (
        <PostModal
          post={postModal}
          onClose={() => setPostModal(false)}
          onSave={async data => {
            if ((postModal as LibraryPost)?.id) await libraryApi.updatePost((postModal as LibraryPost).id, data);
            else await libraryApi.createPost(data);
            toast.success(t('admin:libraryManagement.saveSuccess.post'));
            load();
          }}
        />
      )}
      {questionModal !== false && (
        <QuestionModal
          question={questionModal}
          onClose={() => setQuestionModal(false)}
          onSave={async data => {
            if ((questionModal as LibraryQuestion)?.id) await libraryApi.updateQuestion((questionModal as LibraryQuestion).id, data);
            else await libraryApi.createQuestion(data);
            toast.success(t('admin:libraryManagement.saveSuccess.question'));
            load();
          }}
        />
      )}
      {mindMapModal !== false && (
        <MindMapModal
          mindmap={mindMapModal}
          onClose={() => setMindMapModal(false)}
          onSave={async data => {
            if ((mindMapModal as LibraryMindMap)?.id) await libraryApi.updateMindMap((mindMapModal as LibraryMindMap).id, data);
            else await libraryApi.createMindMap(data);
            toast.success(t('admin:libraryManagement.saveSuccess.mindmap'));
            load();
          }}
        />
      )}
    </div>
  );
};

export default LibraryManagement;
