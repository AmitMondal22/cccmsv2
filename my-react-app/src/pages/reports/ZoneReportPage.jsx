import { useState, useEffect, useCallback } from 'react';
import { Building2 } from 'lucide-react';
import { getZones } from '../../api/organization.api.js';
import { getZoneReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function ZoneReportPage() {
  const [zones, setZones] = useState([]);
  const [zoneId, setZoneId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async (id = zoneId) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getZoneReport(id);
      setReport(res.data || null);
    } catch {
      setReport(null);
    }
    setLoading(false);
  }, [zoneId]);

  useEffect(() => {
    (async () => {
      try {
        const res = await getZones();
        const list = res.data || [];
        setZones(list);
        if (list.length > 0) {
          setZoneId(String(list[0].id));
          loadReport(list[0].id);
        }
      } catch {}
    })();
  }, []);

  const summary = report?.summary || {};
  const rows = report?.wards || [];
  const selectedZoneObj = zones.find(z => String(z.id) === String(zoneId));

  const summaryCards = report ? [
    { label: 'Total Devices', value: summary.totalDevices ?? 0, color: '#38bdf8' },
    { label: 'Online', value: summary.online ?? 0, color: '#22c55e' },
    { label: 'Offline', value: summary.offline ?? 0, color: '#ef4444' },
    { label: 'Lights ON', value: summary.lightsOn ?? 0, color: '#f59e0b' },
    { label: 'Faults', value: summary.faults ?? 0, color: '#f97316' },
    { label: 'Total Energy', value: `${summary.energyTotal ?? 0} kWh`, color: '#a855f7' },
  ] : [];

  const columns = [
    { key: 'name', label: 'Ward Name', render: r => <strong>{r.name}</strong> },
    { key: 'number', label: 'Ward No.', dim: true },
    { key: 'totalDevices', label: 'Total Devices' },
    { key: 'online', label: 'Online', render: r => <span style={{ color: '#22c55e', fontWeight: 600 }}>{r.online}</span> },
    { key: 'offline', label: 'Offline', render: r => <span style={{ color: '#ef4444', fontWeight: 600 }}>{r.offline}</span> },
    { key: 'lightsOn', label: 'Lights ON', render: r => <span style={{ color: '#f59e0b', fontWeight: 600 }}>{r.lightsOn}</span> },
    { key: 'faults', label: 'Faults', render: r => <span style={{ color: r.faults > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 600 }}>{r.faults}</span> },
    { key: 'energyTotal', label: 'Energy (kWh)', render: r => <strong style={{ color: '#38bdf8' }}>{r.energyTotal} kWh</strong>, exportValue: r => `${r.energyTotal} kWh` },
  ];

  return (
    <ReportPageLayout
      title="Zone Operational Report"
      subtitle="Ward-level device availability, lighting status, faults, and kWh consumption per zone"
      icon={Building2}
      csvFilename={`zone_report_${selectedZoneObj?.name || 'all'}`}
      filterSummary={`Zone: ${selectedZoneObj?.name || 'None'}`}
      summaryCards={summaryCards}
      columns={columns}
      rows={rows}
      loading={loading}
      onGenerate={() => loadReport(zoneId)}
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 240 }}>
            <label className="form-label">Select Zone</label>
            <select className="form-select" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
              <option value="">Select Zone</option>
              {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => loadReport(zoneId)} disabled={!zoneId || loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}

