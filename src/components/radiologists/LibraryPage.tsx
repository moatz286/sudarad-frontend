import React, { useEffect, useState, useCallback } from 'react';
import { BookOpen, Brain, HelpCircle, Crown, CheckCircle2, XCircle, ChevronRight, Lock } from 'lucide-react';
import { libraryApi } from '../../api/library';
import type { LibraryPost, LibraryQuestion, LibraryMindMap, LibrarySubscription } from '../../api/library';
import { toast } from 'react-toastify';
import { format } from 'date-fns';

type Tab = 'posts' | 'questions' | 'mindmaps';

// ── Subscription Gate ─────────────────────────────────────────────

const SubscriptionBanner: React.FC<{ sub: LibrarySubscription | null; onSubscribe: (plan: 'MONTHLY' | 'YEARLY') => void; subscribing: boolean }> = ({
  sub, onSubscribe, subscribing,
}) => {
  const active = sub?.isActive && sub.expiresAt && new Date() < new Date(sub.expiresAt);
  if (active) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
        <Crown size={14} className="text-amber-500" />
        Premium active until {format(new Date(sub!.expiresAt), 'dd MMM yyyy')}
      </div>
    );
  }
  return (
    <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-5 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 font-semibold text-lg">
          <Crown size={18} /> Unlock Premium Content
        </div>
        <p className="text-sm text-blue-100 mt-1">
          Access MCQ question banks (MD / FRCR), interactive mind maps, and more.
        </p>
      </div>
      <div className="flex gap-2 shrink-0">
        <button
          disabled={subscribing}
          onClick={() => onSubscribe('MONTHLY')}
          className="px-4 py-2 bg-white text-blue-700 font-semibold rounded-xl text-sm hover:bg-blue-50 disabled:opacity-60"
        >
          Monthly
        </button>
        <button
          disabled={subscribing}
          onClick={() => onSubscribe('YEARLY')}
          className="px-4 py-2 bg-yellow-400 text-yellow-900 font-semibold rounded-xl text-sm hover:bg-yellow-300 disabled:opacity-60"
        >
          Yearly
        </button>
      </div>
    </div>
  );
};

// ── Posts Feed ────────────────────────────────────────────────────

const PostCard: React.FC<{ post: LibraryPost }> = ({ post }) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {post.imageUrl && (
        <img src={post.imageUrl} alt={post.title} className="w-full h-48 object-cover" />
      )}
      <div className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {post.isPinned && (
                <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full font-medium">Pinned</span>
              )}
              {post.category && (
                <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded-full">{post.category}</span>
              )}
            </div>
            <h3 className="font-semibold text-slate-800 text-lg mt-1">{post.title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              by {post.author.firstName} {post.author.lastName} · {format(new Date(post.createdAt), 'dd MMM yyyy')}
            </p>
          </div>
        </div>

        <div className={`text-sm text-slate-600 whitespace-pre-wrap leading-relaxed ${!expanded ? 'line-clamp-4' : ''}`}>
          {post.content}
        </div>

        {post.content.length > 300 && (
          <button
            onClick={() => setExpanded(e => !e)}
            className="text-sm text-blue-600 hover:underline flex items-center gap-1"
          >
            {expanded ? 'Show less' : 'Read more'} <ChevronRight size={14} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
          </button>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {post.tags.map(tag => (
              <span key={tag} className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full text-xs">#{tag}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ── MCQ Quiz ──────────────────────────────────────────────────────

const QuestionCard: React.FC<{ question: LibraryQuestion; isPremium: boolean }> = ({ question, isPremium }) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  if (question.isPremium && !isPremium) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 opacity-75">
        <Lock size={20} className="text-slate-400 shrink-0" />
        <div>
          <p className="font-medium text-slate-600 line-clamp-1">{question.question}</p>
          <p className="text-xs text-slate-400 mt-0.5">Premium — subscribe to unlock</p>
        </div>
      </div>
    );
  }

  const correct = question.options.find(o => o.isCorrect);
  const isCorrect = selected === correct?.id;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex flex-col gap-1 shrink-0">
          <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${
            question.difficulty === 'HARD' ? 'bg-red-100 text-red-600'
            : question.difficulty === 'MEDIUM' ? 'bg-amber-100 text-amber-600'
            : 'bg-green-100 text-green-600'
          }`}>
            {question.difficulty}
          </span>
          <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-500 rounded-full text-center">{question.category}</span>
        </div>
        <div className="flex-1 min-w-0">
          {question.imageUrl && (
            <img src={question.imageUrl} alt="question" className="rounded-xl mb-3 max-h-48 object-cover w-full" />
          )}
          <p className="font-medium text-slate-800 leading-snug">{question.question}</p>
        </div>
      </div>

      <div className="space-y-2">
        {question.options.map(opt => {
          const isSelected = selected === opt.id;
          const showResult = revealed;
          const optCorrect = opt.isCorrect;
          return (
            <button
              key={opt.id}
              disabled={revealed}
              onClick={() => { setSelected(opt.id); setRevealed(true); }}
              className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-all ${
                !showResult
                  ? isSelected
                    ? 'border-blue-400 bg-blue-50 text-blue-800'
                    : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                  : optCorrect
                  ? 'border-green-400 bg-green-50 text-green-800'
                  : isSelected && !optCorrect
                  ? 'border-red-400 bg-red-50 text-red-700'
                  : 'border-slate-100 text-slate-400'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 text-xs font-bold">
                  {String.fromCharCode(65 + question.options.indexOf(opt))}
                </span>
                <span>{opt.text}</span>
                {showResult && optCorrect && <CheckCircle2 size={15} className="ml-auto text-green-600" />}
                {showResult && isSelected && !optCorrect && <XCircle size={15} className="ml-auto text-red-500" />}
              </div>
            </button>
          );
        })}
      </div>

      {revealed && (
        <div className={`rounded-xl px-4 py-3 text-sm ${isCorrect ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          <p className="font-semibold mb-1">{isCorrect ? 'Correct!' : 'Incorrect'}</p>
          {question.explanation && <p className="leading-relaxed">{question.explanation}</p>}
        </div>
      )}

      {revealed && (
        <button
          onClick={() => { setSelected(null); setRevealed(false); }}
          className="text-xs text-slate-400 hover:text-slate-600"
        >
          Try again
        </button>
      )}
    </div>
  );
};

// ── Mind Map Viewer ───────────────────────────────────────────────

const MindMapCard: React.FC<{ mindmap: LibraryMindMap; isPremium: boolean }> = ({ mindmap, isPremium }) => {
  const [open, setOpen] = useState(false);

  if (mindmap.isPremium && !isPremium) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 opacity-75">
        <Lock size={20} className="text-slate-400 shrink-0" />
        <div>
          <p className="font-medium text-slate-600">{mindmap.title}</p>
          <p className="text-xs text-slate-400 mt-0.5">Premium — subscribe to unlock</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
        onClick={() => setOpen(true)}
      >
        {mindmap.coverUrl ? (
          <img src={mindmap.coverUrl} alt={mindmap.title} className="w-full h-40 object-cover" />
        ) : (
          <div className="w-full h-40 bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
            <Brain size={48} className="text-indigo-300" />
          </div>
        )}
        <div className="p-4">
          <p className="font-semibold text-slate-800">{mindmap.title}</p>
          {mindmap.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{mindmap.description}</p>}
          {mindmap.category && (
            <span className="mt-2 inline-block px-2 py-0.5 text-xs bg-slate-100 text-slate-500 rounded-full">{mindmap.category}</span>
          )}
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800 text-lg">{mindmap.title}</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>
            <div className="p-6">
              <MindMapRenderer data={mindmap.data} />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Simple tree renderer for mind map JSON data
const MindMapRenderer: React.FC<{ data: any; depth?: number }> = ({ data, depth = 0 }) => {
  const [collapsed, setCollapsed] = useState(false);

  if (!data) return null;

  // Support both {label, children} tree format and raw string
  if (typeof data === 'string') return <span className="text-slate-700 text-sm">{data}</span>;

  const label = data.label ?? data.title ?? data.name ?? JSON.stringify(data).slice(0, 60);
  const children: any[] = data.children ?? data.nodes ?? [];
  const colors = ['bg-blue-500', 'bg-purple-500', 'bg-green-500', 'bg-amber-500', 'bg-rose-500'];
  const color = colors[depth % colors.length];

  return (
    <div className={`${depth > 0 ? 'ml-6 mt-2 border-l-2 border-slate-100 pl-4' : ''}`}>
      <button
        onClick={() => setCollapsed(c => !c)}
        className={`flex items-center gap-2 group`}
      >
        <span className={`w-2.5 h-2.5 rounded-full ${color} shrink-0`} />
        <span className={`font-${depth === 0 ? 'bold' : 'medium'} text-${depth === 0 ? 'lg' : 'sm'} text-slate-800 group-hover:text-blue-600`}>
          {label}
        </span>
        {children.length > 0 && (
          <ChevronRight size={14} className={`text-slate-400 transition-transform ${collapsed ? '' : 'rotate-90'}`} />
        )}
      </button>

      {!collapsed && children.length > 0 && (
        <div className="mt-1 space-y-1">
          {children.map((child: any, i: number) => (
            <MindMapRenderer key={i} data={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

// ── Main Library Page ─────────────────────────────────────────────

const LibraryPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('posts');
  const [posts, setPosts] = useState<LibraryPost[]>([]);
  const [questions, setQuestions] = useState<LibraryQuestion[]>([]);
  const [mindMaps, setMindMaps] = useState<LibraryMindMap[]>([]);
  const [subscription, setSubscription] = useState<LibrarySubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');

  const isPremium = Boolean(
    subscription?.isActive && subscription.expiresAt && new Date() < new Date(subscription.expiresAt)
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [p, q, m, s] = await Promise.allSettled([
        libraryApi.getPosts(),
        libraryApi.getQuestions().catch(() => []),
        libraryApi.getMindMaps().catch(() => []),
        libraryApi.getSubscription().catch(() => null),
      ]);
      if (p.status === 'fulfilled') setPosts(p.value);
      if (q.status === 'fulfilled') setQuestions(q.value as LibraryQuestion[]);
      if (m.status === 'fulfilled') setMindMaps(m.value as LibraryMindMap[]);
      if (s.status === 'fulfilled') setSubscription(s.value as LibrarySubscription | null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const handleSubscribe = async (plan: 'MONTHLY' | 'YEARLY') => {
    setSubscribing(true);
    try {
      await libraryApi.subscribe(plan);
      toast.success(`${plan === 'MONTHLY' ? 'Monthly' : 'Yearly'} subscription activated!`);
      const s = await libraryApi.getSubscription();
      setSubscription(s);
    } catch {
      toast.error('Subscription failed. Please try again.');
    } finally {
      setSubscribing(false);
    }
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count: number }[] = [
    { id: 'posts', label: 'Posts', icon: <BookOpen size={16} />, count: posts.length },
    { id: 'questions', label: 'Questions', icon: <HelpCircle size={16} />, count: questions.length },
    { id: 'mindmaps', label: 'Mind Maps', icon: <Brain size={16} />, count: mindMaps.length },
  ];

  const filteredPosts = categoryFilter
    ? posts.filter(p => p.category?.toLowerCase().includes(categoryFilter.toLowerCase()) || p.tags.some(t => t.toLowerCase().includes(categoryFilter.toLowerCase())))
    : posts;

  const filteredQuestions = categoryFilter
    ? questions.filter(q => q.category?.toLowerCase().includes(categoryFilter.toLowerCase()))
    : questions;

  const filteredMindMaps = categoryFilter
    ? mindMaps.filter(m => m.category?.toLowerCase().includes(categoryFilter.toLowerCase()))
    : mindMaps;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Teaching Library</h1>
        <p className="text-slate-500 text-sm mt-1">Learning resources, interactive questions, and revision mind maps.</p>
      </div>

      <SubscriptionBanner sub={subscription} onSubscribe={handleSubscribe} subscribing={subscribing} />

      {/* Tabs + filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.icon}
              {t.label}
              {t.count > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-xs bg-blue-100 text-blue-600 rounded-full">{t.count}</span>
              )}
            </button>
          ))}
        </div>

        <input
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          placeholder="Filter by category or tag..."
          className="sm:ml-auto border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 w-full sm:w-56"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Posts */}
          {tab === 'posts' && (
            <div className="space-y-4">
              {filteredPosts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <BookOpen size={40} className="mx-auto mb-3 opacity-40" />
                  <p>No posts yet</p>
                </div>
              ) : (
                filteredPosts.map(p => <PostCard key={p.id} post={p} />)
              )}
            </div>
          )}

          {/* Questions */}
          {tab === 'questions' && (
            <div className="space-y-4">
              {!isPremium && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700 flex items-center gap-2">
                  <Crown size={15} className="text-amber-500 shrink-0" />
                  Some questions require a premium subscription. Subscribe above to unlock the full question bank.
                </div>
              )}
              {filteredQuestions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <HelpCircle size={40} className="mx-auto mb-3 opacity-40" />
                  <p>No questions available yet</p>
                </div>
              ) : (
                filteredQuestions.map(q => <QuestionCard key={q.id} question={q} isPremium={isPremium} />)
              )}
            </div>
          )}

          {/* Mind Maps */}
          {tab === 'mindmaps' && (
            <div className="space-y-4">
              {!isPremium && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700 flex items-center gap-2">
                  <Crown size={15} className="text-amber-500 shrink-0" />
                  Mind maps are premium content. Subscribe above to access interactive mind maps for revision.
                </div>
              )}
              {filteredMindMaps.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <Brain size={40} className="mx-auto mb-3 opacity-40" />
                  <p>No mind maps available yet</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredMindMaps.map(m => <MindMapCard key={m.id} mindmap={m} isPremium={isPremium} />)}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LibraryPage;
