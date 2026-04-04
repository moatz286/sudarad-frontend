import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, CircularProgress, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import * as reportsApi from '../../api/reports';
import type { Report } from '../../types';

const ReportDetails: React.FC = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role ?? 'MEDICAL_CENTER_ADMIN';
  const isRadiologist = role === 'RADIOLOGIST';
  const isAdmin = role === 'SYSTEM_ADMIN';

  const returnPath = isAdmin ? '/admin/reports' : isRadiologist ? '/radiologist/reports' : '/center/reports';

  useEffect(() => {
    const fetchReport = async () => {
      if (!reportId) return;
      setLoading(true);
      setError('');

      try {
        const data = await reportsApi.getReportById(reportId);
        setReport(data);
      } catch (fetchError) {
        console.error(fetchError);
        setError('Unable to load report details.');
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [reportId]);

  return (
    <Box className="space-y-6 p-6">
      <Box className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Typography variant="h4" component="h1" className="font-semibold text-slate-900">
            Report Details
          </Typography>
          <Typography variant="body2" className="text-secondary-500 mt-1">
            Review the selected report and view all submitted details.
          </Typography>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outlined" onClick={() => navigate(returnPath)}>
            Back to Reports
          </Button>
        </div>
      </Box>

      {loading ? (
        <Box className="flex items-center justify-center py-20">
          <CircularProgress />
        </Box>
      ) : error ? (
        <Typography className="text-rose-600">{error}</Typography>
      ) : report ? (
        <Card className="shadow-sm">
          <CardContent>
            <Box className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <Typography variant="h6" className="font-semibold text-slate-900">
                  {report.id}
                </Typography>
                <Typography variant="body2" className="text-secondary-500">
                  Study ID: {report.studyId}
                </Typography>
                <Typography variant="body2" className="text-secondary-500">
                  Version: {report.version}
                </Typography>
                <Typography variant="body2" className="text-secondary-500">
                  Updated: {new Date(report.updatedAt).toLocaleString()}
                </Typography>
              </div>
              <Chip
                label={report.status}
                color={report.status === 'FINAL' ? 'success' : report.status === 'DRAFT' ? 'warning' : 'default'}
                size="small"
              />
            </Box>

            <Box className="mt-6 space-y-5">
              <div>
                <Typography variant="subtitle2" className="text-secondary-500">
                  Report Content
                </Typography>
                <Typography className="mt-2 whitespace-pre-wrap text-slate-700">
                  {report.content}
                </Typography>
              </div>

              {report.impression && (
                <div>
                  <Typography variant="subtitle2" className="text-secondary-500">
                    Impression
                  </Typography>
                  <Typography className="mt-2 whitespace-pre-wrap text-slate-700">
                    {report.impression}
                  </Typography>
                </div>
              )}

              {report.findings && (
                <div>
                  <Typography variant="subtitle2" className="text-secondary-500">
                    Findings
                  </Typography>
                  <Typography className="mt-2 whitespace-pre-wrap text-slate-700">
                    {typeof report.findings === 'string'
                      ? report.findings
                      : JSON.stringify(report.findings, null, 2)}
                  </Typography>
                </div>
              )}
            </Box>
          </CardContent>
        </Card>
      ) : (
        <Typography className="text-secondary-500">No report selected.</Typography>
      )}
    </Box>
  );
};

export default ReportDetails;
