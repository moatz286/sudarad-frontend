import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Search, BookOpen, Eye, ThumbsUp } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { KbArticle } from '../../../api/support';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

const CATEGORIES = ['GETTING_STARTED', 'UPLOAD_METHODS', 'SCANNER_CONFIG', 'STUDY_REQUESTS', 'VIEWER', 'TROUBLESHOOTING', 'BILLING'] as const;

/** Public-facing knowledge base browser (search + category filter) for centers; renders the Arabic `titleAr`/`contentAr` fields when the UI language is Arabic, falling back to English if untranslated. */
const HelpCenterPage: React.FC = () => {
  const { t, i18n } = useTranslation('support');
  const isArabic = i18n.language === 'ar';
  const [articles, setArticles] = useState<KbArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState<KbArticle | null>(null);

  // setLoading(true) must re-arm on every search/category change; genuine
  // refetch-on-filter-change, not redundant.
  useEffect(() => {
    setLoading(true);
    supportApi.listKbArticles({ search: search || undefined, category: category || undefined })
      .then(setArticles)
      .finally(() => setLoading(false));
  }, [search, category]);

  const openArticle = async (slug: string) => {
    const article = await supportApi.getKbArticle(slug);
    setSelected(article);
  };

  if (selected) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto space-y-4">
        <Button variant="link" onClick={() => setSelected(null)} className="text-sm text-secondary-400 hover:text-secondary-200">{t('helpCenter.backToHelpCenter')}</Button>
        <h1 className="text-xl font-semibold text-secondary-900">{isArabic && selected.titleAr ? selected.titleAr : selected.title}</h1>
        <div className="card p-6 whitespace-pre-wrap text-sm text-secondary-300 leading-relaxed">{isArabic && selected.contentAr ? selected.contentAr : selected.content}</div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-secondary-400">{t('helpCenter.wasThisHelpful')}</span>
          <Button variant="secondary" onClick={() => supportApi.markArticleHelpful(selected.slug, true)} className="text-xs py-1.5 px-3 flex items-center gap-1"><ThumbsUp size={12} /> {t('helpCenter.yes')}</Button>
          <Button variant="secondary" onClick={() => supportApi.markArticleHelpful(selected.slug, false)} className="text-xs py-1.5 px-3">{t('helpCenter.no')}</Button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <h1 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
        <BookOpen size={22} className="text-blue-500" /> {t('helpCenter.title')}
      </h1>

      <div className="relative">
        <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-500" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('helpCenter.searchPlaceholder')} className="w-full border border-slate-200 rounded-xl ps-9 pe-3 py-2.5 text-sm bg-slate-50 text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <Button variant="ghost" size="xs" onClick={() => setCategory('')} className={cn('rounded-xl whitespace-nowrap', !category ? 'bg-blue-600 text-white hover:bg-blue-600' : 'bg-slate-800 text-secondary-400')}>{t('helpCenter.categoryAll')}</Button>
        {CATEGORIES.map((c) => (
          <Button key={c} variant="ghost" size="xs" onClick={() => setCategory(c)} className={cn('rounded-xl whitespace-nowrap', category === c ? 'bg-blue-600 text-white hover:bg-blue-600' : 'bg-slate-800 text-secondary-400')}>
            {t(`helpCenter.categories.${c}`)}
          </Button>
        ))}
      </div>

      {loading && <p className="text-secondary-500">{t('helpCenter.loading')}</p>}
      {!loading && articles.length === 0 && <p className="text-secondary-500">{t('helpCenter.noArticlesFound')}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {articles.map((a) => {
          const total = a.helpful + a.notHelpful;
          const ratio = total > 0 ? Math.round((a.helpful / total) * 100) : null;
          return (
            <div key={a.id} onClick={() => openArticle(a.slug)} className="card p-4 space-y-2 cursor-pointer hover:border-blue-500/50">
              <span className="badge-info">{t(`helpCenter.categories.${a.category}`)}</span>
              <p className="font-medium text-secondary-100 text-sm">{isArabic && a.titleAr ? a.titleAr : a.title}</p>
              <div className="flex items-center gap-3 text-xs text-secondary-500">
                <span className="flex items-center gap-1"><Eye size={12} /> {a.viewCount}</span>
                {ratio !== null && <span>{t('helpCenter.helpfulPercent', { percent: ratio })}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default HelpCenterPage;
