import { useNavigate } from 'react-router-dom';
import { OrgPage } from './OrgPage.jsx';
import { getZones, createZone, updateZone, deleteZone, getCities } from '../../api/organization.api.js';

export default function Zones() {
  const navigate = useNavigate();

  return (
    <OrgPage title="Zones" fetchFn={getZones} createFn={createZone} updateFn={updateZone} deleteFn={deleteZone}
      parentLabel="City" parentFetchFn={getCities} parentKey="city_id"
      onView={(row) => navigate(`/org/zones/${row.id}`)}
      columns={[
        {
          key: 'name',
          label: 'Name',
          render: r => (
            <strong
              style={{ color: 'var(--brand)', cursor: 'pointer' }}
              onClick={() => navigate(`/org/zones/${r.id}`)}
            >
              {r.name}
            </strong>
          ),
        },
        { key: 'code', label: 'Code', dim: true },
        { key: '_city', label: 'City', dim: true, render: r => r.city?.name || '—' },
        { key: 'status', label: 'Status', render: r => <span className={`badge badge-${r.status === 'active' ? 'online' : 'offline'}`}>{r.status}</span> },
      ]}
      formFields={[
        { key: 'name', label: 'Zone Name', required: true },
        { key: 'code', label: 'Zone Code' },
        { key: 'description', label: 'Description' },
      ]}
      defaultForm={{ city_id: '', name: '', code: '', description: '' }}
    />
  );
}
