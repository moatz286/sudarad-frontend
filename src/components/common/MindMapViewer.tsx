import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, X, Home, Info } from 'lucide-react';
import type { MindMapNode } from './MindMapBuilder';
import type { MindMapCase } from '../../api/library';
import Button from './Button';

const BG_GRADIENTS = [
  'from-slate-900 via-blue-950 to-slate-900',
  'from-indigo-950 via-purple-950 to-slate-900',
  'from-slate-900 via-emerald-950 to-slate-900',
  'from-violet-950 via-slate-900 to-blue-950',
  'from-slate-900 via-rose-950 to-slate-900',
  'from-cyan-950 via-slate-900 to-indigo-950',
];

const DOT_COLORS = ['bg-blue-400', 'bg-violet-400', 'bg-emerald-400', 'bg-rose-400', 'bg-amber-400', 'bg-cyan-400'];

/** Flattens the mind-map tree into a linear, depth-first sequence (each entry carrying its ancestor path) so the viewer can step through it slide-by-slide like a presentation rather than rendering a graph. Tolerates malformed/legacy data (missing `children`) since `data` is stored as an unvalidated JSON blob server-side — a bad record must not crash the whole page. */
const flattenNodes = (node: MindMapNode, path: string[] = []): { node: MindMapNode; path: string[]; depth: number }[] => {
  const children = Array.isArray(node.children) ? node.children : [];
  const current = { node: { ...node, children }, path: [...path, node.id], depth: path.length };
  return [current, ...children.flatMap(child => flattenNodes(child, [...path, node.id]))];
};

interface MindMapViewerProps {
  data: MindMapNode;
  title?: string;
  onClose?: () => void;
  onAutoSave?: (currentNodeId: string) => void;
  /** Real cases a curator pinned to nodes of this map; the ones for the current node are listed under it. */
  cases?: MindMapCase[];
}

/**
 * Full-screen, slide-by-slide presentation of a mind map for radiologists in
 * the teaching library, cycling a rotating background gradient/accent color
 * per node. `onAutoSave`, if given, is called periodically with the current
 * node id so a viewer's position can be resumed later.
 */
const MindMapViewer: React.FC<MindMapViewerProps> = ({ data, title, onClose, onAutoSave, cases }) => {
  const { t } = useTranslation('teaching');
  const allNodes = flattenNodes(data);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [showInfo, setShowInfo] = useState(false);
  const autoSaveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const current = allNodes[currentIndex];
  const bgGradient = BG_GRADIENTS[currentIndex % BG_GRADIENTS.length];
  const nodeCases = (cases ?? []).filter(c => c.nodeId === current.node.id);

  useEffect(() => {
    if (!onAutoSave) return;
    autoSaveRef.current = setInterval(() => {
      onAutoSave(current.node.id);
    }, 30_000);
    return () => { if (autoSaveRef.current) clearInterval(autoSaveRef.current); };
  }, [current.node.id, onAutoSave]);

  const go = useCallback((delta: number) => {
    const next = currentIndex + delta;
    if (next < 0 || next >= allNodes.length) return;
    setDirection(delta);
    setShowInfo(false);
    setCurrentIndex(next);
  }, [currentIndex, allNodes.length]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(1);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(-1);
      if (e.key === 'Escape' && onClose) onClose();
      if (e.key === 'i') setShowInfo(p => !p);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [go, onClose]);

  const pathLabels = current.path.map(id => allNodes.find(n => n.node.id === id)?.node.label ?? '');

  // Decorative background particles — randomized exactly once via a lazy
  // useState initializer. useMemo is only a performance hint (React may
  // still invoke the callback during render, which is why Math.random()
  // isn't allowed there either); useState's initializer is guaranteed to
  // run exactly once per mount.
  const [particles] = useState(() =>
    Array.from({ length: 20 }, () => ({
      width: Math.random() * 200 + 50,
      height: Math.random() * 200 + 50,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      xDrift: Math.random() * 40 - 20,
      yDrift: Math.random() * 40 - 20,
      duration: 6 + Math.random() * 4,
      delay: Math.random() * 3,
    }))
  );

  return (
    <div className={`fixed inset-0 z-50 flex flex-col bg-gradient-to-br ${bgGradient} transition-all duration-700`}>
      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {particles.map((p, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-white/5"
            style={{
              width: p.width,
              height: p.height,
              left: p.left,
              top: p.top,
            }}
            animate={{
              x: [0, p.xDrift, 0],
              y: [0, p.yDrift, 0],
              opacity: [0.05, 0.12, 0.05],
            }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-6 py-4">
        <div>
          {title && <p className="text-white/50 text-xs uppercase tracking-widest">{title}</p>}
          <div className="flex items-center gap-1.5 mt-1">
            {pathLabels.map((label, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="text-white/30 text-xs">›</span>}
                <span className={`text-xs ${i === pathLabels.length - 1 ? 'text-white/90 font-medium' : 'text-white/40'}`}>
                  {label}
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {current.node.info && (
            <Button
              variant="ghost"
              icon
              size="md"
              onClick={() => setShowInfo(p => !p)}
              className={showInfo ? 'bg-white/20 text-white hover:bg-white/20' : 'text-white/50 hover:text-white hover:bg-white/10'}
            >
              <Info size={18} />
            </Button>
          )}
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => { setCurrentIndex(0); setShowInfo(false); }}
            className="text-white/50 hover:text-white hover:bg-white/10"
          >
            <Home size={18} />
          </Button>
          {onClose && (
            <Button variant="ghost" icon size="md" onClick={onClose} className="text-white/50 hover:text-white hover:bg-white/10">
              <X size={18} />
            </Button>
          )}
        </div>
      </div>

      {/* Progress dots */}
      <div className="relative z-10 flex items-center justify-center gap-1.5 py-2">
        {allNodes.map((_, i) => (
          <Button
            key={i}
            variant="ghost"
            onClick={() => { setDirection(i > currentIndex ? 1 : -1); setCurrentIndex(i); }}
            className={`p-0 rounded-full ${
              i === currentIndex
                ? `w-6 h-2.5 ${DOT_COLORS[i % DOT_COLORS.length]}`
                : 'w-2 h-2 bg-white/25 hover:bg-white/40'
            }`}
          />
        ))}
      </div>

      {/* Linear progress bar */}
      <div className="relative z-10 h-0.5 bg-white/10 mx-6 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-white/50 rounded-full"
          animate={{ width: `${((currentIndex + 1) / allNodes.length) * 100}%` }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
        />
      </div>

      {/* Main content */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-12 py-8">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={current.node.id}
            custom={direction}
            initial={{ opacity: 0, x: direction * 80, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -direction * 80, scale: 0.95 }}
            transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="max-w-2xl w-full"
          >
            {/* Depth indicator */}
            <div className="flex items-center gap-2 mb-6">
              {[...Array(current.depth + 1)].map((_, i) => (
                <div
                  key={i}
                  className={`h-1 rounded-full transition-all ${i === current.depth ? 'w-8 bg-slate-100' : 'w-3 bg-white/30'}`}
                />
              ))}
            </div>

            {/* Node image */}
            {current.node.imageUrl && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-6"
              >
                <img
                  src={current.node.imageUrl}
                  alt={current.node.label}
                  className="w-full max-h-64 object-cover rounded-2xl border border-white/10 shadow-2xl"
                />
              </motion.div>
            )}

            {/* Node label */}
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-4xl font-bold text-white leading-tight mb-4"
            >
              {current.node.label}
            </motion.h2>

            {/* Info panel */}
            <AnimatePresence>
              {showInfo && current.node.info && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-5 mb-6"
                >
                  <p className="text-white/90 leading-relaxed">{current.node.info}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Real cases pinned to this node */}
            {nodeCases.length > 0 && (
              <div className="mb-6" data-testid="node-cases">
                <p className="text-xs uppercase tracking-wide text-white/60 mb-2">{t('library.mindmaps.cases', { count: nodeCases.length })}</p>
                <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {nodeCases.map(c => {
                    const report = c.study.reports?.[0];
                    return (
                      <li key={c.id} className="bg-white/10 border border-white/20 rounded-xl p-3 text-sm text-white/90">
                        <p className="font-medium text-white">
                          {[c.study.modality, c.study.modalitySubtype].filter(Boolean).join(' · ')}
                          {c.study.description ? ` — ${c.study.description}` : ''}
                        </p>
                        {c.note && <p className="text-amber-200 mt-1">{c.note}</p>}
                        {report?.impression && <p className="text-white/80 mt-1"><span className="text-white/50">{t('library.mindmaps.impression')} </span>{report.impression}</p>}
                        {report?.content && <p className="text-white/70 mt-1 whitespace-pre-line line-clamp-6">{report.content}</p>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Children preview */}
            {current.node.children.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="flex flex-wrap gap-2"
              >
                {current.node.children.map((child) => (
                  <Button
                    key={child.id}
                    variant="ghost"
                    onClick={() => {
                      const idx = allNodes.findIndex(n => n.node.id === child.id);
                      if (idx !== -1) { setDirection(1); setCurrentIndex(idx); }
                    }}
                    className="bg-white/10 hover:bg-white/20 border border-white/20 text-white/80 hover:text-white text-sm"
                  >
                    {child.label} →
                  </Button>
                ))}
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <div className="relative z-10 flex items-center justify-between px-6 pb-6">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => go(-1)}
          disabled={currentIndex === 0}
          className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft size={18} />
          <span className="text-sm font-medium">Previous</span>
        </motion.button>

        <span className="text-white/40 text-sm">
          {currentIndex + 1} / {allNodes.length}
        </span>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => go(1)}
          disabled={currentIndex === allNodes.length - 1}
          className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <span className="text-sm font-medium">Next</span>
          <ChevronRight size={18} />
        </motion.button>
      </div>
    </div>
  );
};

export default MindMapViewer;
