import { useNavigate } from 'react-router-dom';
import { OrgPage } from './OrgPage.jsx';
import { getStreets, createStreet, updateStreet, deleteStreet, getWards } from '../../api/organization.api.js';

export default function Streets() {
  const navigate = useNavigate();

  return (
    <OrgPage title="Streets" fetchFn={getStreets} createFn={createStreet} updateFn={updateStreet} deleteFn={deleteStreet}
      parentLabel="Ward" parentFetchFn={getWards} parentKey="ward_id"
      onView={(row) => navigate(`/org/streets/${row.id}`)}
      columns={[
        {
          key: 'name',
          label: 'Name',
          render: r => (
            <strong
              style={{ color: 'var(--brand)', cursor: 'pointer' }}
              onClick={() => navigate(`/org/streets/${r.id}`)}
            >
              {r.name}
            </strong>
          ),
        },
        { key: '_ward', label: 'Ward', dim: true, render: r => r.ward?.name || '—' },
        { key: 'status', label: 'Status', render: r => <span className={`badge badge-${r.status === 'active' ? 'online' : 'offline'}`}>{r.status}</span> },
      ]}
      formFields={[
        { key: 'name', label: 'Street / Area Name', required: true },
        { key: 'description', label: 'Description' },
      ]}
      defaultForm={{ ward_id: '', name: '', description: '' }}
    />
  );
}
