import React, { useCallback, useEffect, useState } from 'react';
import {
  FormControl,
  InputAdornment,
  InputLabel,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Select,
  TablePagination,
  TextField,
} from '@mui/material';
import {
  AlertCircle,
  CheckCircle2,
  Edit,
  FilePlus2,
  Funnel,
  MoreHorizontal,
  Search,
  Stethoscope,
  View,
  Wallet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import type { Study } from '../../types';
import * as studiesApi from '../../api/studies';
import { useAuth } from '../../hooks/useAuth';
import api from '../../api/axios';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import { deleteStudy } from '../../api/studies';
import { EditStudyModal } from './EditStudyModal';
import { DeleteConfirmationModal } from '../common/DeleteConfirmationModal';
import PaymentOtpModal from '../common/PaymentOtpModal';
import { paymentsApi, saveCenterWallet, initiateWalletVerification } from '../../api/payments';
import { cn } from '../../lib/utils';
import Button from '../common/Button';

const inputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '0.9rem',
    backgroundColor: 'var(--color-slate-100, #111827)',
    color: 'var(--color-slate-700, #e2e8f0)',
    '& fieldset': { borderColor: 'var(--color-slate-200, #1e2d45)' },
    '&:hover fieldset': { borderColor: 'var(--color-slate-300, #243247)' },
  },
  '& .MuiInputLabel-root': { color: 'var(--color-slate-400, #94a3b8)' },
};

/**
 * Table/list of studies scoped to the current user's role (a center sees its
 * own studies, a radiologist sees claimed ones), with search/filter,
 * pagination, and role-gated actions: edit (with unsaved-metadata modal),
 * delete (with confirmation), and pay-to-unlock via {@link PaymentOtpModal}
 * for studies requiring payment before the report can be viewed.
 */
/** What the center owes the platform for a case: 23% of its full price
 *  (mirrors the backend's studyCenterCharge — a radiologist cancelling never discounts it). */
const platformCommission = (study: { price?: number | null }) =>
  (Math.round((study.price ?? 0) * 23) / 100).toFixed(2);

/** Radiologists and registrars never see a study's total price — only their own
 *  share of it, which the backend computes and sends as `myShare`. If it is
 *  missing we show a dash rather than falling back to the total. */
const studyAmount = (study: Study, shareOnly: boolean) => {
  if (!shareOnly) return `SDG ${study.price}`;
  return study.myShare != null ? `SDG ${study.myShare}` : '—';
};

const SEARCH_DEBOUNCE_MS = 400;

const StudyList: React.FC = () => {
  const { t } = useTranslation(['studies', 'common']);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [studies, setStudies] = useState<Study[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [meta, setMeta] = useState({ total: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    modality: '',
  });
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedStudy, setSelectedStudy] = useState<Study | null>(null);
  // centerId comes from useVerificationStatus rather than a separate fetch of
  // /centers/my-center here — this component and that hook used to each fetch
  // it independently, racing each other and occasionally leaving this page
  // stuck on its loading spinner forever (see UI_AUDIT.md).
  const { status: verificationStatus, loading: verificationLoading } = useVerificationStatus();
  const centerId = verificationStatus.centerId;
   const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedStudyForAction, setSelectedStudyForAction] = useState<Study | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // status/modality default to '' for the "All" filter option, but the
  // backend's FindStudiesQueryDto validates status against a real StudyStatus
  // enum (@IsOptional() only skips null/undefined, not an empty string) — an
  // unconverted '' 400s the whole request. Omit both when unset instead.
  const queryParams = {
    ...filters,
    status: filters.status || undefined,
    modality: filters.modality || undefined,
    search: searchTerm || undefined,
    page: page + 1,
    limit: rowsPerPage,
  };

  const fetchStudies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (user?.role === 'MEDICAL_CENTER_ADMIN') {
        if (!centerId) {
          // Verification check already ran (verificationLoading is false by
          // the time this fires) and came back without a center id — a real
          // failure, not still-loading. Don't fall through to the
          // all-studies endpoint, which isn't authorized for this role.
          setStudies([]);
          setError(t('studies:list.unableToLoadCenter'));
          return;
        }
        const { data, meta: pageMeta } = await studiesApi.getCenterStudies(centerId, queryParams);
        setStudies(data);
        setMeta(pageMeta);
      } else if (user?.role === 'RADIOLOGIST') {
        // Radiologist: use the my-studies endpoint (no ID parameter needed)
        const response = await api.get('/studies/radiologist/my-studies', { params: queryParams });
        const data = Array.isArray(response.data?.data) ? response.data.data : [];
        setStudies(data);
        setMeta(response.data?.meta ?? { total: data.length });
      } else {
        // System admin: get all studies
        const { data, meta: pageMeta } = await studiesApi.getStudies(queryParams);
        setStudies(data);
        setMeta(pageMeta);
      }
    } catch (err) {
      console.error('Failed to fetch studies:', err);
      setStudies([]);
      setError(t('studies:list.failedToLoad'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, searchTerm, page, rowsPerPage, centerId, user?.role, t]);

  // Debounced so typing in the search box doesn't fire a request per keystroke.
  useEffect(() => {
    if (verificationLoading) return;
    const timeout = setTimeout(fetchStudies, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [verificationLoading, fetchStudies]);

  // A search/filter change starts back at page 0 — a stale page number from
  // a wider result set could otherwise land past the end of a narrower one.
  useEffect(() => {
    setPage(0);
  }, [searchTerm, filters]);

  // Re-fetch when navigated here after an upload
  useEffect(() => {
    const state = location.state as { refresh?: boolean } | null;
    if (state?.refresh && !verificationLoading) {
      fetchStudies();
      // Clear the state so a back-navigation doesn't re-trigger
      window.history.replaceState({}, '');
    }
  }, [location.state, verificationLoading, fetchStudies]);

  const handleChangePage = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, study: Study) => {
    setAnchorEl(event.currentTarget);
    setSelectedStudy(study);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedStudy(null);
  };

  const handleViewStudy = () => {
    if (selectedStudy) {
      navigate(`/${user?.role === 'RADIOLOGIST' ? 'radiologist' : 'center'}/studies/${selectedStudy.id}`);
    }
    handleMenuClose();
  };

  const handleClaimStudy = async () => {
    if (selectedStudy) {
      try {
        await studiesApi.claimStudy(selectedStudy.id);
        fetchStudies();
      } catch (error) {
        console.error('Failed to claim study:', error);
      }
    }
    handleMenuClose();
  };

  const handleStartStudy = async () => {
    if (selectedStudy) {
      try {
        await studiesApi.startStudy(selectedStudy.id);
        fetchStudies();
      } catch (error) {
        console.error('Failed to start study:', error);
      }
    }
    handleMenuClose();
  };

  const getStatusTone = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'badge-warning';
      case 'CLAIMED':
      case 'IN_PROGRESS':
        return 'badge-info';
      case 'COMPLETED':
        return 'badge-success';
      case 'REBOUND':
        return 'badge-error';
      default:
        return 'badge-info';
    }
  };

  const MODALITY_COLORS: Record<string, string> = {
    CT: 'bg-cyan-500/15 text-cyan-300',
    MRI: 'bg-blue-500/15 text-blue-300',
    XRAY: 'bg-purple-500/15 text-purple-300',
    FLUOROSCOPY: 'bg-emerald-500/15 text-emerald-300',
  };

  const modalityClass = (modality: string) =>
    MODALITY_COLORS[modality] ?? 'bg-secondary-100 text-secondary-400';

  // Filtering/search/pagination all happen server-side now — patientName is
  // encrypted at rest, so a client-side substring match over it is no longer
  // possible anyway (see StudyFilters.search on the API client).
  const paginatedStudies = studies;
  const isCenterAdmin = user?.role === 'MEDICAL_CENTER_ADMIN';
  const seesShareOnly = user?.role === 'RADIOLOGIST' || user?.role === 'REGISTRAR';
  

  const handleEditClick = (study: Study) => {
    setSelectedStudyForAction(study);
    setEditModalOpen(true);
    handleMenuClose();
  };

  const handlePayClick = (study: Study) => {
    setSelectedStudyForAction(study);
    setPaymentModalOpen(true);
    handleMenuClose();
  };

  const handleDeleteClick = (study: Study) => {
    setSelectedStudyForAction(study);
    setDeleteModalOpen(true);
    handleMenuClose();
  };

  const handleConfirmDelete = async () => {
    if (!selectedStudyForAction) return;
    
    setIsDeleting(true);
    try {
      await deleteStudy(selectedStudyForAction.id);
      await fetchStudies();
      setDeleteModalOpen(false);
      setSelectedStudyForAction(null);
    } catch (error) {
      console.error('Failed to delete study:', error);
      alert(t('studies:list.failedToDelete'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmEdit = async (data: Partial<Study>) => {
    if (!selectedStudyForAction) return;
    
    setIsSaving(true);
    try {
      await studiesApi.updateStudy(selectedStudyForAction.id, data);
      await fetchStudies();
      setEditModalOpen(false);
      setSelectedStudyForAction(null);
    } catch (error) {
      console.error('Failed to update study:', error);
      alert(t('studies:list.failedToUpdate'));
    } finally {
      setIsSaving(false);
    }
  };

  if (verificationLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('studies:list.title')}</h1>
          <p className="mt-1 text-secondary-500">
            {t('studies:list.subtitle')}
          </p>
        </div>

        {isCenterAdmin && (
          <Button variant="primary" onClick={() => navigate('/center/upload')} className="inline-flex items-center gap-2">
            <FilePlus2 size={18} />
            {t('studies:list.uploadNew')}
          </Button>
        )}
      </div>

      <div className="bg-linear-to-r from-blue-50 to-blue-100 border-s-4 border-blue-500 rounded-2xl p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-300">{t('studies:list.queueOverview')}</p>
            <p className="mt-1 text-secondary-700">
              {t('studies:list.matchedFilters', { count: meta.total })}
            </p>
          </div>
          <span className="badge-info self-start">{isCenterAdmin ? t('studies:list.centerWorkflow') : t('studies:list.radiologistWorkflow')}</span>
        </div>
      </div>

      <div className="card p-6">
        <div className="mb-5 flex items-center gap-2">
          <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
            <Funnel size={18} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">{t('studies:list.searchFilters')}</h2>
            <p className="text-sm text-secondary-500">{t('studies:list.narrowBy')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <TextField
            fullWidth
            placeholder={t('studies:list.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={inputSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} />
                </InputAdornment>
              ),
            }}
          />

          <FormControl fullWidth sx={inputSx}>
            <InputLabel>{t('studies:list.status')}</InputLabel>
            <Select
              value={filters.status}
              label={t('studies:list.status')}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <MenuItem value="">{t('studies:list.all')}</MenuItem>
              <MenuItem value="PENDING">{t('studies:list.statusPending')}</MenuItem>
              <MenuItem value="CLAIMED">{t('studies:list.statusClaimed')}</MenuItem>
              <MenuItem value="IN_PROGRESS">{t('studies:list.statusInProgress')}</MenuItem>
              <MenuItem value="COMPLETED">{t('studies:list.statusCompleted')}</MenuItem>
              <MenuItem value="REBOUND">{t('studies:list.statusRebound')}</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth sx={inputSx}>
            <InputLabel>{t('studies:list.modality')}</InputLabel>
            <Select
              value={filters.modality}
              label={t('studies:list.modality')}
              onChange={(e) => setFilters({ ...filters, modality: e.target.value })}
            >
              <MenuItem value="">{t('studies:list.all')}</MenuItem>
              <MenuItem value="CT">CT</MenuItem>
              <MenuItem value="MRI">MRI</MenuItem>
              <MenuItem value="XRAY">{t('studies:list.modalityXray')}</MenuItem>
              <MenuItem value="FLUOROSCOPY">{t('studies:list.modalityFluoroscopy')}</MenuItem>
            </Select>
          </FormControl>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">{t('studies:list.studyQueue')}</h2>
            <p className="text-sm text-secondary-500">{t('studies:list.showingResults')}</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center px-6 py-16">
            <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <AlertCircle size={28} className="text-red-500" />
            <p className="text-secondary-700">{error}</p>
            <Button variant="secondary" onClick={fetchStudies} >
              {t('studies:list.retry')}
            </Button>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full">
                <thead>
                  <tr className="table-row">
                    <th className="table-header px-4 py-3 text-start">{t('studies:list.studyUidColumn')}</th>
                    <th className="table-header px-4 py-3 text-start">{t('studies:list.patientColumn')}</th>
                    <th className="table-header px-4 py-3 text-start">{t('studies:list.modalityColumn')}</th>
                    <th className="table-header px-4 py-3 text-start">{t('studies:list.statusColumn')}</th>
                    <th className="table-header px-4 py-3 text-start">{t('studies:list.deadlineColumn')}</th>
                    <th className="table-header px-4 py-3 text-start">
                      {seesShareOnly ? t('studies:list.shareColumn', 'Your share') : t('studies:list.priceColumn')}
                    </th>
                    <th className="table-header px-4 py-3 text-end">{t('studies:list.actionsColumn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedStudies.length > 0 ? (
                    paginatedStudies.map((study) => (
                      <tr key={study.id} className="table-row">
                        <td className="px-4 py-4 text-sm text-secondary-900">
                          <div className="max-w-48 truncate">{study.studyInstanceUID}</div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-medium text-secondary-900">{study.patientName}</p>
                          <p className="text-xs text-secondary-500">{t('studies:list.patientIdPrefix', { id: study.patientId })}</p>
                        </td>
                        <td className="px-4 py-4 text-sm">
                          <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', modalityClass(study.modality))}>
                            {study.modality}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={getStatusTone(study.status)}>{study.status}</span>
                            {study.isUrgent && <span className="badge-error">{t('studies:list.urgent')}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p
                            className={`text-sm ${new Date(study.deadline) < new Date() ? 'text-red-600' : 'text-secondary-700'
                              }`}
                          >
                            {format(new Date(study.deadline), 'MMM dd, yyyy HH:mm', { locale: dateFnsLocale() })}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-sm font-medium text-secondary-900">{studyAmount(study, seesShareOnly)}</td>
                        <td className="px-4 py-4 text-end">
                          <Button
                            variant="ghost"
                            icon
                            size="md"
                            onClick={(e) => handleMenuOpen(e, study)}
                            className="border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                            aria-label={t('studies:list.studyActions')}
                          >
                            <MoreHorizontal size={18} />
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        {studies.length === 0 ? (
                          <div className="flex flex-col items-center gap-3">
                            <p className="text-secondary-500">{t('studies:list.noStudiesYet')}</p>
                            {isCenterAdmin && (
                              <Button variant="primary"
                                onClick={() => navigate('/center/upload')}
                                className="inline-flex items-center gap-2"
                              >
                                <FilePlus2 size={16} />
                                {t('studies:list.uploadFirstStudy')}
                              </Button>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-2">
                            <p className="text-secondary-500">{t('studies:list.noStudiesMatch')}</p>
                            <Button
                              variant="link"
                              onClick={() => { setSearchTerm(''); setFilters({ status: '', modality: '' }); }}
                              className="text-sm font-medium text-blue-600 hover:text-blue-400"
                            >
                              {t('studies:list.clearFilters')}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-50 sm:hidden">
              {paginatedStudies.length > 0 ? (
                paginatedStudies.map((study) => (
                  <div key={study.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-secondary-900">{study.patientName}</p>
                        <p className="text-xs text-secondary-500">{t('studies:list.patientIdPrefix', { id: study.patientId })}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <span className={getStatusTone(study.status)}>{study.status}</span>
                        {study.isUrgent && <span className="badge-error">{t('studies:list.urgent')}</span>}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', modalityClass(study.modality))}>
                          {study.modality}
                        </span>
                        <span className="text-sm font-medium text-secondary-900">{studyAmount(study, seesShareOnly)}</span>
                      </div>
                      <Button
                        variant="ghost"
                        icon
                        size="md"
                        onClick={(e) => handleMenuOpen(e, study)}
                        className="shrink-0 border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                        aria-label={t('studies:list.studyActions')}
                      >
                        <MoreHorizontal size={18} />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="truncate">{study.studyInstanceUID}</span>
                      <span className={new Date(study.deadline) < new Date() ? 'text-red-600' : undefined}>
                        {format(new Date(study.deadline), 'MMM dd, yyyy HH:mm', { locale: dateFnsLocale() })}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-12 text-center">
                  {studies.length === 0 ? (
                    <div className="flex flex-col items-center gap-3">
                      <p className="text-secondary-500">{t('studies:list.noStudiesYet')}</p>
                      {isCenterAdmin && (
                        <Button variant="primary"
                          onClick={() => navigate('/center/upload')}
                          className="inline-flex items-center gap-2"
                        >
                          <FilePlus2 size={16} />
                          {t('studies:list.uploadFirstStudy')}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-secondary-500">{t('studies:list.noStudiesMatch')}</p>
                      <Button
                        variant="link"
                        onClick={() => { setSearchTerm(''); setFilters({ status: '', modality: '' }); }}
                        className="text-sm font-medium text-blue-600 hover:text-blue-400"
                      >
                        {t('studies:list.clearFilters')}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100">
              <TablePagination
                rowsPerPageOptions={[5, 10, 25]}
                component="div"
                count={meta.total}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
              />
            </div>
          </>
        )}
      </div>

       <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          className: 'rounded-xl shadow-lg mt-1',
          sx: { minWidth: 180 }
        }}
      >
        <MenuItem onClick={handleViewStudy} className="rounded-lg m-1">
          <ListItemIcon>
            <View size={16} />
          </ListItemIcon>
          <ListItemText>{t('studies:list.viewDetails')}</ListItemText>
        </MenuItem>

        {isCenterAdmin && (
          <MenuItem onClick={() => selectedStudy && handleEditClick(selectedStudy)} className="rounded-lg m-1">
            <ListItemIcon>
              <Edit size={16} className="text-blue-600" />
            </ListItemIcon>
            <ListItemText>{t('studies:list.editStudy')}</ListItemText>
          </MenuItem>
        )}

        {isCenterAdmin && (
          <MenuItem onClick={() => selectedStudy && handlePayClick(selectedStudy)} className="rounded-lg m-1">
            <ListItemIcon>
              <Wallet size={16} className="text-emerald-600" />
            </ListItemIcon>
            <ListItemText>{t('studies:list.payForStudy')}</ListItemText>
          </MenuItem>
        )}

        {isCenterAdmin && (
          <MenuItem 
            onClick={() => selectedStudy && handleDeleteClick(selectedStudy)} 
            className="rounded-lg m-1 text-red-600 hover:bg-red-50"
          >
            <ListItemIcon>
              <span className="text-red-500">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
              </span>
            </ListItemIcon>
            <ListItemText className="text-red-600">{t('studies:list.deleteStudy')}</ListItemText>
          </MenuItem>
        )}

        {user?.role === 'RADIOLOGIST' && selectedStudy?.status === 'PENDING' && (
          <MenuItem
            onClick={handleClaimStudy}
            disabled={!verificationStatus.isVerified}
          >
            <ListItemIcon>
              <Stethoscope size={16} className={!verificationStatus.isVerified ? 'text-secondary-400' : ''} />
            </ListItemIcon>
            <ListItemText
              primary={t('studies:list.claimStudy')}
              secondary={!verificationStatus.isVerified ? t('studies:list.verificationRequired') : undefined}
            />
          </MenuItem>
        )}

        {user?.role === 'RADIOLOGIST' && selectedStudy?.status === 'CLAIMED' && (
          <MenuItem
            onClick={handleStartStudy}
            disabled={!verificationStatus.isVerified}
          >
            <ListItemIcon>
              <CheckCircle2 size={16} className={!verificationStatus.isVerified ? 'text-secondary-400' : ''} />
            </ListItemIcon>
            <ListItemText
              primary={t('studies:list.startStudy')}
              secondary={!verificationStatus.isVerified ? t('studies:list.verificationRequired') : undefined}
            />
          </MenuItem>
        )}
      </Menu>
         {/* Custom Modals */}
      <DeleteConfirmationModal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        patientName={selectedStudyForAction?.patientName || ''}
        isDeleting={isDeleting}
      />

      <EditStudyModal
        open={editModalOpen}
        study={selectedStudyForAction}
        onClose={() => setEditModalOpen(false)}
        onSave={handleConfirmEdit}
        isSaving={isSaving}
      />

      {paymentModalOpen && selectedStudyForAction && (
        <PaymentOtpModal
          open
          onClose={() => setPaymentModalOpen(false)}
          title={t('studies:list.studyPayment')}
          amountLabel={t('studies:list.payAmountLabel', { price: platformCommission(selectedStudyForAction), uid: selectedStudyForAction.studyInstanceUID })}
          askAccount={false}
          onSaveWallet={saveCenterWallet}
          onInitiateVerification={initiateWalletVerification}
          onInitiate={() => paymentsApi.initiateStudyPayment(selectedStudyForAction.id)}
          onSuccess={() => setPaymentModalOpen(false)}
        />
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-sm text-secondary-500">{t('studies:list.visibleStudies')}</p>
          <p className="mt-2 text-2xl font-bold text-secondary-900">{meta.total}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-secondary-500">{t('studies:list.pendingCases')}</p>
          <p className="mt-2 text-2xl font-bold text-secondary-900">
            {studies.filter((study) => study.status === 'PENDING').length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-secondary-500">{t('studies:list.completedReports')}</p>
          <p className="mt-2 text-2xl font-bold text-secondary-900">
            {studies.filter((study) => study.status === 'COMPLETED').length}
          </p>
        </div>
      </div>
    </motion.div>
  );
};

export default StudyList;