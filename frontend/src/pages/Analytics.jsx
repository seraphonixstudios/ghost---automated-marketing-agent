import React, { useState } from 'react';
import BarChart from '../components/BarChart';
import StatCard from '../components/StatCard';

const Analytics = () => {
  const [dateRange, setDateRange] = useState('7d');
  const emailData = [45, 52, 38, 65, 72, 58, 80];
  const openRateData = [25, 28, 22, 30, 32, 27, 35];
  const clickRateData = [8, 12, 6, 15, 14, 10, 18];
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="analytics-page">
      <div className="page-header">
        <h1>Analytics</h1>
        <div className="header-actions">
          <select value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <button className="btn btn-secondary">Export Report</button>
        </div>
      </div>
      <div className="stats-grid">
        <StatCard title="Total Emails Sent" value="12,450" change={15} trend="up" icon="S" />
        <StatCard title="Open Rate" value="32.5%" change={2.3} trend="up" icon="O" />
        <StatCard title="Click Rate" value="8.2%" change={-1.1} trend="down" icon="C" />
        <StatCard title="Bounce Rate" value="2.1%" change={-0.5} trend="up" icon="B" />
      </div>
      <div className="analytics-grid">
        <div className="dashboard-card">
          <h3>Emails Sent</h3>
          <BarChart data={emailData} labels={labels} height={250} />
        </div>
        <div className="dashboard-card">
          <h3>Open Rate (%)</h3>
          <BarChart data={openRateData} labels={labels} height={250} />
        </div>
        <div className="dashboard-card">
          <h3>Click Rate (%)</h3>
          <BarChart data={clickRateData} labels={labels} height={250} />
        </div>
        <div className="dashboard-card">
          <h3>Top Performing Campaigns</h3>
          <div className="campaign-list">
            {['Welcome Series', 'Product Launch', 'Monthly Newsletter', 'Re-engagement'].map((name, i) => (
              <div key={i} className="campaign-item">
                <span>{name}</span>
                <div className="progress-bar"><div className="progress" style={{width: [85,72,68,45][i] + '%'}} /></div>
                <span>{[85,72,68,45][i]}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
