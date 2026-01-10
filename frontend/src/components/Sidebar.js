import React from 'react';
import './Sidebar.css';

const Sidebar = () => {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <div className="brand-icon">📊</div>
          <span className="brand-text">SaaSify</span>
        </div>
      </div>
      <nav className="sidebar-nav">
        <ul className="nav-list">
          <li className="nav-item active">
            <a href="#dashboard" className="nav-link">
              <span className="nav-icon">📈</span>
              <span className="nav-text">Dashboard</span>
            </a>
          </li>
          <li className="nav-item">
            <a href="#analytics" className="nav-link">
              <span className="nav-icon">📊</span>
              <span className="nav-text">Analytics</span>
            </a>
          </li>
          <li className="nav-item">
            <a href="#users" className="nav-link">
              <span className="nav-icon">👥</span>
              <span className="nav-text">Users</span>
            </a>
          </li>
          <li className="nav-item">
            <a href="#settings" className="nav-link">
              <span className="nav-icon">⚙️</span>
              <span className="nav-text">Settings</span>
            </a>
          </li>
        </ul>
      </nav>
      <div className="sidebar-footer">
        <div className="user-profile">
          <div className="user-avatar">JD</div>
          <div className="user-info">
            <div className="user-name">John Doe</div>
            <div className="user-role">Admin</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
