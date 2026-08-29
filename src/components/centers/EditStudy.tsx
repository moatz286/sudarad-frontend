import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { TextField, Button, FormControlLabel, Checkbox, MenuItem, Alert } from '@mui/material';
import { useForm } from 'react-hook-form';
import { getStudyById, updateStudy } from '../../api/studies';
import { motion } from 'framer-motion';
import AppButton from '../common/Button';

/** Form for editing a study's metadata (patient/clinical fields) after upload, using `react-hook-form` seeded from the fetched study via `reset()`. */
const EditStudy: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const fetchStudy = useCallback(async () => {
    try {
      const study = await getStudyById(id!);
      reset(study);
    } catch {
      setError('Failed to load study');
    } finally {
      setLoading(false);
    }
  }, [id, reset]);

  useEffect(() => {
    fetchStudy();
  }, [fetchStudy]);

  const onSubmit = async (data: Record<string, unknown>) => {
    try {
      await updateStudy(id!, data);
      navigate('/center/studies');
    } catch {
      setError('Failed to update study');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto">
      <AppButton
        variant="link"
        onClick={() => navigate('/center/studies')}
        className="mb-6 gap-2 text-sm font-medium text-secondary-500 hover:text-secondary-700"
      >
        <ArrowLeft size={16} />
        Back to Studies
      </AppButton>

      <div className="card p-6">
        <h1 className="text-2xl font-bold text-secondary-900 mb-6">Edit Study</h1>

        {error && (
          <Alert severity="error" className="mb-4" onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <TextField
            fullWidth
            label="Patient Name"
            {...register('patientName', { required: 'Patient name is required' })}
            error={!!errors.patientName}
            helperText={errors.patientName?.message as string}
          />
          <TextField
            fullWidth
            label="Patient ID"
            {...register('patientId', { required: 'Patient ID is required' })}
            error={!!errors.patientId}
            helperText={errors.patientId?.message as string}
          />
          <TextField
            fullWidth
            label="Patient Age"
            type="number"
            {...register('patientAge')}
          />
          <TextField
            fullWidth
            label="Patient Gender"
            select
            {...register('patientGender')}
          >
            <MenuItem value="">Not specified</MenuItem>
            <MenuItem value="M">Male</MenuItem>
            <MenuItem value="F">Female</MenuItem>
            <MenuItem value="O">Other</MenuItem>
          </TextField>
          <TextField
            fullWidth
            label="Modality"
            select
            {...register('modality', { required: 'Modality is required' })}
            error={!!errors.modality}
            helperText={errors.modality?.message as string}
          >
            <MenuItem value="CT">CT</MenuItem>
            <MenuItem value="MRI">MRI</MenuItem>
            <MenuItem value="XRAY">X-Ray</MenuItem>
            <MenuItem value="FLUOROSCOPY">Fluoroscopy</MenuItem>
            <MenuItem value="US">Ultrasound</MenuItem>
          </TextField>
          <TextField
            fullWidth
            label="Description"
            multiline
            rows={3}
            {...register('description')}
          />
          <FormControlLabel
            control={<Checkbox {...register('isTumorCase')} />}
            label="Tumor Case (36-hour deadline)"
          />

          <div className="flex justify-end gap-3 pt-4">
            <Button onClick={() => navigate('/center/studies')}>Cancel</Button>
            <Button type="submit" variant="contained" className="btn-primary">
              <Save size={16} className="mr-2" />
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </motion.div>
  );
};

export default EditStudy;