import React, { useEffect, useRef } from 'react';

interface OHIFViewerProps {
  dicomUrls: string[];
  studyInstanceUID?: string;
}

export const OHIFViewer: React.FC<OHIFViewerProps> = ({ dicomUrls, studyInstanceUID }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Build OHIF viewer URL with DICOMweb parameters
  const buildViewerUrl = () => {
    // Use public OHIF viewer or your deployed instance
    const baseUrl = 'https://viewer.ohif.org/viewer';
    
    // For production, you should deploy your own OHIF instance
    // For now, we'll use a local proxy or the public viewer
    
    if (dicomUrls.length === 0) {
      return null;
    }
    
    // Create a DICOMweb URL parameter
    const dicomwebUrls = dicomUrls.map(url => encodeURIComponent(url)).join(',');
    
    return `${baseUrl}?urls=${dicomwebUrls}`;
  };

  const viewerUrl = buildViewerUrl();

  if (!viewerUrl || dicomUrls.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-gray-100 rounded-xl">
        <p className="text-gray-500">No DICOM images available for viewing</p>
        <p className="text-sm text-gray-400 mt-2">Upload DICOM files to enable viewer</p>
      </div>
    );
  }

  return (
    <div className="w-full h-150 rounded-xl overflow-hidden border border-gray-200">
      <iframe
        ref={iframeRef}
        src={viewerUrl}
        className="w-full h-full"
        title="DICOM Viewer"
        allow="fullscreen"
      />
    </div>
  );
};