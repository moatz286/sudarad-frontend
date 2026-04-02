import React, { useState } from 'react';
import {
  Alert,
  Checkbox,
  FormControl,
  FormControlLabel,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  TextField,
} from '@mui/material';
import { ArrowLeft, FolderOpen, UploadCloud, CheckCircle, AlertCircle } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { motion } from 'framer-motion';
import api from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import dicomParser from 'dicom-parser';
import { cn } from '../../lib/utils';
import VerificationGuard from '../common/VerificationGuard';

interface StudyFormData {
  studyInstanceUID: string;
  patientId: string;
  patientName: string;
  patientAge?: number;
  patientGender?: string;
  modality: string;
  description?: string;
  isTumorCase: boolean;
  centerId: string;
}

interface UploadFile {
  file: File;
  name: string;
  size: number;
  status: 'pending' | 'uploading' | 'success' | 'error';
  progress: number;
  error?: string;
  metadata?: DicomMetadata;
}

interface DicomMetadata {
  patientName?: string;
  patientId?: string;
  patientAge?: string;
  patientSex?: string;
  studyInstanceUID?: string;
  seriesInstanceUID?: string;
  modality?: string;
  studyDescription?: string;
  seriesDescription?: string;
  studyDate?: string;
  studyTime?: string;
}

const schema = yup.object({
  studyInstanceUID: yup.string().required('Study Instance UID is required'),
  patientId: yup.string().required('Patient ID is required'),
  patientName: yup.string().required('Patient Name is required'),
  patientAge: yup.number().optional().nullable().transform((v) => (isNaN(v) ? null : v)),
  modality: yup.string().required('Modality is required'),
  isTumorCase: yup.boolean().default(false),
});

const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: '0.9rem', backgroundColor: '#fff' },
  '& .MuiFormHelperText-root': { marginLeft: 0 },
};

// DICOM tag constants
const DICOM_TAGS = {
  PatientName: 'x00100010',
  PatientID: 'x00100020',
  PatientBirthDate: 'x00100030',
  PatientSex: 'x00100040',
  PatientAge: 'x00101010',
  StudyInstanceUID: 'x0020000d',
  SeriesInstanceUID: 'x0020000e',
  Modality: 'x00080060',
  StudyDescription: 'x00081030',
  SeriesDescription: 'x0008103e',
  StudyDate: 'x00080020',
  StudyTime: 'x00080030',
};

const StudyUpload: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [showFileList, setShowFileList] = useState(false);
  const [extractingMetadata, setExtractingMetadata] = useState(false);
  const [formValues, setFormValues] = useState<StudyFormData>({
    studyInstanceUID: '',
    patientId: '',
    patientName: '',
    patientAge: undefined,
    patientGender: '',
    modality: '',
    description: '',
    isTumorCase: false,
    centerId: user?.medicalCenter?.id || '',
  });

  const { control, handleSubmit, register, setValue, watch, formState: { errors } } = useForm<StudyFormData>({
    resolver: yupResolver(schema) as any,
    defaultValues: {
      centerId: user?.medicalCenter?.id,
      isTumorCase: false,
      modality: '',
      studyInstanceUID: '',
      patientId: '',
      patientName: '',
      patientAge: undefined,
      description: '',
    },
  });

  // Watch form values to detect if fields have content
  const watchedValues = watch();

  // Helper to check if field has value
  const hasValue = (fieldName: keyof StudyFormData) => {
    const value = watchedValues[fieldName];
    return value !== undefined && value !== null && value !== '';
  };

  // Parse DICOM file and extract metadata
  const extractDicomMetadata = async (file: File): Promise<DicomMetadata | null> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const byteArray = new Uint8Array(arrayBuffer);
          const dataSet = dicomParser.parseDicom(byteArray);

          const metadata: DicomMetadata = {};

          // Extract patient information
          const patientName = dataSet.string(DICOM_TAGS.PatientName);
          if (patientName) {
            metadata.patientName = patientName.replace(/\^/g, ' ').trim();
          }

          const patientId = dataSet.string(DICOM_TAGS.PatientID);
          if (patientId) {
            metadata.patientId = patientId.trim();
          }

          const patientSex = dataSet.string(DICOM_TAGS.PatientSex);
          if (patientSex) {
            metadata.patientSex = patientSex;
          }

          // Calculate age from birth date if available
          const birthDate = dataSet.string(DICOM_TAGS.PatientBirthDate);
          const studyDate = dataSet.string(DICOM_TAGS.StudyDate);
          if (birthDate && studyDate && birthDate.length >= 4 && studyDate.length >= 4) {
            const birthYear = parseInt(birthDate.substring(0, 4));
            const studyYear = parseInt(studyDate.substring(0, 4));
            const age = studyYear - birthYear;
            if (age > 0 && age < 120) {
              metadata.patientAge = age.toString();
            }
          }

          // Try to get patient age directly if available
          const patientAge = dataSet.string(DICOM_TAGS.PatientAge);
          if (patientAge) {
            const ageMatch = patientAge.match(/\d+/);
            if (ageMatch) {
              metadata.patientAge = ageMatch[0];
            }
          }

          // Extract study information
          const studyUID = dataSet.string(DICOM_TAGS.StudyInstanceUID);
          if (studyUID) {
            metadata.studyInstanceUID = studyUID;
          }

          const seriesUID = dataSet.string(DICOM_TAGS.SeriesInstanceUID);
          if (seriesUID) {
            metadata.seriesInstanceUID = seriesUID;
          }

          const modality = dataSet.string(DICOM_TAGS.Modality);
          if (modality) {
            metadata.modality = modality;
          }

          const studyDesc = dataSet.string(DICOM_TAGS.StudyDescription);
          if (studyDesc) {
            metadata.studyDescription = studyDesc;
          }

          const seriesDesc = dataSet.string(DICOM_TAGS.SeriesDescription);
          if (seriesDesc) {
            metadata.seriesDescription = seriesDesc;
          }

          resolve(metadata);
        } catch (err) {
          console.error('Failed to parse DICOM file:', err);
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsArrayBuffer(file);
    });
  };

  // Extract metadata from all files and merge
  const extractAllMetadata = async (selectedFiles: UploadFile[]) => {
    setExtractingMetadata(true);
    const mergedMetadata: DicomMetadata = {};

    for (const uploadFile of selectedFiles) {
      const metadata = await extractDicomMetadata(uploadFile.file);
      if (metadata) {
        // Merge metadata (take first non-empty value)
        Object.keys(metadata).forEach((key) => {
          const value = metadata[key as keyof DicomMetadata];
          if (value && !mergedMetadata[key as keyof DicomMetadata]) {
            mergedMetadata[key as keyof DicomMetadata] = value;
          }
        });
      }
    }

    // Auto-fill form with extracted metadata
    if (mergedMetadata.patientName) {
      setValue('patientName', mergedMetadata.patientName);
    }
    if (mergedMetadata.patientId) {
      setValue('patientId', mergedMetadata.patientId);
    }
    if (mergedMetadata.patientAge) {
      setValue('patientAge', parseInt(mergedMetadata.patientAge));
    }
    if (mergedMetadata.modality) {
      setValue('modality', mergedMetadata.modality);
    }
    if (mergedMetadata.studyInstanceUID) {
      setValue('studyInstanceUID', mergedMetadata.studyInstanceUID);
    }
    if (mergedMetadata.studyDescription) {
      setValue('description', mergedMetadata.studyDescription);
    }

    // Update files with metadata
    setFiles(prev => prev.map(f => {
      const metadata = selectedFiles.find(sf => sf.file.name === f.name)?.metadata;
      return { ...f, metadata: metadata || f.metadata };
    }));

    setExtractingMetadata(false);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const selectedFiles = Array.from(event.target.files);
      const uploadFiles: UploadFile[] = selectedFiles.map(file => ({
        file,
        name: file.name,
        size: file.size,
        status: 'pending',
        progress: 0,
      }));

      setFiles(uploadFiles);
      setShowFileList(true);

      // Extract metadata from DICOM files
      await extractAllMetadata(uploadFiles);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // In StudyUpload.tsx, update onSubmit
  const onSubmit = async (data: StudyFormData) => {
    if (files.length === 0) {
      setError('Please select files to upload');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError('');

    setFiles(prev => prev.map(f => ({ ...f, status: 'uploading', progress: 0 })));

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      const fileObj = files[i];
      const formData = new FormData();
      formData.append('dicom', fileObj.file);
      formData.append('studyInstanceUID', data.studyInstanceUID);
      formData.append('patientId', data.patientId);
      formData.append('patientName', data.patientName);
      if (data.patientAge) formData.append('patientAge', data.patientAge.toString());
      if (data.patientGender) formData.append('patientGender', data.patientGender);
      formData.append('modality', data.modality);
      if (data.description) formData.append('description', data.description);
      formData.append('isTumorCase', data.isTumorCase.toString());
      formData.append('centerId', data.centerId);

      try {
        await api.post('/studies', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / (progressEvent.total || 1)
            );
            setUploadProgress(Math.round((i + percentCompleted / 100) / files.length * 100));
            setFiles(prev => prev.map((f, idx) =>
              idx === i ? { ...f, progress: percentCompleted } : f
            ));
          },
        });
        setFiles(prev => prev.map((f, idx) =>
          idx === i ? { ...f, status: 'success' } : f
        ));
        successCount++;
      } catch (err: any) {
        setFiles(prev => prev.map((f, idx) =>
          idx === i ? { ...f, status: 'error', error: 'Upload failed' } : f
        ));
        failCount++;
      }
    }

    if (successCount === files.length) {
      setTimeout(() => {
        navigate('/center/studies');
      }, 1500);
    } else if (successCount > 0) {
      setError(`${successCount} files uploaded, ${failCount} failed`);
    } else {
      setError('Upload failed');
    }

    setUploading(false);
  };
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="text-green-500" size={16} />;
      case 'error':
        return <AlertCircle className="text-red-500" size={16} />;
      case 'uploading':
        return <UploadCloud className="text-blue-500 animate-pulse" size={16} />;
      default:
        return null;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'uploading': return 'Uploading...';
      case 'success': return 'Complete';
      case 'error': return 'Failed';
      default: return status;
    }
  };

  return (
    <VerificationGuard action="upload">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <button
              type="button"
              onClick={() => navigate('/center/studies')}
              className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-secondary-500 hover:text-secondary-700"
            >
              <ArrowLeft size={16} />
              Back to studies
            </button>
            <h1 className="text-3xl font-bold text-secondary-900">Upload Study Folder</h1>
            <p className="mt-1 text-secondary-500">
              Select a folder containing DICOM files. Patient information will be auto-filled from DICOM metadata.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-blue-700">
            <FolderOpen size={18} />
            <span className="text-sm font-medium">Batch Upload</span>
          </div>
        </div>

        {error && (
          <Alert severity="error" sx={{ borderRadius: '1rem' }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {extractingMetadata && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              <p className="text-blue-700">Extracting metadata from DICOM files...</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              {/* File Selection Area */}
              <div className="card p-6">
                <label className="block cursor-pointer">
                  <div className="rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 p-8 text-center transition-all hover:border-blue-300 hover:bg-blue-50">
                    <FolderOpen size={48} className="mx-auto mb-4 text-blue-600" />
                    <p className="text-lg font-semibold text-secondary-900">
                      {files.length > 0 ? `${files.length} files selected` : 'Select Study Folder'}
                    </p>
                    <p className="mt-2 text-sm text-secondary-500">
                      Click to choose a folder containing DICOM files
                    </p>
                    <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-blue-700 shadow-sm">
                      <FolderOpen size={16} />
                      Browse Folder
                    </div>
                  </div>
                  <input
                    type="file"
                    hidden
                    {...({ webkitdirectory: "", directory: "" } as any)}
                    onChange={handleFileChange}
                  />
                </label>

                {/* File List */}
                {showFileList && files.length > 0 && (
                  <div className="mt-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-secondary-900">Files to upload ({files.length})</h3>
                      <button
                        type="button"
                        onClick={() => setShowFileList(false)}
                        className="text-sm text-secondary-500 hover:text-secondary-700"
                      >
                        Hide
                      </button>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {files.map((file, index) => (
                        <div key={index} className="p-3 bg-secondary-50 rounded-xl">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              {getStatusIcon(file.status)}
                              <span className="text-sm font-medium text-secondary-900 truncate">
                                {file.name}
                              </span>
                            </div>
                            <span className="text-xs text-secondary-500 ml-2">
                              {formatFileSize(file.size)}
                            </span>
                          </div>
                          {file.metadata && (
                            <div className="mt-1 text-xs text-secondary-500">
                              {file.metadata.modality && <span>Modality: {file.metadata.modality} • </span>}
                              {file.metadata.patientName && <span>Patient: {file.metadata.patientName}</span>}
                            </div>
                          )}
                          {file.status === 'uploading' && (
                            <div className="mt-2">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-secondary-500">{getStatusText(file.status)}</span>
                                <span className="text-secondary-500">{file.progress}%</span>
                              </div>
                              <div className="h-1.5 bg-secondary-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-500 rounded-full transition-all duration-300"
                                  style={{ width: `${file.progress}%` }}
                                />
                              </div>
                            </div>
                          )}
                          {file.status === 'error' && file.error && (
                            <p className="text-xs text-red-600 mt-1">{file.error}</p>
                          )}
                          {file.status === 'success' && (
                            <div className="mt-1">
                              <p className="text-xs text-green-600">Upload complete</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Study Information Form */}
              <div className="card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-secondary-900">Study Information</h2>
                  {files.length > 0 && !extractingMetadata && (
                    <button
                      type="button"
                      onClick={() => extractAllMetadata(files)}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      Re-extract Metadata
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Study Instance UID - with shrink prop */}
                  <TextField
                    fullWidth
                    label="Study Instance UID"
                    {...register('studyInstanceUID')}
                    error={!!errors.studyInstanceUID}
                    helperText={errors.studyInstanceUID?.message || "Auto-filled from DICOM"}
                    InputLabelProps={{ shrink: hasValue('studyInstanceUID') }}
                    sx={fieldSx}
                  />

                  {/* Patient ID - with shrink prop */}
                  <TextField
                    fullWidth
                    label="Patient ID"
                    {...register('patientId')}
                    error={!!errors.patientId}
                    helperText={errors.patientId?.message || "Auto-filled from DICOM"}
                    InputLabelProps={{ shrink: hasValue('patientId') }}
                    sx={fieldSx}
                  />

                  {/* Patient Name - with shrink prop */}
                  <TextField
                    fullWidth
                    label="Patient Name"
                    {...register('patientName')}
                    error={!!errors.patientName}
                    helperText={errors.patientName?.message || "Auto-filled from DICOM"}
                    InputLabelProps={{ shrink: hasValue('patientName') }}
                    sx={fieldSx}
                  />

                  {/* Patient Age - with shrink prop */}
                  <TextField
                    fullWidth
                    label="Patient Age"
                    type="number"
                    {...register('patientAge')}

                    error={!!errors.patientAge}
                    helperText={errors.patientAge?.message}
                    InputLabelProps={{ shrink: hasValue('patientAge') }}
                    sx={fieldSx}
                  />

                  {/* Modality - with shrink prop */}
                  <FormControl fullWidth sx={fieldSx}>
                    <InputLabel shrink={hasValue('modality')}>Modality</InputLabel>
                    <Controller
                      name="modality"
                      control={control}
                      render={({ field }) => (
                        <Select {...field} label="Modality" labelId="modality-label">
                          <MenuItem value="CT">CT</MenuItem>
                          <MenuItem value="MRI">MRI</MenuItem>
                          <MenuItem value="XRAY">X-Ray</MenuItem>
                          <MenuItem value="FLUOROSCOPY">Fluoroscopy</MenuItem>
                        </Select>
                      )}
                    />
                  </FormControl>

                  {/* Description - with shrink prop */}
                  <TextField
                    fullWidth
                    label="Description"
                    {...register('description')}
                    helperText="Auto-filled from DICOM Study Description"
                    InputLabelProps={{ shrink: hasValue('description') }}
                    sx={fieldSx}
                  />

                  <div className="md:col-span-2">
                    <FormControlLabel
                      control={<Checkbox {...register('isTumorCase')} />}
                      label="This is a tumor case (36-hour deadline)"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">Upload Summary</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">Total Files</span>
                    <span className="font-semibold text-secondary-900">{files.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">Total Size</span>
                    <span className="font-semibold text-secondary-900">
                      {formatFileSize(files.reduce((sum, f) => sum + f.size, 0))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">Auto-filled Fields</span>
                    <span className="text-green-600 text-sm">✓ Patient Info</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">Status</span>
                    <span className={cn(
                      "badge",
                      uploading ? "badge-info" : files.length > 0 ? "badge-warning" : "badge-secondary"
                    )}>
                      {uploading ? 'Uploading...' : files.length > 0 ? 'Ready' : 'No files'}
                    </span>
                  </div>

                  {uploading && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-sm mb-2">
                        <span className="text-secondary-500">Overall Progress</span>
                        <span className="font-semibold text-secondary-900">{uploadProgress}%</span>
                      </div>
                      <div className="h-2 bg-secondary-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">Auto-fill Information</h2>
                <div className="space-y-2 text-sm text-secondary-600">
                  <p>✓ Patient Name</p>
                  <p>✓ Patient ID</p>
                  <p>✓ Patient Age (calculated from birth date)</p>
                  <p>✓ Modality</p>
                  <p>✓ Study Instance UID</p>
                  <p>✓ Study Description</p>
                </div>
                <div className="mt-4 p-3 bg-blue-50 rounded-xl">
                  <p className="text-xs text-blue-700">
                    The system automatically extracts DICOM metadata to pre-fill the form fields.
                    You can edit any field before uploading.
                  </p>
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">Upload Tips</h2>
                <ul className="space-y-2 text-sm text-secondary-600">
                  <li>• Select a folder containing all DICOM files for this study</li>
                  <li>• Patient information is auto-filled from DICOM headers</li>
                  <li>• Tumor cases get priority with 36-hour turnaround</li>
                  <li>• Verify auto-filled information before uploading</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/center/studies')}
              className="btn-secondary"
              disabled={uploading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || files.length === 0 || extractingMetadata}
              className="btn-primary inline-flex items-center gap-2"
            >
              {uploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Uploading... {uploadProgress}%
                </>
              ) : (
                <>
                  <UploadCloud size={18} />
                  Upload Study
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>


    </VerificationGuard>
  );
};

export default StudyUpload;