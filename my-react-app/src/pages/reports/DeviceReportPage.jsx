import { useState, useEffect, useCallback } from 'react';
import { FileText } from 'lucide-react';
import { getCities, getZones, getWards } from '../../api/organization.api.js';
import { getDeviceSummaryReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function DeviceReportPage() {
  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [cityId, setCityId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [wardId, setWardId] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDeviceSummaryReport({
        city_id: cityId || undefined,
        zone_id: zoneId || undefined,
        ward_id: wardId || undefined,
        search: search || undefined,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRows([]);
    }
    setLoading(false);
  }, [cityId, zoneId, wardId, search]);

  useEffect(() => {
    Promise.all([getCities(), getZones(), getWards()])
      .then(([c, z, w]) => {
        setCities(c.data || []);
        setZones(z.data || []);
        setWards(w.data || []);
      })
      .catch(() => {});
    loadReport();
  }, []);

  const onlineCount = rows.filter(r => r.connectivity_status === 'online').length;
  const lightsOnCount = rows.filter(r => r.light_status === 'on').length;
  const totalKwh = rows.reduce((s, r) => s + Number(r.kwh || 0), 0);

  const summaryCards = [
    { label: 'Total Devices', value: rows.length, color: '#38bdf8' },
    { label: 'Online', value: onlineCount, color: '#22c55e' },
    { label: 'Lights ON', value: lightsOnCount, color: '#f59e0b' },
    { label: 'Total Energy', value: `${totalKwh.toFixed(2)} kWh`, color: '#a855f7' },
  ];

  const columns = [
    { key: 'uid', label: 'Device UID', render: r => <strong>{r.uid}</strong> },
    { key: 'name', label: 'Name' },
    { key: 'city', label: 'City', dim: true },
    { key: 'zone', label: 'Zone', dim: true },
    { key: 'ward', label: 'Ward', dim: true },
    {
      key: 'connectivity_status',
      label: 'Connectivity',
      render: r => <span className={`badge badge-${r.connectivity_status === 'online' ? 'online' : 'offline'}`}>{r.connectivity_status}</span>,
    },
    {
      key: 'light_status',
      label: 'Light',
      render: r => <span className={`badge badge-${r.light_status === 'on' ? 'on' : 'off'}`}>{(r.light_status || 'off').toUpperCase()}</span>,
      exportValue: r => (r.light_status || 'off').toUpperCase(),
    },
    { key: 'voltage', label: 'Voltage (V)', render: r => `${Number(r.voltage || 0).toFixed(1)} V`, exportValue: r => Number(r.voltage || 0).toFixed(1) },
    { key: 'current', label: 'Current (A)', render: r => `${Number(r.current || 0).toFixed(3)} A`, exportValue: r => Number(r.current || 0).toFixed(3) },
    { key: 'real_power', label: 'Power (W)', render: r => `${Number(r.real_power || 0).toFixed(1)} W`, exportValue: r => Number(r.real_power || 0).toFixed(1) },
    { key: 'kwh', label: 'Energy (kWh)', render: r => <strong style={{ color: '#38bdf8' }}>{r.kwh}</strong> },
    { key: 'run_hours', label: 'Burn Hours', render: r => `${r.run_hours} h` },
  ];

  return (
    <ReportPageLayout
      title="Device Operational Report"
      subtitle="Full ILM street light fleet electrical parameters, connectivity, and energy summary"
      icon={FileText}
      csvFilename="device_operational_report"
      filterSummary={[
        cityId && `City ID: ${cityId}`,
        zoneId && `Zone ID: ${zoneId}`,
        wardId && `Ward ID: ${wardId}`,
        search && `Search: ${search}`,
      ].filter(Boolean).join(' | ') || 'All Devices'}
      summaryCards={summaryCards}
      columns={columns}
      rows={rows}
      loading={loading}
      onGenerate={loadReport}
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 160 }}>
            <label className="form-label">City</label>
            <select className="form-select" value={cityId} onChange={e => { setCityId(e.target.value); setZoneId(''); setWardId(''); }}>
              <option value="">All Cities</option>
              {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 160 }}>
            <label className="form-label">Zone</label>
            <select className="form-select" value={zoneId} onChange={e => { setZoneId(e.target.value); setWardId(''); }}>
              <option value="">All Zones</option>
              {zones.filter(z => !cityId || String(z.city_id) === String(cityId)).map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 160 }}>
            <label className="form-label">Ward</label>
            <select className="form-select" value={wardId} onChange={e => setWardId(e.target.value)}>
              <option value="">All Wards</option>
              {wards.filter(w => !zoneId || String(w.zone_id) === String(zoneId)).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 200 }}>
            <label className="form-label">Search UID / Name</label>
            <input type="text" className="form-input" placeholder="Search device..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadReport} disabled={loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}

