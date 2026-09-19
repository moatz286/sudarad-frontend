import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Brain, HelpCircle, Crown, CheckCircle2, XCircle, ChevronRight, Lock, Images, Bookmark, BookmarkCheck, AlertTriangle } from 'lucide-react';
import { libraryApi } from '../../api/library';
import type { LibraryPost, LibraryQuestion, LibraryMindMap, LibrarySubscription, TeachingFavorite } from '../../api/library';
import { paymentsApi } from '../../api/payments';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import { dateFnsLocale } from '../../lib/formatters';
import MindMapViewer from '../common/MindMapViewer';
import type { MindMapNode } from '../common/MindMapBuilder';
import Button from '../common/Button';
import PaymentOtpModal from '../common/PaymentOtpModal';

type Tab = 'posts' | 'questions' | 'mindmaps' | 'cases';

// ── Subscription Gate ─────────────────────────────────────────────

/** Shows either the active-subscription expiry date or a monthly/yearly upsell prompt at the top of the teaching library, depending on `sub`'s state. */
const SubscriptionBanner: React.FC<{ sub: LibrarySubscription | null; onSubscribe: (plan: 'MONTHLY' | 'YEARLY') => void; subscribing: boolean }> = ({
  sub, onSubscribe, subscribing,
}) => {
  const { t } = useTranslation('teaching');
  const active = sub?.isActive && sub.expiresAt && new Date() < new Date(sub.expiresAt);
  if (active) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
        <Crown size={14} className="text-amber-500" />
        {t('library.subscription.premiumActiveUntil', { date: format(new Date(sub!.expiresAt), 'dd MMM yyyy', { locale: dateFnsLocale() }) })}
      </div>
    );
  }
  return (
    <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-5 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 font-semibold text-lg">
          <Crown size={18} /> {t('library.subscription.unlockTitle')}
        </div>
        <p className="text-sm text-white/70 mt-1">
          {t('library.subscription.unlockDescription')}
        </p>
      </div>
      <div className="flex gap-2 shrink-0">
        <Button
          variant="ghost"
          disabled={subscribing}
          onClick={() => onSubscribe('MONTHLY')}
          className="bg-slate-100 text-blue-700 font-semibold text-sm hover:bg-blue-50 disabled:opacity-60"
        >
          {t('library.subscription.monthly')}
        </Button>
        <Button
          variant="ghost"
          disabled={subscribing}
          onClick={() => onSubscribe('YEARLY')}
          className="bg-yellow-400 text-yellow-900 font-semibold text-sm hover:bg-yellow-300 disabled:opacity-60"
        >
          {t('library.subscription.yearly')}
        </Button>
      </div>
    </div>
  );
};

// ── Posts Feed ────────────────────────────────────────────────────

const PostCard: React.FC<{ post: LibraryPost }> = ({ post }) => {
  const { t } = useTranslation('teaching');
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="bg-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
      {post.imageUrl && (
        <img src={post.imageUrl} alt={post.title} className="w-full h-48 object-cover" />
      )}
      <div className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {post.isPinned && (
                <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full font-medium">{t('library.posts.pinned')}</span>
              )}
              {post.category && (
                <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded-full">{post.category}</span>
              )}
            </div>
            <h3 className="font-semibold text-slate-800 text-lg mt-1">{post.title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('library.posts.byAuthor', {
                firstName: post.author.firstName,
                lastName: post.author.lastName,
                date: format(new Date(post.createdAt), 'dd MMM yyyy', { locale: dateFnsLocale() }),
              })}
            </p>
          </div>
        </div>

        <div className={`text-sm text-slate-600 whitespace-pre-wrap leading-relaxed ${!expanded ? 'line-clamp-4' : ''}`}>
          {post.content}
        </div>

        {post.content.length > 300 && (
          <Button
            variant="link"
            onClick={() => setExpanded(e => !e)}
            className="text-sm text-blue-600 hover:underline gap-1"
          >
            {expanded ? t('library.posts.showLess') : t('library.posts.readMore')} <ChevronRight size={14} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
          </Button>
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

// ── Teaching Cases ────────────────────────────────────────────────

// Mirrors sudarad-mobile's per-modality palette (lib/core/theme/app_colors.dart)
// and StudyList.tsx's existing MODALITY_COLORS convention, so the same study
// modality reads the same color across every Sudarad client.
const MODALITY_COLORS: Record<string, string> = {
  CT: 'bg-cyan-500/15 text-cyan-300',
  MRI: 'bg-blue-500/15 text-blue-300',
  XRAY: 'bg-purple-500/15 text-purple-300',
  FLUOROSCOPY: 'bg-emerald-500/15 text-emerald-300',
};
const modalityClass = (modality: string) => MODALITY_COLORS[modality] ?? 'badge-info';

// Card layout (whole card tappable, bookmark as a trailing icon button, no
// report-impression preview) intentionally mirrors sudarad-mobile's Cases tab
// (TeachingCaseTile + teaching_library_screen.dart's _buildCasesTab).
const CaseCard: React.FC<{
  favorite: TeachingFavorite;
  canBookmark: boolean;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  bookmarking: boolean;
  onView: () => void;
}> = ({ favorite, canBookmark, isBookmarked, onToggleBookmark, bookmarking, onView }) => {
  const { t } = useTranslation('teaching');
  const { study } = favorite;
  const sharedBy = favorite.radiologist
    ? `${favorite.radiologist.user.firstName} ${favorite.radiologist.user.lastName}`.trim()
    : null;

  return (
    <div
      onClick={onView}
      className="bg-slate-100 rounded-2xl border border-slate-200 p-5 cursor-pointer hover:shadow-md transition-shadow flex items-start gap-3"
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${modalityClass(study.modality)}`}>{study.modality}</span>
          {study.isUrgent && <span className="badge-error flex items-center gap-1"><AlertTriangle size={11} /> {t('cases.urgent')}</span>}
          {study.isTumorCase && <span className="badge-warning">{t('cases.tumorCase')}</span>}
        </div>
        <p className="font-semibold text-slate-800 mt-1.5 leading-snug line-clamp-2">
          {study.description || t('cases.untitledCase')}
        </p>
        {study.center?.name && (
          <p className="text-xs text-slate-400 mt-1">{study.center.name}</p>
        )}
        <div className="flex items-center gap-2 mt-1">
          {sharedBy && (
            <span className="text-xs text-slate-400 truncate">{t('cases.sharedBy', { firstName: favorite.radiologist!.user.firstName, lastName: favorite.radiologist!.user.lastName })}</span>
          )}
          <span className="text-xs text-slate-400 ms-auto shrink-0">
            {format(new Date(favorite.createdAt), 'dd MMM yyyy', { locale: dateFnsLocale() })}
          </span>
        </div>
        {favorite.notes && (
          <p className="text-xs text-slate-500 mt-1">{favorite.notes}</p>
        )}
      </div>
      {canBookmark && (
        <Button
          variant="ghost"
          icon
          disabled={bookmarking}
          onClick={(e) => { e.stopPropagation(); onToggleBookmark(); }}
          title={isBookmarked ? t('cases.alreadyBookmarked') : t('cases.bookmarkThisCase')}
          className={`shrink-0 ${isBookmarked ? 'text-blue-400 hover:bg-blue-500/10' : 'text-slate-400 hover:bg-slate-200'}`}
        >
          {isBookmarked ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
        </Button>
      )}
    </div>
  );
};

// ── MCQ Quiz ──────────────────────────────────────────────────────

const QuestionCard: React.FC<{ question: LibraryQuestion; isPremium: boolean }> = ({ question, isPremium }) => {
  const { t } = useTranslation('teaching');
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  if (question.isPremium && !isPremium) {
    return (
      <div className="bg-slate-100 rounded-2xl border border-slate-200 p-5 flex items-center gap-4 opacity-75">
        <Lock size={20} className="text-slate-400 shrink-0" />
        <div>
          <p className="font-medium text-slate-600 line-clamp-1">{question.question}</p>
          <p className="text-xs text-slate-400 mt-0.5">{t('library.questions.premiumLocked')}</p>
        </div>
      </div>
    );
  }

  const correct = question.options.find(o => o.isCorrect);
  const isCorrect = selected === correct?.id;

  return (
    <div className="bg-slate-100 rounded-2xl border border-slate-200 p-5 space-y-4">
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
            <Button
              key={opt.id}
              variant="ghost"
              disabled={revealed}
              onClick={() => { setSelected(opt.id); setRevealed(true); }}
              className={`w-full justify-start text-start py-3 border text-sm ${
                !showResult
                  ? isSelected
                    ? 'border-blue-400 bg-blue-50 text-blue-800 hover:bg-blue-50'
                    : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                  : optCorrect
                  ? 'border-green-400 bg-green-50 text-green-800 hover:bg-green-50'
                  : isSelected && !optCorrect
                  ? 'border-red-400 bg-red-50 text-red-700 hover:bg-red-50'
                  : 'border-slate-100 text-slate-400 hover:bg-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 text-xs font-bold">
                  {String.fromCharCode(65 + question.options.indexOf(opt))}
                </span>
                <span>{opt.text}</span>
                {showResult && optCorrect && <CheckCircle2 size={15} className="ms-auto text-green-600" />}
                {showResult && isSelected && !optCorrect && <XCircle size={15} className="ms-auto text-red-500" />}
              </div>
            </Button>
          );
        })}
      </div>

      {revealed && (
        <div className={`rounded-xl px-4 py-3 text-sm ${isCorrect ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          <p className="font-semibold mb-1">{isCorrect ? t('library.questions.correct') : t('library.questions.incorrect')}</p>
          {question.explanation && <p className="leading-relaxed">{question.explanation}</p>}
        </div>
      )}

      {revealed && (
        <Button
          variant="link"
          onClick={() => { setSelected(null); setRevealed(false); }}
          className="text-xs text-slate-400 hover:text-slate-600"
        >
          {t('library.questions.tryAgain')}
        </Button>
      )}
    </div>
  );
};

// ── Mind Map Viewer ───────────────────────────────────────────────

const MindMapCard: React.FC<{ mindmap: LibraryMindMap; isPremium: boolean }> = ({ mindmap, isPremium }) => {
  const { t } = useTranslation('teaching');
  const [open, setOpen] = useState(false);

  if (mindmap.isPremium && !isPremium) {
    return (
      <div className="bg-slate-100 rounded-2xl border border-slate-200 p-5 flex items-center gap-4 opacity-75">
        <Lock size={20} className="text-slate-400 shrink-0" />
        <div>
          <p className="font-medium text-slate-600">{mindmap.title}</p>
          <p className="text-xs text-slate-400 mt-0.5">{t('library.mindmaps.premiumLocked')}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        className="bg-slate-100 rounded-2xl border border-slate-200 overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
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

      {open && mindmap.data && (
        <MindMapViewer
          data={mindmap.data as unknown as MindMapNode}
          title={mindmap.title}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

// ── Main Library Page ─────────────────────────────────────────────

/**
 * Radiologist-facing teaching library: tabbed posts/questions/mind maps,
 * gated by subscription (premium content shows locked with an upsell rather
 * than being hidden entirely). Subscribing routes through
 * {@link PaymentOtpModal}/`paymentsApi` — there's no free-subscribe path.
 */
const LibraryPage: React.FC = () => {
  const { t } = useTranslation('teaching');
  const navigate = useNavigate();
  const { user } = useAuth();
  const isRadiologist = user?.role === 'RADIOLOGIST';
  const [tab, setTab] = useState<Tab>('cases');
  const [posts, setPosts] = useState<LibraryPost[]>([]);
  const [questions, setQuestions] = useState<LibraryQuestion[]>([]);
  const [mindMaps, setMindMaps] = useState<LibraryMindMap[]>([]);
  const [cases, setCases] = useState<TeachingFavorite[]>([]);
  const [myFavorites, setMyFavorites] = useState<TeachingFavorite[]>([]);
  const [bookmarkingStudyId, setBookmarkingStudyId] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<LibrarySubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentPlan, setPaymentPlan] = useState<'MONTHLY' | 'YEARLY' | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('');

  const isPremium = Boolean(
    subscription?.isActive && subscription.expiresAt && new Date() < new Date(subscription.expiresAt)
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [p, q, m, s, c, f] = await Promise.allSettled([
        libraryApi.getPosts(),
        libraryApi.getQuestions().catch(() => []),
        libraryApi.getMindMaps().catch(() => []),
        libraryApi.getSubscription().catch(() => null),
        libraryApi.getPublicCases().catch(() => []),
        isRadiologist ? libraryApi.getMyFavorites().catch(() => []) : Promise.resolve([]),
      ]);
      if (p.status === 'fulfilled') setPosts(p.value);
      if (q.status === 'fulfilled') setQuestions(q.value as LibraryQuestion[]);
      if (m.status === 'fulfilled') setMindMaps(m.value as LibraryMindMap[]);
      if (s.status === 'fulfilled') setSubscription(s.value as LibrarySubscription | null);
      if (c.status === 'fulfilled') setCases(c.value as TeachingFavorite[]);
      if (f.status === 'fulfilled') setMyFavorites(f.value as TeachingFavorite[]);
    } finally {
      setLoading(false);
    }
  }, [isRadiologist]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const myFavoriteByStudyId = new Map(myFavorites.map(f => [f.studyId, f]));

  const handleToggleBookmark = async (favorite: TeachingFavorite) => {
    const studyId = favorite.studyId;
    const existing = myFavoriteByStudyId.get(studyId);
    setBookmarkingStudyId(studyId);
    try {
      if (existing) {
        await libraryApi.removeFavorite(existing.id);
        setMyFavorites(prev => prev.filter(f => f.id !== existing.id));
      } else {
        const created = await libraryApi.addFavorite(studyId);
        setMyFavorites(prev => [...prev, created]);
        toast.success(t('cases.bookmarkSuccess'));
      }
    } catch {
      toast.error(t('cases.bookmarkError'));
    } finally {
      setBookmarkingStudyId(null);
    }
  };

  const handleViewCase = (studyId: string) => {
    navigate(user?.role === 'REGISTRAR' ? `/registrar/cases/${studyId}` : `/radiologist/studies/${studyId}`);
  };

  // Opens the Bravo OTP payment modal for the chosen plan — the actual
  // subscription only activates once the payment is confirmed (see
  // handlePaymentSuccess below), not on this click.
  const handleSubscribe = (plan: 'MONTHLY' | 'YEARLY') => {
    setPaymentPlan(plan);
  };

  const handlePaymentSuccess = async () => {
    toast.success(t('library.subscription.activated'));
    setPaymentPlan(null);
    const s = await libraryApi.getSubscription().catch(() => null);
    setSubscription(s);
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count: number }[] = [
    { id: 'cases', label: t('cases.tabLabel'), icon: <Images size={16} />, count: cases.length },
    { id: 'posts', label: t('library.tabs.posts'), icon: <BookOpen size={16} />, count: posts.length },
    { id: 'mindmaps', label: t('library.tabs.mindmaps'), icon: <Brain size={16} />, count: mindMaps.length },
    { id: 'questions', label: t('library.tabs.questions'), icon: <HelpCircle size={16} />, count: questions.length },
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

  const filteredCases = categoryFilter
    ? cases.filter(c => {
        const term = categoryFilter.toLowerCase();
        return (
          c.study.modality?.toLowerCase().includes(term) ||
          c.study.modalitySubtype?.toLowerCase().includes(term) ||
          c.study.description?.toLowerCase().includes(term)
        );
      })
    : cases;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{t('library.title')}</h1>
        <p className="text-slate-500 text-sm mt-1">{t('library.subtitle')}</p>
      </div>

      <SubscriptionBanner sub={subscription} onSubscribe={handleSubscribe} subscribing={paymentPlan !== null} />

      {paymentPlan && (
        <PaymentOtpModal
          open
          onClose={() => setPaymentPlan(null)}
          title={paymentPlan === 'MONTHLY' ? t('library.subscription.monthlySubscriptionTitle') : t('library.subscription.yearlySubscriptionTitle')}
          amountLabel={paymentPlan === 'MONTHLY' ? t('library.subscription.payMonthly') : t('library.subscription.payYearly')}
          onInitiate={(accountId) => paymentsApi.initiateLibrarySubscriptionPayment(paymentPlan, accountId)}
          onSuccess={handlePaymentSuccess}
        />
      )}

      {/* Tabs + filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1 overflow-x-auto max-w-full">
          {tabs.map(t => (
            <Button
              key={t.id}
              variant="ghost"
              onClick={() => setTab(t.id)}
              className={`shrink-0 gap-1.5 rounded-lg text-sm whitespace-nowrap ${
                tab === t.id ? 'bg-slate-100 text-slate-800 shadow-sm hover:bg-slate-100' : 'text-slate-500 hover:text-slate-700 hover:bg-transparent'
              }`}
            >
              {t.icon}
              {t.label}
              {t.count > 0 && (
                <span className="ms-0.5 px-1.5 py-0.5 text-xs bg-blue-100 text-blue-600 rounded-full">{t.count}</span>
              )}
            </Button>
          ))}
        </div>

        <input
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          placeholder={(tab === 'cases' ? t('cases.searchPlaceholder') : t('library.filterPlaceholder')) as string}
          className="sm:ms-auto border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300 w-full sm:w-56"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Teaching Cases */}
          {tab === 'cases' && (
            <div className="space-y-4">
              {filteredCases.length === 0 ? (
                <div className="bg-slate-100 rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <Images size={40} className="mx-auto mb-3 opacity-40" />
                  <p>{t('cases.empty')}</p>
                </div>
              ) : (
                filteredCases.map(c => (
                  <CaseCard
                    key={c.id}
                    favorite={c}
                    canBookmark={isRadiologist}
                    isBookmarked={myFavoriteByStudyId.has(c.studyId)}
                    bookmarking={bookmarkingStudyId === c.studyId}
                    onToggleBookmark={() => handleToggleBookmark(c)}
                    onView={() => handleViewCase(c.studyId)}
                  />
                ))
              )}
            </div>
          )}

          {/* Posts */}
          {tab === 'posts' && (
            <div className="space-y-4">
              {filteredPosts.length === 0 ? (
                <div className="bg-slate-100 rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <BookOpen size={40} className="mx-auto mb-3 opacity-40" />
                  <p>{t('library.posts.empty')}</p>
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
                  {t('library.questions.premiumNotice')}
                </div>
              )}
              {filteredQuestions.length === 0 ? (
                <div className="bg-slate-100 rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <HelpCircle size={40} className="mx-auto mb-3 opacity-40" />
                  <p>{t('library.questions.empty')}</p>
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
                  {t('library.mindmaps.premiumNotice')}
                </div>
              )}
              {filteredMindMaps.length === 0 ? (
                <div className="bg-slate-100 rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
                  <Brain size={40} className="mx-auto mb-3 opacity-40" />
                  <p>{t('library.mindmaps.empty')}</p>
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
