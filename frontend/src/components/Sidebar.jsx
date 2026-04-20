import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

const Sidebar = ({ isOpen, onClose }) => {
  const { theme, toggleTheme, isDark } = useTheme();
  const location = useLocation();

  const menuItems = [
    { path: '/', label: 'Dashboard', icon: '⊞' },
    { path: '/campaigns', label: 'Campaigns', icon: '✉' },
    { path: '/leads', label: 'Leads', icon: '👥' },
    { path: '/analytics', label: 'Analytics', icon: '📊' },
    { path: '/ai-assistant', label: 'AI Assistant', icon: '🤖' },
    { path: '/settings', label: 'Settings', icon: '⚙' },
  ];

  return (
    <>
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo">
            <span className="logo-icon">👻</span>
            <span className="logo-text">Ghost</span>
          </div>
          <button className="sidebar-close" onClick={onClose} aria-label="Close sidebar">
            ×
          </button>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => 
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={() => onClose()}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="theme-toggle" onClick={toggleTheme}>
            <span className="theme-icon">{isDark ? '☀' : '🌙'}</span>
            <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
          <div className="version">Ghost v1.0.0</div>
        </div>
      </aside>

      {isOpen && <div className="sidebar-overlay" onClick={onClose} />}
    </>
  );
};

export default Sidebar;
