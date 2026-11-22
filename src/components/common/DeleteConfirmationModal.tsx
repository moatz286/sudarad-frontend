import React from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import { AlertTriangle } from 'lucide-react';

interface DeleteConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  patientName: string;
  isDeleting?: boolean;
}

/** Confirmation dialog for permanently deleting a study (and its DICOM files/reports); purely presentational — the caller owns `open` state and performs the actual delete in `onConfirm`. */
export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  open,
  onClose,
  onConfirm,
  patientName,
  isDeleting = false,
}) => {
  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      PaperProps={{
        className: 'rounded-2xl p-4',
      }}
    >
      <DialogTitle className="flex items-center gap-2 pb-2">
        <AlertTriangle className="text-red-500" size={24} />
        <span className="text-xl font-semibold text-gray-800">Delete Study</span>
      </DialogTitle>
      <DialogContent>
        {/* No explicit color inherits the app's global (light-gray, meant
            for the dark page background) body text color, which is
            near-invisible against this white MUI dialog. */}
        <p className="text-gray-800">
          Are you sure you want to delete the study for patient <strong className="font-semibold">{patientName}</strong>?
        </p>
        <p className="mt-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl">
          ⚠️ This action cannot be undone. This will permanently delete all DICOM files and associated reports.
        </p>
      </DialogContent>
      <DialogActions className="gap-3 pt-2 pb-4 px-6">
        <Button 
          onClick={onClose}
          className="btn-secondary"
          disabled={isDeleting}
        >
          Cancel
        </Button>
        <Button 
          onClick={onConfirm}
          variant="contained"
          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl"
          disabled={isDeleting}
        >
          {isDeleting ? 'Deleting...' : 'Delete Study'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};