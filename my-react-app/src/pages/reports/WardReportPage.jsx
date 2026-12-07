import { useState, useEffect, useCallback } from 'react';
import { MapPin } from 'lucide-react';
import { getWards } from '../../api/organization.api.js';
import { getWardReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function WardReportPage() {
  const [wards, setWards] = useState([]);
  const [wardId, setWardId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async (id = wardId) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getWardReport(id);
      setReport(res.data || null);
    } catch {
      setReport(null);
    }
    setLoading(false);
  }, [wardId]);

  useEffect(() => {
    (async () => {
      try {
        const res = await getWards();
        const list = res.data || [];
        setWards(list);
        if (list.length > 0) {
          setWardId(String(list[0].id));
          loadReport(list[0].id);
        }
      } catch {}
    })();
  }, []);

  const summary = report?.summary || {};
  const rows = report?.streets || [];
  const selectedWardObj = wards.find(w => String(w.id) === String(wardId));

  const summaryCards = report ? [
    { label: 'Total Devices', value: summary.totalDevices ?? 0, color: '#38bdf8' },
    { label: 'Online', value: summary.online ?? 0, color: '#22c55e' },
    { label: 'Offline', value: summary.offline ?? 0, color: '#ef4444' },
    { label: 'Lights ON', value: summary.lightsOn ?? 0, color: '#f59e0b' },
    { label: 'Faults', value: summary.faults ?? 0, color: '#f97316' },
    { label: 'Total Energy', value: `${summary.energyTotal ?? 0} kWh`, color: '#a855f7' },
  ] : [];

  const columns = [
    { key: 'name', label: 'Street / Area', render: r => <strong>{r.name}</strong> },
    { key: 'totalDevices', label: 'Total Devices' },
    { key: 'online', label: 'Online', render: r => <span style={{ color: '#22c55e', fontWeight: 600 }}>{r.online}</span> },
    { key: 'offline', label: 'Offline', render: r => <span style={{ color: '#ef4444', fontWeight: 600 }}>{r.offline}</span> },
    { key: 'lightsOn', label: 'Lights ON', render: r => <span style={{ color: '#f59e0b', fontWeight: 600 }}>{r.lightsOn}</span> },
    { key: 'faults', label: 'Faults', render: r => <span style={{ color: r.faults > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 600 }}>{r.faults}</span> },
    { key: 'energyTotal', label: 'Energy (kWh)', render: r => <strong style={{ color: '#38bdf8' }}>{r.energyTotal} kWh</strong>, exportValue: r => `${r.energyTotal} kWh` },
  ];

  return (
    <ReportPageLayout
      title="Ward Operational Report"
      subtitle="Street-level device status, lighting, faults, and energy report per ward"
      icon={MapPin}
      csvFilename={`ward_report_${selectedWardObj?.name || 'all'}`}
      filterSummary={`Ward: ${selectedWardObj?.name || 'None'}`}
      summaryCards={summaryCards}
      columns={columns}
      rows={rows}
      loading={loading}
      onGenerate={() => loadReport(wardId)}
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 240 }}>
            <label className="form-label">Select Ward</label>
            <select className="form-select" value={wardId} onChange={(e) => setWardId(e.target.value)}>
              <option value="">Select Ward</option>
              {wards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => loadReport(wardId)} disabled={!wardId || loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}

