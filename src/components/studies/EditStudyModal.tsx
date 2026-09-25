import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  FormControlLabel,
  Checkbox,
  MenuItem,
  IconButton,
} from '@mui/material';
import { X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { Study } from '../../types';

interface EditStudyModalProps {
  open: boolean;
  study: Study | null;
  onClose: () => void;
  onSave: (data: Partial<Study>) => void;
  isSaving?: boolean;
}

/** Modal form for editing a study's metadata fields, re-seeding via `reset(study)` whenever a different `study` opens while `open`. `onSave` receives just the changed form data — the caller performs the actual API call. */
export const EditStudyModal: React.FC<EditStudyModalProps> = ({
  open, 
  study, 
  onClose, 
  onSave,
  isSaving = false 
}) => {
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm({
    defaultValues: study ?? undefined
  });

  React.useEffect(() => {
    if (study && open) {
      reset({ ...study, patientIdType: study.patientIdType ?? 'NATIONAL_ID' });
    }
  }, [study, open, reset]);

  const patientIdType = watch('patientIdType');

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        className: 'rounded-2xl',
      }}
    >
      <DialogTitle className="flex items-center justify-between border-b border-gray-200 pb-3">
        <span className="text-xl font-semibold text-gray-800">Edit Study</span>
        <IconButton onClick={onClose} size="small">
          <X size={20} />
        </IconButton>
      </DialogTitle>
      
      <form onSubmit={handleSubmit(onSave)}>
        <DialogContent className="space-y-4 mt-4">
          <TextField
            fullWidth
            label="Patient Name"
            {...register('patientName', { required: 'Patient name is required' })}
            error={!!errors.patientName}
            helperText={errors.patientName?.message as string}
            className="rounded-xl"
            sx={{
              '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' }
            }}
          />
          
          <TextField
            fullWidth
            label="Patient ID"
            {...register('patientId', { required: 'Patient ID is required' })}
            error={!!errors.patientId}
            helperText={errors.patientId?.message as string}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
          />
          
          <div className="grid grid-cols-2 gap-4">
            <TextField
              fullWidth
              label="Patient Age"
              type="number"
              {...register('patientAge')}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
            />
            
            <TextField
              fullWidth
              label="Patient Gender"
              select
              {...register('patientGender')}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
            >
              <MenuItem value="">Not specified</MenuItem>
              <MenuItem value="M">Male</MenuItem>
              <MenuItem value="F">Female</MenuItem>
              <MenuItem value="O">Other</MenuItem>
            </TextField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <TextField
              fullWidth
              label="ID Type"
              select
              defaultValue="NATIONAL_ID"
              {...register('patientIdType')}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
            >
              <MenuItem value="NATIONAL_ID">National ID</MenuItem>
              <MenuItem value="PASSPORT">Passport</MenuItem>
              <MenuItem value="GUARDIAN_ID">Guardian ID</MenuItem>
            </TextField>

            {patientIdType === 'GUARDIAN_ID' && (
              <TextField
                fullWidth
                label="Guardian Relationship"
                placeholder="e.g. father, mother, legal guardian"
                {...register('guardianRelationship', {
                  required: patientIdType === 'GUARDIAN_ID' ? 'Guardian relationship is required when ID type is Guardian ID' : false,
                })}
                error={!!errors.guardianRelationship}
                helperText={errors.guardianRelationship?.message as string}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
              />
            )}
          </div>

          <TextField
            fullWidth
            label="Modality"
            select
            {...register('modality', { required: 'Modality is required' })}
            error={!!errors.modality}
            helperText={errors.modality?.message as string}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
          >
            <MenuItem value="CT">CT</MenuItem>
            <MenuItem value="MRI">MRI</MenuItem>
            <MenuItem value="XRAY">X-Ray</MenuItem>
            <MenuItem value="FLUOROSCOPY">Fluoroscopy</MenuItem>
            <MenuItem value="US">Ultrasound</MenuItem>
            <MenuItem value="NM">Nuclear Medicine</MenuItem>
          </TextField>
          
          <TextField
            fullWidth
            label="Description"
            multiline
            rows={3}
            {...register('description')}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.75rem' } }}
          />
          
          <FormControlLabel
            control={<Checkbox {...register('isTumorCase')} />}
            label="Tumor Case (36-hour deadline)"
            className="mt-2"
          />
        </DialogContent>
        
        <DialogActions className="gap-3 p-6 pt-2 border-t border-slate-100">
          <Button 
            onClick={onClose}
            className="btn-secondary"
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            variant="contained"
            className="btn-primary"
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};