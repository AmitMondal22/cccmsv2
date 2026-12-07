import { useState, useEffect } from 'react';
import { getUsers, createUser, updateUser, deleteUser } from '../../api/user.api.js';
import Modal from '../../components/common/Modal.jsx';
import { Plus, Edit2, UserX, Shield } from 'lucide-react';
import { PERMISSION_LIST, ROLE_OPTIONS, ROLE_DEFAULT_PERMISSIONS } from '../../utils/permissions.js';

const defaultForm = {
  name: '',
  email: '',
  password: '',
  role: 'maintenance_user',
  custom_role_label: '',
  permissions: ROLE_DEFAULT_PERMISSIONS.maintenance_user,
  phone: '',
  is_active: true,
};

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

  const fetch = async () => {
    try { const res = await getUsers(); setUsers(res.data || []); } catch {}
    setLoading(false);
  };

  useEffect(() => { fetch(); }, []);

  const openCreate = () => {
    setFormErr('');
    setForm({ ...defaultForm, permissions: [...ROLE_DEFAULT_PERMISSIONS.maintenance_user] });
    setEditing(null);
    setModal(true);
  };

  const openEdit = (u) => {
    setFormErr('');
    const perms = Array.isArray(u.permissions)
      ? u.permissions
      : (ROLE_DEFAULT_PERMISSIONS[u.role] || []);
    setForm({
      ...defaultForm,
      ...u,
      custom_role_label: u.custom_role_label || '',
      permissions: [...perms],
      password: '',
    });
    setEditing(u.id);
    setModal(true);
  };

  const handleRoleChange = (newRole) => {
    const presetPerms = ROLE_DEFAULT_PERMISSIONS[newRole] || [];
    setForm(p => ({ ...p, role: newRole, permissions: [...presetPerms] }));
  };

  const togglePermission = (key) => {
    setForm(p => {
      const cur = Array.isArray(p.permissions) ? p.permissions : [];
      const next = cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key];
      return { ...p, permissions: next };
    });
  };

  const handleSave = async () => {
    if (!form.name?.trim() || !form.email?.trim()) {
      setFormErr('Name and Email are required');
      return;
    }
    setSaving(true);
    setFormErr('');
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        custom_role_label: form.custom_role_label?.trim() || null,
        permissions: form.role === 'super_admin'
          ? PERMISSION_LIST.map(p => p.key)
          : (Array.isArray(form.permissions) ? form.permissions : []),
        phone: form.phone || null,
        is_active: form.is_active,
      };
      if (form.password) payload.password = form.password;

      if (editing) await updateUser(editing, payload);
      else await createUser(payload);
      setModal(false);
      fetch();
    } catch (e) {
      setFormErr(e.response?.data?.error || 'Failed to save user');
    }
    setSaving(false);
  };

  const handleDeactivate = async (id) => {
    if (!confirm('Deactivate this user?')) return;
    await deleteUser(id);
    fetch();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Users &amp; Permissions</h1>
          <p className="page-subtitle">{users.length} users registered · Granular role &amp; module access control</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={14} /> Add User</button>
      </div>

      {loading ? <div className="loading-spinner"><div className="spinner" /></div> : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>User Type / Role</th>
                <th>Permissions</th>
                <th>Phone</th>
                <th>Last Login</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => {
                const permCount = u.role === 'super_admin'
                  ? PERMISSION_LIST.length
                  : (Array.isArray(u.permissions) ? u.permissions.length : (ROLE_DEFAULT_PERMISSIONS[u.role]?.length || 0));
                return (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td className="dim">{u.email}</td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <code style={{ background: 'var(--bg-secondary)', padding: '2px 8px', borderRadius: 4, fontSize: 11, width: 'fit-content' }}>
                          {u.custom_role_label || u.role.replace(/_/g, ' ')}
                        </code>
                        {u.custom_role_label && (
                          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{u.role}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Shield size={11} /> {u.role === 'super_admin' ? 'All Access' : `${permCount} / ${PERMISSION_LIST.length}`}
                      </span>
                    </td>
                    <td className="dim">{u.phone || '—'}</td>
                    <td className="dim" style={{ fontSize: 11 }}>{u.last_login ? new Date(u.last_login).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Never'}</td>
                    <td><span className={`badge ${u.is_active ? 'badge-online' : 'badge-offline'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(u)} title="Edit User & Permissions"><Edit2 size={12} /></button>
                        <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDeactivate(u.id)} title="Deactivate User"><UserX size={12} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        title={editing ? 'Edit User & Permissions' : 'Create User & Permissions'}
        open={modal}
        onClose={() => setModal(false)}
        width={680}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editing ? 'Update User' : 'Create User'}</button>
          </>
        }
      >
        {formErr && (
          <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(239,68,68,0.12)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 12, marginBottom: 12 }}>
            {formErr}
          </div>
        )}
        <div className="form-grid">
          <div className="form-group"><label className="form-label">Full Name *</label><input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Email *</label><input type="email" className="form-input" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Password {editing && '(leave blank to keep)'}</label><input type="password" className="form-input" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Phone</label><input className="form-input" value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} /></div>
          <div className="form-group">
            <label className="form-label">User Role Preset</label>
            <select className="form-select" value={form.role} onChange={e => handleRoleChange(e.target.value)}>
              {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Custom User Type Label (Optional)</label>
            <input className="form-input" placeholder="e.g. Field Operator, Night Supervisor..." value={form.custom_role_label || ''} onChange={e => setForm(p => ({ ...p, custom_role_label: e.target.value }))} />
          </div>
        </div>

        {/* Granular Module Permissions */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Shield size={14} color="var(--brand)" /> Allowed Permissions ({form.role === 'super_admin' ? 'All' : (form.permissions?.length || 0)})
            </div>
            {form.role !== 'super_admin' && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm(p => ({ ...p, permissions: PERMISSION_LIST.map(x => x.key) }))}>
                  Select All
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm(p => ({ ...p, permissions: [] }))}>
                  Clear All
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 8 }}>
            {PERMISSION_LIST.map((perm) => {
              const checked = form.role === 'super_admin' || (form.permissions || []).includes(perm.key);
              return (
                <label
                  key={perm.key}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: checked ? '1.5px solid var(--brand)' : '1px solid var(--border)',
                    background: checked ? 'rgba(37,99,235,0.08)' : 'var(--bg-secondary)',
                    cursor: form.role === 'super_admin' ? 'default' : 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={form.role === 'super_admin'}
                    onChange={() => togglePermission(perm.key)}
                    style={{ marginTop: 2 }}
                  />
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{perm.label}</div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{perm.desc}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
}
