import React, { useState, useEffect } from 'react';
import './App.css';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import { API_BASE_URL } from './services/api';

function App() {
  const [currentFileId, setCurrentFileId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check backend health on mount
    fetch(`${API_BASE_URL}/health`)
      .then(res => res.json())
      .then(data => console.log('Backend status:', data))
      .catch(err => console.error('Backend not available:', err));
  }, []);

  return (
    <div className="app">
      <Sidebar />
      <div className="main-content">
        <Header />
        <Dashboard 
          currentFileId={currentFileId}
          setCurrentFileId={setCurrentFileId}
          loading={loading}
          setLoading={setLoading}
        />
      </div>
    </div>
  );
}

export default App;
