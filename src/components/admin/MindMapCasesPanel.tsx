import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Pin, Trash2, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { libraryApi } from '../../api/library';
import type { AdminSearchStudy, MindMapCase } from '../../api/library';
import type { MindMapNode } from '../common/MindMapBuilder';
import Button from '../common/Button';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { getErrorMessage } from '../../lib/utils';

/** Every node of the tree as { id, label } with its depth, for the node picker. */
const flatten = (node: MindMapNode, depth = 0): { id: string; label: string; depth: number }[] => [
  { id: node.id, label: node.label, depth },
  ...(Array.isArray(node.children) ? node.children : []).flatMap(c => flatten(c, depth + 1)),
];

const excerpt = (text?: string | null, n = 160) => {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

/** Curator tool inside the mind-map editor: search completed cases by a word (GBM, TB…) and pin them to a node. */
const MindMapCasesPanel: React.FC<{ mindMapId: string; tree: MindMapNode }> = ({ mindMapId, tree }) => {
  const { t } = useTranslation(['admin']);
  const nodes = useMemo(() => flatten(tree), [tree]);
  const [nodeId, setNodeId] = useState(nodes[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdminSearchStudy[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [cases, setCases] = useState<MindMapCase[]>([]);
  // The case being pinned, and the teaching summary the curator is writing for it.
  const [pinTarget, setPinTarget] = useState<AdminSearchStudy | null>(null);
  const [summary, setSummary] = useState('');
  const [pinning, setPinning] = useState(false);
  const MIN_SUMMARY = 10;

  const loadCases = useCallback(async () => {
    try { setCases(await libraryApi.getMindMapCases(mindMapId)); } catch { setCases([]); }
  }, [mindMapId]);
  useEffect(() => { void loadCases(); }, [loadCases]);

  // This panel renders inside the mind-map modal's <form>, so it must not be a
  // <form> itself (nested forms are invalid, and a submit here would also save
  // and close the modal). Search runs from a plain button / the Enter key.
  const runSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try { setResults(await libraryApi.adminSearch(query.trim(), 50)); }
    catch (err) { toast.error(getErrorMessage(err, t('admin:libraryManagement.cases.searchFailed'))); }
    finally { setSearching(false); }
  };

  const openPin = (r: AdminSearchStudy) => { setSummary(''); setPinTarget(r); };

  const submitPin = async () => {
    if (!pinTarget || summary.trim().length < MIN_SUMMARY) return;
    setPinning(true);
    try {
      await libraryApi.linkMindMapCase(mindMapId, { nodeId, studyId: pinTarget.id, note: summary.trim() });
      toast.success(t('admin:libraryManagement.cases.pinned'));
      const studyId = pinTarget.id;
      setPinTarget(null);
      await loadCases();
      setResults(prev => prev && prev.map(r => (r.id === studyId ? { ...r, mindMapCases: [...r.mindMapCases, { id: 'new', mindMapId, nodeId }] } : r)));
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin:libraryManagement.cases.pinFailed')));
    } finally {
      setPinning(false);
    }
  };

  const unpin = async (caseId: string) => {
    try { await libraryApi.unlinkMindMapCase(mindMapId, caseId); await loadCases(); }
    catch (err) { toast.error(getErrorMessage(err, t('admin:libraryManagement.cases.unpinFailed'))); }
  };

  const labelOf = (id: string) => nodes.find(n => n.id === id)?.label ?? id;

  return (
    <div className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50">
      <div role="note" className="flex gap-2 items-start rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-600">
        <ShieldAlert size={16} className="mt-0.5 shrink-0" />
        <p>{t('admin:libraryManagement.cases.privacyWarning')}</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-800">{t('admin:libraryManagement.cases.title')}</h3>
        <p className="text-xs text-slate-500">{t('admin:libraryManagement.cases.hint')}</p>
      </div>

      <div>
        <label htmlFor="mm-case-node" className="block text-xs font-medium text-slate-600 mb-1">{t('admin:libraryManagement.cases.nodeLabel')}</label>
        <select id="mm-case-node" value={nodeId} onChange={e => setNodeId(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-100">
          {nodes.map(n => (<option key={n.id} value={n.id}>{`${'— '.repeat(n.depth)}${n.label}`}</option>))}
        </select>
      </div>

      <div className="flex gap-2">
        <input value={query} onChange={e => setQuery(e.target.value)} aria-label={t('admin:libraryManagement.cases.searchLabel')}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void runSearch(); } }}
          placeholder={t('admin:libraryManagement.cases.searchPlaceholder')}
          className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-100" />
        <Button type="button" variant="secondary" disabled={searching} onClick={() => void runSearch()}><Search size={14} /> {t('admin:libraryManagement.cases.search')}</Button>
      </div>

      {results && (
        <ul className="space-y-2 max-h-72 overflow-y-auto">
          {results.length === 0 && <li className="text-xs text-slate-500">{t('admin:libraryManagement.cases.noResults')}</li>}
          {results.map(r => {
            const already = r.mindMapCases.some(c => c.mindMapId === mindMapId && c.nodeId === nodeId);
            return (
              <li key={r.id} className="bg-slate-100 border border-slate-200 rounded-xl p-3 text-xs flex gap-3 justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">{[r.modality, r.modalitySubtype].filter(Boolean).join(' · ')}{r.center?.name ? ` — ${r.center.name}` : ''}</p>
                  {r.description && <p className="text-slate-600">{excerpt(r.description, 100)}</p>}
                  <p className="text-slate-500 mt-1">{excerpt(r.reports[0]?.impression || r.reports[0]?.content)}</p>
                </div>
                <Button type="button" variant="secondary" size="sm" disabled={already} onClick={() => openPin(r)}>
                  <Pin size={13} /> {already ? t('admin:libraryManagement.cases.alreadyPinned') : t('admin:libraryManagement.cases.pin')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <p className="text-xs font-medium text-slate-600 mb-1">{t('admin:libraryManagement.cases.pinnedHeading', { count: cases.length })}</p>
        <ul className="space-y-1">
          {cases.map(c => (
            <li key={c.id} className="flex items-center justify-between gap-2 text-xs bg-slate-100 border border-slate-200 rounded-lg px-3 py-2">
              <span className="min-w-0 truncate"><strong>{labelOf(c.nodeId)}</strong> — {[c.study.modality, c.study.description].filter(Boolean).join(' · ')}</span>
              <Button type="button" variant="ghost" icon size="xs" onClick={() => unpin(c.id)} className="text-red-400 hover:text-red-600 hover:bg-transparent"><Trash2 size={14} /></Button>
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={!!pinTarget} onClose={() => !pinning && setPinTarget(null)} fullWidth maxWidth="sm" PaperProps={{ className: 'rounded-2xl p-1' }}>
        <DialogTitle className="text-lg font-semibold text-gray-800">{t('admin:libraryManagement.cases.pinDialog.title')}</DialogTitle>
        <DialogContent className="space-y-3">
          <p className="text-xs text-gray-500">{t('admin:libraryManagement.cases.pinDialog.referenceHint')}</p>
          <div data-testid="full-report" className="max-h-40 overflow-y-auto whitespace-pre-line rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
            {[pinTarget?.reports[0]?.impression && `${t('admin:libraryManagement.cases.impression')}: ${pinTarget.reports[0].impression}`, pinTarget?.reports[0]?.content].filter(Boolean).join('\n\n')}
          </div>
          <label htmlFor="mm-case-summary" className="block text-sm font-medium text-gray-800">{t('admin:libraryManagement.cases.pinDialog.summaryLabel')}</label>
          <textarea id="mm-case-summary" value={summary} onChange={e => setSummary(e.target.value)} rows={4} maxLength={2000}
            placeholder={t('admin:libraryManagement.cases.pinDialog.summaryPlaceholder')}
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30" />
          <p className="text-xs text-gray-500">{t('admin:libraryManagement.cases.pinDialog.summaryHint', { min: MIN_SUMMARY })}</p>
        </DialogContent>
        <DialogActions className="gap-2 px-6 pb-4">
          <Button type="button" variant="secondary" disabled={pinning} onClick={() => setPinTarget(null)}>{t('common:actions.cancel')}</Button>
          <Button type="button" variant="primary" disabled={pinning || summary.trim().length < MIN_SUMMARY} onClick={() => void submitPin()}>{t('admin:libraryManagement.cases.pinDialog.action')}</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default MindMapCasesPanel;
