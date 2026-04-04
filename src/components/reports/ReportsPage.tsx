import React from 'react';
import { Link } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import type { Report } from '../../types';

const mockReports: Report[] = [
  {
    id: 'rep-001',
    studyId: 'STD-2024-001',
    radiologistId: 'rad-001',
    content: 'Findings: No significant abnormality. Impression: Normal study.',
    impression: 'Normal study.',
    status: 'FINAL',
    version: 1,
    createdAt: '2024-03-15T10:45:00Z',
    updatedAt: '2024-03-15T10:45:00Z',
  },
  {
    id: 'rep-002',
    studyId: 'STD-2024-002',
    radiologistId: 'rad-002',
    content: 'Findings: Mild degenerative changes. Impression: Degenerative spine disease.',
    impression: 'Degenerative spine disease.',
    status: 'DRAFT',
    version: 1,
    createdAt: '2024-03-18T14:12:00Z',
    updatedAt: '2024-03-18T14:12:00Z',
  },
  {
    id: 'rep-003',
    studyId: 'STD-2024-003',
    radiologistId: 'rad-003',
    content: 'Findings: Consolidation in left lower lobe. Impression: Pneumonia.',
    impression: 'Pneumonia.',
    status: 'AMENDED',
    version: 2,
    createdAt: '2024-03-20T09:05:00Z',
    updatedAt: '2024-03-21T08:30:00Z',
  },
];

const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role ?? 'MEDICAL_CENTER_ADMIN';
  const isRadiologist = role === 'RADIOLOGIST';
  const isAdmin = role === 'SYSTEM_ADMIN';

  const title = isAdmin ? 'All Reports' : isRadiologist ? 'My Reports' : 'Center Reports';
  const description = isAdmin
    ? 'Review all reports across the platform.'
    : isRadiologist
    ? 'Review reports you have authored and manage outstanding cases.'
    : 'Review the latest reports for your center and track report progress.';

  const buildReportLink = (reportId: string) => {
    if (isRadiologist) {
      return `/radiologist/reports/${reportId}`;
    }
    if (isAdmin) {
      return `/admin/reports/${reportId}`;
    }
    return `/center/reports/${reportId}`;
  };

  return (
    <Box className="space-y-6 p-6">
      <Box>
        <Typography variant="h4" component="h1" className="font-semibold text-slate-900">
          {title}
        </Typography>
        <Typography variant="body1" className="text-secondary-500 mt-2">
          {description}
        </Typography>
      </Box>

      <Box className="grid gap-4 lg:grid-cols-2">
        {mockReports.map((report) => (
          <Card key={report.id} className="overflow-hidden shadow-sm">
            <CardContent>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Typography variant="subtitle2" className="text-slate-500">
                    Report ID
                  </Typography>
                  <Typography className="font-medium text-secondary-900">{report.id}</Typography>
                </div>
                <Chip
                  label={report.status}
                  size="small"
                  color={report.status === 'FINAL' ? 'success' : report.status === 'DRAFT' ? 'warning' : 'default'}
                />
              </div>

              <div className="mt-4 space-y-2">
                <Typography variant="body2" className="text-secondary-500">
                  Study ID: {report.studyId}
                </Typography>
                <Typography variant="body2" className="text-secondary-500">
                  Version: {report.version}
                </Typography>
                <Typography variant="body2" className="text-secondary-500">
                  Submitted: {new Date(report.createdAt).toLocaleDateString()}
                </Typography>
                <Typography variant="body1" className="mt-3 text-slate-700 whitespace-pre-wrap">
                  {report.content.length > 120 ? `${report.content.slice(0, 120)}...` : report.content}
                </Typography>
              </div>

              <Box className="mt-5 flex flex-wrap items-center gap-3">
                <Button component={Link} to={buildReportLink(report.id)} variant="contained" size="small">
                  View Report
                </Button>
                <Button component={Link} to={isAdmin ? '/admin/reports' : isRadiologist ? '/radiologist/reports' : '/center/reports'} size="small">
                  Return to reports
                </Button>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
};

export default ReportsPage;
