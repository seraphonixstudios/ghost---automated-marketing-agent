import React, { useState, useEffect } from 'react';
import Modal from '../components/Modal';
import Button from '../components/Button';
import DataTable from '../components/DataTable';
import { useApi } from '../hooks/useApi';
import { useNotification } from '../context/NotificationContext';
import { formatDate } from '../utils/format';

const Campaigns = () => {
  const { api } = useApi();
  const { success, error } = useNotification();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedCampaigns, setSelectedCampaigns] = useState([]);
  const [filter, setFilter] = useState('all');

  const [newCampaign, setNewCampaign] = useState({
    name: '',
    type: 'email',
    description: ''
  });

  useEffect(() => {
    fetchCampaigns();
  }, [api]);

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      const res = await api('/campaigns');
      setCampaigns(res.campaigns || []);
    } catch (err) {
      error('Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  };

  const createCampaign = async () => {
    if (!newCampaign.name) return;
    
    try {
      await api('/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          name: newCampaign.name,
          type: newCampaign.type,
          sequences: []
        })
      });
      success('Campaign created successfully');
      setShowCreateModal(false);
      setNewCampaign({ name: '', type: 'email', description: '' });
      fetchCampaigns();
    } catch (err) {
      error('Failed to create campaign');
    }
  };

  const seedDemo = async () => {
    try {
      await api('/seed', { method: 'POST' });
      success('Demo data seeded successfully');
      fetchCampaigns();
    } catch (err) {
      error('Failed to seed demo data');
    }
  };

  const filteredCampaigns = campaigns.filter(c => {
    if (filter === 'all') return true;
    return c.type === filter;
  });

  const columns = [
    { key: 'name', title: 'Campaign Name' },
    { key: 'type', title: 'Type', render: (val) => (
      <span className={`badge badge-${val}`}>{val}</span>
    )},
    { key: 'status', title: 'Status', render: (val) => (
      <span className={`status status-${val || 'draft'}`}>{val || 'draft'}</span>
    )},
    { key: 'created', title: 'Created', render: (val) => formatDate(val) },
  ];

  const handleSelectRow = (id, checked) => {
    if (checked) {
      setSelectedCampaigns(prev => [...prev, id]);
    } else {
      setSelectedCampaigns(prev => prev.filter(cid => cid !== id));
    }
  };

  const handleSelectAll = (checked) => {
    if (checked) {
      setSelectedCampaigns(filteredCampaigns.map(c => c.id));
    } else {
      setSelectedCampaigns([]);
    }
  };

  return (
    <div className="campaigns-page">
      <div className="page-header">
        <h1>Campaigns</h1>
        <div className="header-actions">
          <Button variant="secondary" onClick={seedDemo}>Seed Demo</Button>
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            + New Campaign
          </Button>
        </div>
      </div>

      <div className="filters-bar">
        <div className="filter-group">
          <label>Filter:</label>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All Types</option>
            <option value="email">Email</option>
            <option value="social">Social</option>
          </select>
        </div>
        {selectedCampaigns.length > 0 && (
          <div className="bulk-actions">
            <span>{selectedCampaigns.length} selected</span>
            <Button variant="danger" size="sm">Delete</Button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filteredCampaigns}
        selectable
        selectedRows={selectedCampaigns}
        onSelectRow={handleSelectRow}
        onSelectAll={handleSelectAll}
        loading={loading}
      />

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Campaign"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={createCampaign} loading={loading}>
              Create Campaign
            </Button>
          </>
        }
      >
        <div className="form-group">
          <label>Campaign Name *</label>
          <input
            type="text"
            value={newCampaign.name}
            onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
            placeholder="Enter campaign name"
          />
        </div>
        <div className="form-group">
          <label>Campaign Type</label>
          <select
            value={newCampaign.type}
            onChange={(e) => setNewCampaign({ ...newCampaign, type: e.target.value })}
          >
            <option value="email">Email Campaign</option>
            <option value="social">Social Media</option>
            <option value="sms">SMS Campaign</option>
          </select>
        </div>
        <div className="form-group">
          <label>Description</label>
          <textarea
            value={newCampaign.description}
            onChange={(e) => setNewCampaign({ ...newCampaign, description: e.target.value })}
            placeholder="Brief description of the campaign"
            rows={3}
          />
        </div>
      </Modal>
    </div>
  );
};

export default Campaigns;
