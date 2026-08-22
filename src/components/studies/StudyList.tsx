import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { format } from 'date-fns';
import type { Study } from '../../types';
import * as studiesApi from '../../api/studies';
import { useAuth } from '../../hooks/useAuth';
import api from '../../api/axios';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import { deleteStudy } from '../../api/studies';
import { EditStudyModal } from './EditStudyModal';
import { DeleteConfirmationModal } from '../common/DeleteConfirmationModal';
import PaymentOtpModal from '../common/PaymentOtpModal';
import { paymentsApi } from '../../api/payments';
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

const StudyList: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [studies, setStudies] = useState<Study[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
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

  const fetchStudies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let data;
      if (user?.role === 'MEDICAL_CENTER_ADMIN') {
        if (!centerId) {
          // Verification check already ran (verificationLoading is false by
          // the time this fires) and came back without a center id — a real
          // failure, not still-loading. Don't fall through to the
          // all-studies endpoint, which isn't authorized for this role.
          setStudies([]);
          setError('Unable to load your center. Please refresh or contact support.');
          return;
        }
        data = await studiesApi.getCenterStudies(centerId, filters);
      } else if (user?.role === 'RADIOLOGIST') {
        // Radiologist: use the my-studies endpoint (no ID parameter needed)
        const response = await api.get('/studies/radiologist/my-studies', { params: filters });
        data = response.data?.data || response.data;
      } else {
        // System admin: get all studies
        data = await studiesApi.getStudies(filters);
      }
      setStudies(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch studies:', err);
      setStudies([]);
      setError('Failed to load studies. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [filters, centerId, user?.role]);

  useEffect(() => {
    if (!verificationLoading) {
      fetchStudies();
    }
  }, [verificationLoading, fetchStudies]);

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

  const filteredStudies = useMemo(
    () =>
      studies.filter(
        (study) =>
          study.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          study.studyInstanceUID?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          study.patientId?.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [studies, searchTerm]
  );

  const paginatedStudies = filteredStudies.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const isCenterAdmin = user?.role === 'MEDICAL_CENTER_ADMIN';
  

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
      alert('Failed to delete study. Please try again.');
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
      alert('Failed to update study. Please try again.');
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
          <h1 className="text-3xl font-bold text-secondary-900">Studies</h1>
          <p className="mt-1 text-secondary-500">
            Track submitted cases, monitor reporting progress, and manage study actions.
          </p>
        </div>

        {isCenterAdmin && (
          <Button variant="primary" onClick={() => navigate('/center/upload')} className="inline-flex items-center gap-2">
            <FilePlus2 size={18} />
            Upload New Study
          </Button>
        )}
      </div>

      <div className="bg-linear-to-r from-blue-50 to-blue-100 border-l-4 border-blue-500 rounded-2xl p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-700">Study queue overview</p>
            <p className="mt-1 text-secondary-700">
              {filteredStudies.length} studies matched your current filters.
            </p>
          </div>
          <span className="badge-info self-start">{isCenterAdmin ? 'Center workflow' : 'Radiologist workflow'}</span>
        </div>
      </div>

      <div className="card p-6">
        <div className="mb-5 flex items-center gap-2">
          <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
            <Funnel size={18} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">Search & filters</h2>
            <p className="text-sm text-secondary-500">Narrow the list by patient, status, or modality.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <TextField
            fullWidth
            placeholder="Search by patient, ID, or UID"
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
            <InputLabel>Status</InputLabel>
            <Select
              value={filters.status}
              label="Status"
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="PENDING">Pending</MenuItem>
              <MenuItem value="CLAIMED">Claimed</MenuItem>
              <MenuItem value="IN_PROGRESS">In Progress</MenuItem>
              <MenuItem value="COMPLETED">Completed</MenuItem>
              <MenuItem value="REBOUND">Rebound</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth sx={inputSx}>
            <InputLabel>Modality</InputLabel>
            <Select
              value={filters.modality}
              label="Modality"
              onChange={(e) => setFilters({ ...filters, modality: e.target.value })}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="CT">CT</MenuItem>
              <MenuItem value="MRI">MRI</MenuItem>
              <MenuItem value="XRAY">X-Ray</MenuItem>
              <MenuItem value="FLUOROSCOPY">Fluoroscopy</MenuItem>
            </Select>
          </FormControl>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">Study queue</h2>
            <p className="text-sm text-secondary-500">Showing the most recent results for your current filters.</p>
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
              Retry
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="table-row">
                    <th className="table-header px-4 py-3 text-start">Study UID</th>
                    <th className="table-header px-4 py-3 text-start">Patient</th>
                    <th className="table-header px-4 py-3 text-start">Modality</th>
                    <th className="table-header px-4 py-3 text-start">Status</th>
                    <th className="table-header px-4 py-3 text-start">Deadline</th>
                    <th className="table-header px-4 py-3 text-start">Price</th>
                    <th className="table-header px-4 py-3 text-end">Actions</th>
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
                          <p className="text-xs text-secondary-500">ID: {study.patientId}</p>
                        </td>
                        <td className="px-4 py-4 text-sm">
                          <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', modalityClass(study.modality))}>
                            {study.modality}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={getStatusTone(study.status)}>{study.status}</span>
                            {study.isUrgent && <span className="badge-error">URGENT</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p
                            className={`text-sm ${new Date(study.deadline) < new Date() ? 'text-red-600' : 'text-secondary-700'
                              }`}
                          >
                            {format(new Date(study.deadline), 'MMM dd, yyyy HH:mm')}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-sm font-medium text-secondary-900">SDG {study.price}</td>
                        <td className="px-4 py-4 text-end">
                          <Button
                            variant="ghost"
                            icon
                            size="md"
                            onClick={(e) => handleMenuOpen(e, study)}
                            className="border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                            aria-label="Study actions"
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
                            <p className="text-secondary-500">No studies yet.</p>
                            {isCenterAdmin && (
                              <Button variant="primary"
                                onClick={() => navigate('/center/upload')}
                                className="inline-flex items-center gap-2"
                              >
                                <FilePlus2 size={16} />
                                Upload your first study
                              </Button>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-2">
                            <p className="text-secondary-500">No studies match your current filters.</p>
                            <Button
                              variant="link"
                              onClick={() => { setSearchTerm(''); setFilters({ status: '', modality: '' }); }}
                              className="text-sm font-medium text-blue-600 hover:text-blue-700"
                            >
                              Clear filters
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-100">
              <TablePagination
                rowsPerPageOptions={[5, 10, 25]}
                component="div"
                count={filteredStudies.length}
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
        PaperProps={{
          className: 'rounded-xl shadow-lg mt-1',
          sx: { minWidth: 180 }
        }}
      >
        <MenuItem onClick={handleViewStudy} className="rounded-lg m-1">
          <ListItemIcon>
            <View size={16} />
          </ListItemIcon>
          <ListItemText>View Details</ListItemText>
        </MenuItem>

        {isCenterAdmin && (
          <MenuItem onClick={() => selectedStudy && handleEditClick(selectedStudy)} className="rounded-lg m-1">
            <ListItemIcon>
              <Edit size={16} className="text-blue-600" />
            </ListItemIcon>
            <ListItemText>Edit Study</ListItemText>
          </MenuItem>
        )}

        {isCenterAdmin && (
          <MenuItem onClick={() => selectedStudy && handlePayClick(selectedStudy)} className="rounded-lg m-1">
            <ListItemIcon>
              <Wallet size={16} className="text-emerald-600" />
            </ListItemIcon>
            <ListItemText>Pay for Study</ListItemText>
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
            <ListItemText className="text-red-600">Delete Study</ListItemText>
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
              primary="Claim Study"
              secondary={!verificationStatus.isVerified ? "Verification required" : undefined}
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
              primary="Start Study"
              secondary={!verificationStatus.isVerified ? "Verification required" : undefined}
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
          title="Study Payment"
          amountLabel={`Pay SDG ${selectedStudyForAction.price} for study ${selectedStudyForAction.studyInstanceUID}.`}
          onInitiate={(accountId) => paymentsApi.initiateStudyPayment(selectedStudyForAction.id, accountId)}
          onSuccess={() => setPaymentModalOpen(false)}
        />
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-sm text-secondary-500">Visible studies</p>
          <p className="mt-2 text-2xl font-bold text-secondary-900">{filteredStudies.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-secondary-500">Pending cases</p>
          <p className="mt-2 text-2xl font-bold text-secondary-900">
            {studies.filter((study) => study.status === 'PENDING').length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-secondary-500">Completed reports</p>
          <p className="mt-2 text-2xl font-bold text-secondary-900">
            {studies.filter((study) => study.status === 'COMPLETED').length}
          </p>
        </div>
      </div>
    </motion.div>
  );
};

export default StudyList;