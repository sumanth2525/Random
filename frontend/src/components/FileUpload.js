import React, { useState } from 'react';
import './FileUpload.css';
import { uploadCSV } from '../services/api';

const FileUpload = ({ setCurrentFileId, setLoading }) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState(null);
  const [uploadTime, setUploadTime] = useState(0);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      setStatus({ type: 'error', message: 'Please upload a CSV file' });
      return;
    }

    setUploading(true);
    setProgress(0);
    setStatus(null);
    const startTime = Date.now();

    try {
      const response = await uploadCSV(file, (percent) => {
        setProgress(percent);
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      setUploadTime(elapsed);

      setCurrentFileId(response.data.fileId);
      setStatus({
        type: 'success',
        message: `Successfully uploaded ${response.data.processedRows.toLocaleString()} rows`,
        cleaningReport: response.data.cleaningReport,
      });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error.response?.data?.message || 'Error uploading file',
      });
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="upload-section">
      <label htmlFor="csvUpload" className="upload-btn">
        <span>📁</span>
        <span>{uploading ? 'Uploading...' : 'Upload CSV'}</span>
      </label>
      <input
        type="file"
        id="csvUpload"
        accept=".csv"
        onChange={handleFileUpload}
        disabled={uploading}
        style={{ display: 'none' }}
      />
      
      {uploading && (
        <div className="upload-progress">
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <div className="progress-text">
            <span>Uploading... {progress}%</span>
            <span>{uploadTime > 0 && `${uploadTime}s`}</span>
          </div>
        </div>
      )}

      {status && (
        <div className={`upload-status ${status.type}`}>
          {status.message}
          {status.type === 'success' && uploadTime > 0 && (
            <span className="status-timer"> ({uploadTime}s)</span>
          )}
        </div>
      )}
    </div>
  );
};

export default FileUpload;
