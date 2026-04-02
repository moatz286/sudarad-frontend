import React, { useEffect, useState } from 'react';
import {
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  Box,
  Alert,
  Skeleton,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import * as slotsApi from '../../api/slots';
import * as studiesApi from '../../api/studies';
import type { Study } from '../../types';
import { format } from 'date-fns';

const AvailableStudies: React.FC = () => {
  const [studies, setStudies] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchAvailableStudies();
  }, []);

  const fetchAvailableStudies = async () => {
    try {
      const data = await slotsApi.getAvailableStudies();
      setStudies(data);
    } catch (err) {
      setError('Failed to load available studies');
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async (studyId: string) => {
    try {
      await studiesApi.claimStudy(studyId);
      fetchAvailableStudies();
    } catch (err) {
      setError('Failed to claim study');
    }
  };

  if (loading) {
    return (
      <Grid container spacing={3}>
        {[1, 2, 3].map((i) => (
          <Grid size={{ xs: 12, md: 6, lg: 4 }} key={i}>
            <Skeleton variant="rectangular" height={200} />
          </Grid>
        ))}
      </Grid>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!studies || studies.totalAvailableSlots === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="h6" color="textSecondary">
          No available studies at the moment
        </Typography>
      </Paper>
    );
  }

  const renderStudyCard = (study: Study) => (
    <Card key={study.id} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
          <Chip label={study.modality} size="small" color="primary" />
          {study.isUrgent && <Chip label="URGENT" size="small" color="error" />}
        </Box>
        
        <Typography variant="h6" gutterBottom>
          {study.patientName}
        </Typography>
        
        <Typography variant="body2" color="textSecondary" gutterBottom>
          ID: {study.patientId}
        </Typography>
        
        <Typography variant="body2" sx={{ mt: 1 }}>
          {study.description || 'No description'}
        </Typography>
        
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="textSecondary">
            Deadline: {format(new Date(study.deadline), 'PPp')}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Price: ${study.price}
          </Typography>
        </Box>
        
        <Button
          variant="contained"
          fullWidth
          sx={{ mt: 2 }}
          onClick={() => handleClaim(study.id)}
        >
          Claim Study
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Available Studies
      </Typography>
      
      {studies.totalAvailableSlots && (
        <Typography variant="subtitle1" color="textSecondary" gutterBottom>
          You have {studies.totalAvailableSlots} available slots
        </Typography>
      )}

      {studies.contracted && (
        <>
          <Typography variant="h6" sx={{ mt: 3, mb: 2 }}>
            Contracted Center Studies
          </Typography>
          <Grid container spacing={3}>
            {studies.contracted.studies.map((study: Study) => (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={study.id}>
                {renderStudyCard(study)}
              </Grid>
            ))}
          </Grid>
        </>
      )}

      {studies.public && (
        <>
          <Typography variant="h6" sx={{ mt: 3, mb: 2 }}>
            Public Marketplace Studies
          </Typography>
          <Grid container spacing={3}>
            {studies.public.studies.map((study: Study) => (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={study.id}>
                {renderStudyCard(study)}
              </Grid>
            ))}
          </Grid>
        </>
      )}

      {studies.studies && (
        <Grid container spacing={3}>
          {studies.studies.map((study: Study) => (
            <Grid size={{ xs: 12, md: 6, lg: 4 }} key={study.id}>
              {renderStudyCard(study)}
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};

export default AvailableStudies;