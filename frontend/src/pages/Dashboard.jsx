import React, { useState, useEffect } from 'react';
import StatCard from '../components/StatCard';
import BarChart from '../components/BarChart';
import { useApi } from '../hooks/useApi';
import { formatNumber } from '../utils/format';

const Dashboard = () => {
  const { api } = useApi();
  const [stats, setStats] = useState({
    campaigns: 0,
    leads: 0,
    emailsSent: 0,
    conversionRate: 0
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [campaignsRes, leadsRes] = await Promise.all([
          api('/campaigns'),
          api('/leads')
        ]);
        
        setStats({
          campaigns: campaignsRes.campaigns?.length || 0,
          leads: leadsRes.leads?.length || 0,
          emailsSent: 1234,
          conversionRate: 12.5
        });

        setRecentActivity([
          { id: 1, action: 'Campaign launched', item: 'Q1 Email Series', time: '2 hours ago', type: 'success' },
          { id: 2, action: 'New lead captured', item: 'john@example.com', time: '4 hours ago', type: 'info' },
          { id: 3, action: 'Email sent', item: 'Welcome Series #1', time: '5 hours ago', type: 'info' },
          { id: 4, action: 'Lead scored', item: 'sarah@company.com', time: '1 day ago', type: 'warning' },
        ]);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [api]);

  const chartData = [65, 78, 90, 81, 56, 95, 88];
  const chartLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p className="page-subtitle">Welcome back! Here is what's happening with your campaigns.</p>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Active Campaigns"
          value={formatNumber(stats.campaigns)}
          change={12}
          changeLabel="vs last month"
          icon="✉"
          trend="up"
        />
        <StatCard
          title="Total Leads"
          value={formatNumber(stats.leads)}
          change={8}
          changeLabel="vs last month"
          icon="👥"
          trend="up"
        />
        <StatCard
          title="Emails Sent"
          value={formatNumber(stats.emailsSent)}
          change={-3}
          changeLabel="vs last month"
          icon="📤"
          trend="down"
        />
        <StatCard
          title="Conversion Rate"
          value={`${stats.conversionRate}%`}
          change={2.4}
          changeLabel="vs last month"
          icon="📈"
          trend="up"
        />
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <div className="card-header">
            <h3>Campaign Performance</h3>
            <select className="select-sm">
              <option>Last 7 days</option>
              <option>Last 30 days</option>
              <option>Last 90 days</option>
            </select>
          </div>
          <BarChart data={chartData} labels={chartLabels} height={250} />
        </div>

        <div className="dashboard-card">
          <div className="card-header">
            <h3>Recent Activity</h3>
            <button className="btn-text">View All</button>
          </div>
          <div className="activity-list">
            {recentActivity.map(activity => (
              <div key={activity.id} className="activity-item">
                <div className={`activity-icon activity-${activity.type}`}>
                  {activity.type === 'success' ? '✓' : activity.type === 'warning' ? '⚠' : 'ℹ'}
                </div>
                <div className="activity-content">
                  <div className="activity-action">{activity.action}</div>
                  <div className="activity-item-name">{activity.item}</div>
                </div>
                <div className="activity-time">{activity.time}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="dashboard-card">
        <div className="card-header">
          <h3>Quick Actions</h3>
        </div>
        <div className="quick-actions">
          <button className="quick-action-btn">
            <span className="quick-action-icon">✉</span>
            <span>Create Campaign</span>
          </button>
          <button className="quick-action-btn">
            <span className="quick-action-icon">👤</span>
            <span>Add Lead</span>
          </button>
          <button className="quick-action-btn">
            <span className="quick-action-icon">📝</span>
            <span>New Template</span>
          </button>
          <button className="quick-action-btn">
            <span className="quick-action-icon">📊</span>
            <span>View Reports</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
