import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Pin, Trash2, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { libraryApi } from '../../api/library';
import type { AdminSearchStudy, MindMapCase } from '../../api/library';
import type { MindMapNode } from '../common/MindMapBuilder';
import Button from '../common/Button';
import { useConfirm } from '../common/ConfirmDialog';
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
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { confirm, confirmDialog } = useConfirm();
  const toggleExpanded = (id: string) => setExpanded(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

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

  const pin = async (studyId: string) => {
    // Readers see the report text exactly as the radiologist wrote it, and
    // radiologists sometimes type the patient's name into it — so make the
    // curator confirm they checked.
    const ok = await confirm({
      title: t('admin:libraryManagement.cases.confirmPin.title'),
      message: t('admin:libraryManagement.cases.confirmPin.body'),
      confirmLabel: t('admin:libraryManagement.cases.confirmPin.action'),
      tone: 'primary',
    });
    if (!ok) return;
    try {
      await libraryApi.linkMindMapCase(mindMapId, { nodeId, studyId });
      toast.success(t('admin:libraryManagement.cases.pinned'));
      await loadCases();
      setResults(prev => prev && prev.map(r => (r.id === studyId ? { ...r, mindMapCases: [...r.mindMapCases, { id: 'new', mindMapId, nodeId }] } : r)));
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin:libraryManagement.cases.pinFailed')));
    }
  };

  const unpin = async (caseId: string) => {
    try { await libraryApi.unlinkMindMapCase(mindMapId, caseId); await loadCases(); }
    catch (err) { toast.error(getErrorMessage(err, t('admin:libraryManagement.cases.unpinFailed'))); }
  };

  const labelOf = (id: string) => nodes.find(n => n.id === id)?.label ?? id;

  return (
    <div className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50">
      {confirmDialog}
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
                  {(r.reports[0]?.content || r.reports[0]?.impression) && (
                    <button type="button" onClick={() => toggleExpanded(r.id)} aria-expanded={expanded.has(r.id)}
                      className="mt-1 text-blue-500 hover:underline">
                      {expanded.has(r.id) ? t('admin:libraryManagement.cases.hideReport') : t('admin:libraryManagement.cases.readReport')}
                    </button>
                  )}
                  {expanded.has(r.id) && (
                    <div data-testid="full-report" className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line rounded-lg border border-slate-200 p-2 text-slate-700">
                      {[r.reports[0]?.impression && `${t('admin:libraryManagement.cases.impression')}: ${r.reports[0].impression}`, r.reports[0]?.content].filter(Boolean).join('\n\n')}
                    </div>
                  )}
                </div>
                <Button type="button" variant="secondary" size="sm" disabled={already} onClick={() => pin(r.id)}>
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
    </div>
  );
};

export default MindMapCasesPanel;
