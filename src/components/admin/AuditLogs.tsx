import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TextField,
  InputAdornment,
  Box,
  Chip,
  IconButton,
  Button,
  Alert,
  LinearProgress,
  Tooltip,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stack,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material';
import {
  Search,
  Refresh,
  Visibility,
  History,
  Person,
  Event,
} from '@mui/icons-material';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import api from '../../api/axios';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';

interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
  };
}

/**
 * System-admin audit log viewer: a searchable, filterable (entity type,
 * action, date range), paginated table of platform actions, with a detail
 * dialog that diffs `oldValues`/`newValues` for a selected entry.
 */
const AuditLogs: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [filters, setFilters] = useState({
    entityType: 'all',
    action: 'all',
    startDate: null as Date | null,
    endDate: null as Date | null,
  });

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Strip 'all' sentinel values — sending entityType='all' to the backend
      // causes WHERE entityType = 'all' which always returns zero rows.
      const params: Record<string, string> = {};
      if (filters.entityType && filters.entityType !== 'all') params.entityType = filters.entityType;
      if (filters.action && filters.action !== 'all') params.action = filters.action;
      if (filters.startDate) params.startDate = (filters.startDate as Date).toISOString();
      if (filters.endDate) params.endDate = (filters.endDate as Date).toISOString();

      const response = await api.get('/audit-logs', { params });
      const data = response.data?.data || response.data || [];
      setLogs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
      setError(t('admin:auditLogs.loadError'));
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleViewDetails = (log: AuditLog) => {
    setSelectedLog(log);
    setDetailsOpen(true);
  };

  const getActionColor = (action: string): 'success' | 'info' | 'error' | 'primary' | 'secondary' | 'default' => {
    switch (action) {
      case 'CREATE': return 'success';
      case 'UPDATE': return 'info';
      case 'DELETE': return 'error';
      case 'LOGIN': return 'primary';
      case 'LOGOUT': return 'secondary';
      default: return 'default';
    }
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.user.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.user.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entityType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entityId.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesEntityType = filters.entityType === 'all' || log.entityType === filters.entityType;
    const matchesAction = filters.action === 'all' || log.action === filters.action;
    
    let matchesDate = true;
    if (filters.startDate) {
      matchesDate = matchesDate && new Date(log.createdAt) >= filters.startDate;
    }
    if (filters.endDate) {
      matchesDate = matchesDate && new Date(log.createdAt) <= filters.endDate;
    }
    
    return matchesSearch && matchesEntityType && matchesAction && matchesDate;
  });

  const entityTypes = ['User', 'Study', 'Report', 'Center', 'Radiologist'];
  const actions = ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'];

  const translateEntityType = (type: string): string =>
    entityTypes.includes(type) ? t(`admin:auditLogs.entityTypes.${type}`) : type;
  const translateAction = (action: string): string =>
    actions.includes(action) ? t(`admin:auditLogs.actionTypes.${action}`) : action;

  if (loading) return <LinearProgress />;

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
          <Typography variant="h4">{t('admin:auditLogs.title')}</Typography>
          <Tooltip title={t('admin:auditLogs.refresh')}>
            <IconButton onClick={fetchLogs}>
              <Refresh />
            </IconButton>
          </Tooltip>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                placeholder={t('admin:auditLogs.searchPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel>{t('admin:auditLogs.entityTypeLabel')}</InputLabel>
                <Select
                  value={filters.entityType}
                  label={t('admin:auditLogs.entityTypeLabel')}
                  onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
                >
                  <MenuItem value="all">{t('admin:auditLogs.allOption')}</MenuItem>
                  {entityTypes.map(type => (
                    <MenuItem key={type} value={type}>{translateEntityType(type)}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel>{t('admin:auditLogs.actionLabel')}</InputLabel>
                <Select
                  value={filters.action}
                  label={t('admin:auditLogs.actionLabel')}
                  onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                >
                  <MenuItem value="all">{t('admin:auditLogs.allOption')}</MenuItem>
                  {actions.map(action => (
                    <MenuItem key={action} value={action}>{translateAction(action)}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <DatePicker
                label={t('admin:auditLogs.fromDateLabel')}
                value={filters.startDate}
                onChange={(date) => setFilters({ ...filters, startDate: date })}
                slotProps={{ textField: { fullWidth: true, size: 'small' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <DatePicker
                label={t('admin:auditLogs.toDateLabel')}
                value={filters.endDate}
                onChange={(date) => setFilters({ ...filters, endDate: date })}
                slotProps={{ textField: { fullWidth: true, size: 'small' } }}
              />
            </Grid>
          </Grid>
        </Paper>

        {logs.length === 0 && !loading ? (
          <Paper sx={{ p: 8, textAlign: 'center' }}>
            <History sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" color="textSecondary">{t('admin:auditLogs.emptyTitle')}</Typography>
            <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.emptySubtitle')}</Typography>
          </Paper>
        ) : (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>{t('admin:auditLogs.timestampColumn')}</TableCell>
                  <TableCell>{t('admin:auditLogs.userColumn')}</TableCell>
                  <TableCell>{t('admin:auditLogs.actionColumn')}</TableCell>
                  <TableCell>{t('admin:auditLogs.entityTypeColumn')}</TableCell>
                  <TableCell>{t('admin:auditLogs.entityIdColumn')}</TableCell>
                  <TableCell>{t('admin:auditLogs.ipAddressColumn')}</TableCell>
                  <TableCell align="right">{t('admin:auditLogs.actionsColumn')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredLogs
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Event fontSize="small" color="action" />
                          <Typography variant="body2">
                            {format(new Date(log.createdAt), 'PPpp', { locale: dateFnsLocale() })}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Person fontSize="small" color="action" />
                          <Box>
                            <Typography variant="body2">
                              {log.user.firstName} {log.user.lastName}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {log.user.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={translateAction(log.action)}
                          size="small"
                          color={getActionColor(log.action)}
                        />
                      </TableCell>
                      <TableCell>{translateEntityType(log.entityType)}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontFamily="monospace">
                          {log.entityId.substring(0, 8)}...
                        </Typography>
                      </TableCell>
                      <TableCell>{log.ipAddress || t('admin:auditLogs.notAvailable')}</TableCell>
                      <TableCell align="right">
                        <Tooltip title={t('admin:auditLogs.viewDetails')}>
                          <IconButton size="small" onClick={() => handleViewDetails(log)}>
                            <Visibility />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
            <TablePagination
              rowsPerPageOptions={[5, 10, 25, 50]}
              component="div"
              count={filteredLogs.length}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(_e, p) => setPage(p)}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
            />
          </TableContainer>
        )}

        {/* Log Details Dialog */}
        <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} maxWidth="md" fullWidth>
          {selectedLog && (
            <>
              <DialogTitle>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <History color="primary" />
                  <Typography variant="h6">{t('admin:auditLogs.detailsTitle')}</Typography>
                </Box>
              </DialogTitle>
              <DialogContent>
                <Stack spacing={3} sx={{ mt: 2 }}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle1" gutterBottom>{t('admin:auditLogs.basicInformation')}</Typography>
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.timestamp')}</Typography>
                          <Typography variant="body1">{format(new Date(selectedLog.createdAt), 'PPpp', { locale: dateFnsLocale() })}</Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.action')}</Typography>
                          <Chip label={translateAction(selectedLog.action)} color={getActionColor(selectedLog.action)} />
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.entityType')}</Typography>
                          <Typography variant="body1">{translateEntityType(selectedLog.entityType)}</Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.entityId')}</Typography>
                          <Typography variant="body1" fontFamily="monospace">{selectedLog.entityId}</Typography>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>

                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle1" gutterBottom>{t('admin:auditLogs.userInformation')}</Typography>
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 4 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.name')}</Typography>
                          <Typography variant="body1">
                            {selectedLog.user.firstName} {selectedLog.user.lastName}
                          </Typography>
                        </Grid>
                        <Grid size={{ xs: 4 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.email')}</Typography>
                          <Typography variant="body1">{selectedLog.user.email}</Typography>
                        </Grid>
                        <Grid size={{ xs: 4 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.userId')}</Typography>
                          <Typography variant="body1" fontFamily="monospace">{selectedLog.userId}</Typography>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>

                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle1" gutterBottom>{t('admin:auditLogs.technicalDetails')}</Typography>
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.ipAddress')}</Typography>
                          <Typography variant="body1">{selectedLog.ipAddress || t('admin:auditLogs.notAvailable')}</Typography>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.userAgent')}</Typography>
                          <Typography variant="body1" noWrap>{selectedLog.userAgent || t('admin:auditLogs.notAvailable')}</Typography>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>

                  {(selectedLog.oldValues || selectedLog.newValues) && (
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="subtitle1" gutterBottom>{t('admin:auditLogs.changes')}</Typography>
                        <Grid container spacing={2}>
                          {selectedLog.oldValues && (
                            <Grid size={{ xs: 6 }}>
                              <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.previousValues')}</Typography>
                              <Paper variant="outlined" sx={{ p: 1, mt: 1, bgcolor: 'var(--color-slate-100, #f5f5f5)' }}>
                                <pre style={{ margin: 0, fontSize: '0.8rem' }}>
                                  {JSON.stringify(selectedLog.oldValues, null, 2)}
                                </pre>
                              </Paper>
                            </Grid>
                          )}
                          {selectedLog.newValues && (
                            <Grid size={{ xs: 6 }}>
                              <Typography variant="body2" color="textSecondary">{t('admin:auditLogs.newValues')}</Typography>
                              <Paper variant="outlined" sx={{ p: 1, mt: 1, bgcolor: 'var(--color-green-100, #e8f5e8)' }}>
                                <pre style={{ margin: 0, fontSize: '0.8rem' }}>
                                  {JSON.stringify(selectedLog.newValues, null, 2)}
                                </pre>
                              </Paper>
                            </Grid>
                          )}
                        </Grid>
                      </CardContent>
                    </Card>
                  )}
                </Stack>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setDetailsOpen(false)}>{t('common:actions.close')}</Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default AuditLogs;