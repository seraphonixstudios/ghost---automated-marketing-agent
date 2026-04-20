import React, { useState, useEffect } from 'react';
import Modal from '../components/Modal';
import Button from '../components/Button';
import DataTable from '../components/DataTable';
import { useApi } from '../hooks/useApi';
import { useNotification } from '../context/NotificationContext';
import { formatDate } from '../utils/format';

const Leads = () => {
  const { api } = useApi();
  const { success, error } = useNotification();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedLeads, setSelectedLeads] = useState([]);
  const [filter, setFilter] = useState({ status: 'all', search: '' });

  const [newLead, setNewLead] = useState({
    email: '', firstName: '', lastName: '', company: '', status: 'new'
  });

  useEffect(() => { fetchLeads(); }, [api]);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const res = await api('/leads');
      setLeads(res.leads || []);
    } catch (err) { error('Failed to load leads'); }
    finally { setLoading(false); }
  };

  const addLead = async () => {
    if (!newLead.email) return;
    try {
      await api('/leads', {
        method: 'POST',
        body: JSON.stringify({
          email: newLead.email,
          first_name: newLead.firstName,
          last_name: newLead.lastName,
          company: newLead.company,
          status: newLead.status
        })
      });
      success('Lead added successfully');
      setShowAddModal(false);
      setNewLead({ email: '', firstName: '', lastName: '', company: '', status: 'new' });
      fetchLeads();
    } catch (err) { error('Failed to add lead'); }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'high';
    if (score >= 50) return 'medium';
    return 'low';
  };

  const filteredLeads = leads.filter(lead => {
    const matchesStatus = filter.status === 'all' || lead.status === filter.status;
    const matchesSearch = !filter.search || 
      lead.email.toLowerCase().includes(filter.search.toLowerCase()) ||
      (lead.first_name && lead.first_name.toLowerCase().includes(filter.search.toLowerCase())) ||
      (lead.last_name && lead.last_name.toLowerCase().includes(filter.search.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  const columns = [
    { key: 'email', title: 'Email' },
    { key: 'first_name', title: 'First Name' },
    { key: 'last_name', title: 'Last Name' },
    { key: 'company', title: 'Company' },
    { key: 'score', title: 'Score', render: (val) => (
      <div className="score-badge">
        <div className={`score-indicator score-${getScoreColor(val || 0)}`} />
        <span>{val || 0}</span>
      </div>
    )},
    { key: 'status', title: 'Status', render: (val) => (
      <span className={`status status-${val || 'new'}`}>{val || 'new'}</span>
    )},
    { key: 'created', title: 'Created', render: (val) => formatDate(val) },
  ];

  return (
    <div className="leads-page">
      <div className="page-header">
        <h1>Leads</h1>
        <div className="header-actions">
          <Button variant="primary" onClick={() => setShowAddModal(true)}>+ Add Lead</Button>
        </div>
      </div>
      <div className="filters-bar">
        <div className="filter-group">
          <input type="text" placeholder="Search leads..." value={filter.search}
            onChange={(e) => setFilter({ ...filter, search: e.target.value })} className="search-input" />
        </div>
        <div className="filter-group">
          <label>Status:</label>
          <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="all">All Status</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="qualified">Qualified</option>
            <option value="converted">Converted</option>
          </select>
        </div>
        {selectedLeads.length > 0 && (
          <div className="bulk-actions">
            <span>{selectedLeads.length} selected</span>
            <Button variant="secondary" size="sm">Export</Button>
            <Button variant="danger" size="sm">Delete</Button>
          </div>
        )}
      </div>
      <DataTable columns={columns} data={filteredLeads} selectable selectedRows={selectedLeads}
        onSelectRow={(id, checked) => {
          if (checked) setSelectedLeads([...selectedLeads, id]);
          else setSelectedLeads(selectedLeads.filter(lid => lid !== id));
        }}
        onSelectAll={(checked) => {
          if (checked) setSelectedLeads(filteredLeads.map(l => l.id));
          else setSelectedLeads([]);
        }}
        loading={loading} />
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add New Lead"
        footer={<>
          <Button variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Button>
          <Button variant="primary" onClick={addLead} loading={loading}>Add Lead</Button>
        </>}>
        <div className="form-group">
          <label>Email Address *</label>
          <input type="email" value={newLead.email} placeholder="email@example.com"
            onChange={(e) => setNewLead({ ...newLead, email: e.target.value })} />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>First Name</label>
            <input type="text" value={newLead.firstName} placeholder="First name"
              onChange={(e) => setNewLead({ ...newLead, firstName: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Last Name</label>
            <input type="text" value={newLead.lastName} placeholder="Last name"
              onChange={(e) => setNewLead({ ...newLead, lastName: e.target.value })} />
          </div>
        </div>
        <div className="form-group">
          <label>Company</label>
          <input type="text" value={newLead.company} placeholder="Company name"
            onChange={(e) => setNewLead({ ...newLead, company: e.target.value })} />
        </div>
        <div className="form-group">
          <label>Status</label>
          <select value={newLead.status} onChange={(e) => setNewLead({ ...newLead, status: e.target.value })}>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="qualified">Qualified</option>
            <option value="converted">Converted</option>
          </select>
        </div>
      </Modal>
    </div>
  );
};

export default Leads;
