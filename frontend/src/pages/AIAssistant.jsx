import React, { useState, useRef, useEffect } from 'react';
import Button from '../components/Button';
import Modal from '../components/Modal';
import { useNotification } from '../context/NotificationContext';
import { useApi } from '../hooks/useApi';

const AIAssistant = () => {
  const { api } = useApi();
  const { success, error } = useNotification();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const messagesEndRef = useRef(null);
  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => scrollToBottom(), [messages]);
  const templates = [
    { title: 'Write Welcome Email', prompt: 'Write a welcome email for new subscribers' },
    { title: 'Create Subject Lines', prompt: 'Generate 5 catchy subject lines for a product announcement' },
    { title: 'Email Body', prompt: 'Write a promotional email body for our spring sale' },
    { title: 'Follow-up Email', prompt: 'Create a follow-up email for non-responders' }
  ];
  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMessage = { role: 'user', content: input, timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    try {
      const res = await api('/ai/generate', {
        method: 'POST',
        body: JSON.stringify({ prompt: input, type: 'content' })
      });
      const aiMessage = { role: 'assistant', content: res.content || res.text || 'Here is your generated content...', timestamp: new Date() };
      setMessages(prev => [...prev, aiMessage]);
    } catch (err) {
      error('Failed to generate content');
      setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error.', timestamp: new Date(), isError: true }]);
    } finally { setLoading(false); }
  };
  const handleTemplateClick = (template) => { setInput(template.prompt); setShowTemplateModal(false); };
  const copyToClipboard = (text) => { navigator.clipboard.writeText(text); success('Copied to clipboard'); };
  return (
    <div className="ai-assistant-page">
      <div className="page-header">
        <h1>AI Assistant</h1>
        <Button variant="secondary" onClick={() => setShowTemplateModal(true)}>Templates</Button>
      </div>
      <div className="chat-container">
        <div className="messages">
          {messages.length === 0 && (
            <div className="empty-chat">
              <div className="ai-icon">AI</div>
              <h3>How can I help you today?</h3>
              <p>I can help you write emails, create subject lines, or generate marketing copy.</p>
              <div className="suggestion-chips">
                {templates.slice(0, 3).map((t, i) => (
                  <button key={i} onClick={() => setInput(t.prompt)}>{t.title}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div key={idx} className={`message message-${msg.role} ${msg.isError ? 'error' : ''}`}>
              <div className="message-avatar">{msg.role === 'user' ? 'U' : 'AI'}</div>
              <div className="message-content">
                <div className="message-text">{msg.content}</div>
                <div className="message-actions">
                  {msg.role === 'assistant' && <button onClick={() => copyToClipboard(msg.content)}>Copy</button>}
                  <span className="message-time">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="message message-assistant loading">
              <div className="message-avatar">AI</div>
              <div className="message-content"><div className="typing-indicator"><span></span><span></span><span></span></div></div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <div className="chat-input">
          <textarea value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }}}
            placeholder="Ask me to write an email, subject line, or marketing copy..." rows={3} />
          <Button variant="primary" onClick={sendMessage} loading={loading} disabled={!input.trim()}>Send</Button>
        </div>
      </div>
      <Modal isOpen={showTemplateModal} onClose={() => setShowTemplateModal(false)} title="Templates">
        <div className="template-list">
          {templates.map((t, i) => (
            <button key={i} className="template-item" onClick={() => handleTemplateClick(t)}>
              <h4>{t.title}</h4>
              <p>{t.prompt}</p>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
};

export default AIAssistant;
