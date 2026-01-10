import React from 'react';
import './StatsCards.css';

const StatsCards = ({ metrics }) => {
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };

  return (
    <div className="stats-grid">
      <div className="stat-card">
        <div className="stat-icon" style={{ background: '#3b82f6' }}>
          💰
        </div>
        <div className="stat-content">
          <div className="stat-label">Total Revenue</div>
          <div className="stat-value">{formatCurrency(metrics.totalAmount)}</div>
          <div className="stat-change positive">All sales transactions</div>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-icon" style={{ background: '#10b981' }}>
          📦
        </div>
        <div className="stat-content">
          <div className="stat-label">Total Transactions</div>
          <div className="stat-value">{formatNumber(metrics.totalOrders)}</div>
          <div className="stat-change positive">All processed records</div>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-icon" style={{ background: '#f59e0b' }}>
          👥
        </div>
        <div className="stat-content">
          <div className="stat-label">Unique Sales Team</div>
          <div className="stat-value">{formatNumber(metrics.uniquePeople)}</div>
          <div className="stat-change positive">Active salespeople count</div>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-icon" style={{ background: '#ef4444' }}>
          📈
        </div>
        <div className="stat-content">
          <div className="stat-label">Average Transaction Value</div>
          <div className="stat-value">{formatCurrency(metrics.avgValue)}</div>
          <div className="stat-change positive">Per transaction average</div>
        </div>
      </div>
    </div>
  );
};

export default StatsCards;
