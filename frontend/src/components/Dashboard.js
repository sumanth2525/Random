import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import StatsCards from './StatsCards';
import Charts from './Charts';
import DataTables from './DataTables';
import FileUpload from './FileUpload';
import { getMetrics, getData } from '../services/api';

const Dashboard = ({ currentFileId, setCurrentFileId, loading, setLoading }) => {
  const [metrics, setMetrics] = useState(null);
  const [tableData, setTableData] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [page, setPage] = useState(0);
  const [totalRows, setTotalRows] = useState(0);

  useEffect(() => {
    if (currentFileId) {
      loadMetrics();
      loadTableData();
    }
  }, [currentFileId, page]);

  const loadMetrics = async () => {
    try {
      setLoading(true);
      const response = await getMetrics(currentFileId);
      setMetrics(response.data);
    } catch (error) {
      console.error('Error loading metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTableData = async () => {
    try {
      setLoading(true);
      const response = await getData(currentFileId, page, 100);
      setTableData(response.data.data);
      setHeaders(response.data.headers || []);
      setTotalRows(response.data.totalRows || 0);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div className="header-content">
          <div>
            <h1 className="page-title">📊 Sales Analytics Dashboard</h1>
            <p className="page-subtitle">
              Upload your CSV file to view comprehensive sales analytics, insights, and performance metrics
            </p>
          </div>
          <FileUpload 
            setCurrentFileId={setCurrentFileId}
            setLoading={setLoading}
          />
        </div>
      </div>

      {currentFileId && metrics && (
        <>
          <StatsCards metrics={metrics} />
          
          <div className="section-divider">
            <h2 className="section-title-main">📈 Visual Analytics</h2>
            <p className="section-description">
              Interactive charts showing revenue distribution across products and regions
            </p>
          </div>

          <Charts metrics={metrics} />

          <div className="section-divider">
            <h2 className="section-title-main">📋 Transaction Details</h2>
            <p className="section-description">
              Recent transactions and top performing sales team members
            </p>
          </div>

          <DataTables 
            data={tableData}
            headers={headers}
            metrics={metrics}
            page={page}
            setPage={setPage}
            totalRows={totalRows}
          />
        </>
      )}

      {!currentFileId && (
        <div className="empty-state">
          <div className="empty-icon">📁</div>
          <h2>No Data Loaded</h2>
          <p>Upload a CSV file to get started with analytics</p>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
