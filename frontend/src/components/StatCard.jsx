import React from 'react';

const StatCard = ({ title, value, change, changeLabel, icon, trend }) => {
  const isPositive = trend === 'up';
  const isNegative = trend === 'down';
  
  return (
    <div className="stat-card">
      <div className="stat-header">
        <span className="stat-icon">{icon}</span>
        <h3 className="stat-title">{title}</h3>
      </div>
      <div className="stat-content">
        <span className="stat-value">{value}</span>
        {change !== undefined && (
          <div className={`stat-change ${isPositive ? 'positive' : isNegative ? 'negative' : ''}`}>
            <span className="stat-change-arrow">
              {isPositive ? '↑' : isNegative ? '↓' : '→'}
            </span>
            <span>{change}%</span>
            {changeLabel && <span className="stat-change-label">{changeLabel}</span>}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
