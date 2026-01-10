import React from 'react';
import './Header.css';

const Header = () => {
  return (
    <header className="top-header">
      <div className="header-left">
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input type="text" placeholder="Search..." />
        </div>
      </div>
      <div className="header-right">
        <button className="header-icon-btn" title="Notifications">
          <span>🔔</span>
          <span className="badge">3</span>
        </button>
        <button className="header-icon-btn" title="Messages">
          <span>💬</span>
          <span className="badge">5</span>
        </button>
        <div className="user-menu">
          <div className="user-avatar-small">JD</div>
          <span className="user-name-small">John Doe</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
