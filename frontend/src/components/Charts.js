import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import './Charts.css';

const Charts = ({ metrics }) => {
  const productData = metrics.categories
    ? Object.entries(metrics.categories)
        .map(([name, data]) => ({
          name,
          amount: data.amount || 0,
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10)
    : [];

  const regionData = metrics.regions
    ? Object.entries(metrics.regions)
        .map(([name, data]) => ({
          name,
          amount: data.amount || 0,
        }))
        .sort((a, b) => b.amount - a.amount)
    : [];

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="charts-row">
      <div className="chart-card">
        <div className="card-header">
          <h3>📊 Revenue by Product Category</h3>
        </div>
        <div className="chart-container">
          {productData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={productData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                <YAxis tickFormatter={formatCurrency} />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Bar dataKey="amount" fill="#6366f1" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-placeholder">No product data available</div>
          )}
        </div>
      </div>
      <div className="chart-card">
        <div className="card-header">
          <h3>🗺️ Revenue by Region</h3>
        </div>
        <div className="chart-container">
          {regionData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={regionData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={formatCurrency} />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Bar dataKey="amount" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-placeholder">No region data available</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Charts;
