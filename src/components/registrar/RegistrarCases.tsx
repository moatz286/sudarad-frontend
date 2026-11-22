import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { registrarApi } from '../../api/registrars';
import type { RegistrarCase } from '../../api/registrars';
import Button from '../common/Button';
import { formatDate } from '../../lib/formatters';

/** Lists the studies a registrar has been assigned by their supervising specialist, for drafting reports on. */
const RegistrarCases: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const navigate = useNavigate();
  const [cases, setCases] = useState<RegistrarCase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    registrarApi.getMyCases()
      .then(setCases)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">{t('dashboard:registrar.cases.title')}</h1>

      <div className="bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
        {cases.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <FileText size={40} className="mx-auto mb-3 opacity-40" />
            <p className="text-lg font-medium">{t('dashboard:registrar.cases.emptyTitle')}</p>
            <p className="text-sm mt-1">{t('dashboard:registrar.cases.emptySubtitle')}</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                <tr>
                  <th className="px-5 py-3 text-start">{t('dashboard:registrar.cases.table.patient')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard:registrar.cases.table.modality')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard:registrar.cases.table.center')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard:registrar.cases.table.date')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard:registrar.cases.table.status')}</th>
                  <th className="px-5 py-3 text-start">{t('dashboard:registrar.cases.table.action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cases.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3 font-medium text-slate-800">{c.study.patientName}</td>
                    <td className="px-5 py-3 text-slate-600">{c.study.modality}</td>
                    <td className="px-5 py-3 text-slate-500">{c.study.center?.name ?? '—'}</td>
                    <td className="px-5 py-3 text-slate-500">
                      {formatDate(c.study.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        c.study.status === 'COMPLETED'
                          ? 'bg-green-100 text-green-700'
                          : c.study.status === 'IN_PROGRESS'
                          ? 'bg-blue-100 text-blue-300'
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {t(`dashboard:registrar.cases.status.${c.study.status}`, { defaultValue: c.study.status })}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => navigate(`/registrar/cases/${c.studyId}`)}
                        className="rounded-lg py-1"
                      >
                        {t('dashboard:registrar.cases.writeReport')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            <div className="divide-y divide-slate-100 sm:hidden">
              {cases.map(c => (
                <div key={c.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">{c.study.patientName}</p>
                      <p className="text-xs text-slate-500">{formatDate(c.study.createdAt)}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      c.study.status === 'COMPLETED'
                        ? 'bg-green-100 text-green-700'
                        : c.study.status === 'IN_PROGRESS'
                        ? 'bg-blue-100 text-blue-300'
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {t(`dashboard:registrar.cases.status.${c.study.status}`, { defaultValue: c.study.status })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{c.study.modality}</span>
                      <span>{c.study.center?.name ?? '—'}</span>
                    </div>
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => navigate(`/registrar/cases/${c.studyId}`)}
                      className="shrink-0 rounded-lg py-1"
                    >
                      {t('dashboard:registrar.cases.writeReport')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RegistrarCases;
