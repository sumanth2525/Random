import React from 'react';
import './DataTables.css';

const DataTables = ({ data, headers, metrics, page, setPage, totalRows }) => {
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(amount || 0);
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };

  const topPerformers = metrics.people
    ? Object.entries(metrics.people)
        .map(([name, data]) => ({
          name,
          amount: data.amount || 0,
          orders: data.orders || 0,
          avgOrder: data.orders > 0 ? data.amount / data.orders : 0,
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10)
    : [];

  const productPerformance = metrics.categories
    ? Object.entries(metrics.categories)
        .map(([name, data]) => ({
          name,
          amount: data.amount || 0,
          orders: data.orders || 0,
          quantity: data.quantity || 0,
          avgPrice: data.quantity > 0 ? data.amount / data.quantity : 0,
        }))
        .sort((a, b) => b.amount - a.amount)
    : [];

  const regionPerformance = metrics.regions
    ? Object.entries(metrics.regions)
        .map(([name, data]) => ({
          name,
          amount: data.amount || 0,
          orders: data.orders || 0,
          percentage: metrics.totalAmount > 0
            ? ((data.amount / metrics.totalAmount) * 100).toFixed(1)
            : '0',
        }))
        .sort((a, b) => b.amount - a.amount)
    : [];

  const pageSize = 100;
  const totalPages = Math.ceil(totalRows / pageSize);

  return (
    <div className="tables-container">
      <div className="tables-row">
        <div className="table-card">
          <div className="card-header">
            <h3>📋 Recent Transactions</h3>
            <a href="#" className="view-all-link">View All</a>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  {headers.slice(0, 6).map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.length > 0 ? (
                  data.map((row, idx) => (
                    <tr key={idx}>
                      {headers.slice(0, 6).map((header) => {
                        const value = row[header] || '';
                        const isNumeric = !isNaN(parseFloat(value)) && isFinite(value);
                        return (
                          <td key={header}>
                            {isNumeric && parseFloat(value) > 1000
                              ? formatCurrency(parseFloat(value))
                              : value}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={headers.length} className="no-data">
                      No data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div className="pagination-controls">
                <div className="pagination-info">
                  Page {page + 1} of {totalPages} ({formatNumber(totalRows)} total rows)
                </div>
                <div className="pagination-buttons">
                  <button
                    className="pagination-btn"
                    onClick={() => setPage(Math.max(0, page - 1))}
                    disabled={page === 0}
                  >
                    Previous
                  </button>
                  <button
                    className="pagination-btn"
                    onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                    disabled={page >= totalPages - 1}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="table-card">
          <div className="card-header">
            <h3>🏆 Top Performers</h3>
            <a href="#" className="view-all-link">View All</a>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Salesperson</th>
                  <th>Total Sales</th>
                  <th>Orders</th>
                  <th>Avg Order</th>
                </tr>
              </thead>
              <tbody>
                {topPerformers.length > 0 ? (
                  topPerformers.map((person, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{person.name}</strong>
                      </td>
                      <td>{formatCurrency(person.amount)}</td>
                      <td>{formatNumber(person.orders)}</td>
                      <td>{formatCurrency(person.avgOrder)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="no-data">
                      No salesperson data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="tables-row" style={{ marginTop: '1.5rem' }}>
        <div className="table-card">
          <div className="card-header">
            <h3>📦 Product Performance</h3>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Total Sales</th>
                  <th>Orders</th>
                  <th>Quantity</th>
                  <th>Avg Price</th>
                </tr>
              </thead>
              <tbody>
                {productPerformance.length > 0 ? (
                  productPerformance.map((product, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{product.name}</strong>
                      </td>
                      <td>{formatCurrency(product.amount)}</td>
                      <td>{formatNumber(product.orders)}</td>
                      <td>{formatNumber(product.quantity)}</td>
                      <td>{formatCurrency(product.avgPrice)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="no-data">
                      No product data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="table-card">
          <div className="card-header">
            <h3>🌍 Regional Analysis</h3>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Region</th>
                  <th>Total Sales</th>
                  <th>Orders</th>
                  <th>% of Total</th>
                </tr>
              </thead>
              <tbody>
                {regionPerformance.length > 0 ? (
                  regionPerformance.map((region, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{region.name}</strong>
                      </td>
                      <td>{formatCurrency(region.amount)}</td>
                      <td>{formatNumber(region.orders)}</td>
                      <td>{region.percentage}%</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="no-data">
                      No region data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataTables;
