import { useState, useEffect } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';

export default function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Delete',
  itemLabel = '',
  description = '',
  loading = false,
  error = '',
}) {
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (open) setConfirmText('');
  }, [open]);

  const isConfirmed = confirmText.trim() === 'DELETE';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isConfirmed || loading) return;
    onConfirm();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '12px 14px',
            borderRadius: 10,
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#ef4444',
            fontSize: 13,
          }}
        >
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              Delete {itemLabel || 'this item'}?
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {description || 'This action cannot be undone.'}
            </div>
          </div>
        </div>

        {error && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid #ef4444',
              color: '#ef4444',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        <div>
          <label className="form-label" style={{ fontSize: 12.5 }}>
            Type <strong style={{ color: '#ef4444', fontFamily: 'monospace' }}>DELETE</strong> to confirm
          </label>
          <input
            type="text"
            className="form-input"
            placeholder="Type DELETE"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoFocus
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-danger"
            disabled={!isConfirmed || loading}
            style={{ opacity: !isConfirmed || loading ? 0.55 : 1 }}
          >
            <Trash2 size={14} /> {loading ? 'Deleting…' : 'Confirm Delete'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

