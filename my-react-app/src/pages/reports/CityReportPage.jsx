import { useState, useEffect, useCallback } from 'react';
import { Globe } from 'lucide-react';
import { getCities } from '../../api/organization.api.js';
import { getCityReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function CityReportPage() {
  const [cities, setCities] = useState([]);
  const [cityId, setCityId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async (id = cityId) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getCityReport(id);
      setReport(res.data || null);
    } catch {
      setReport(null);
    }
    setLoading(false);
  }, [cityId]);

  useEffect(() => {
    (async () => {
      try {
        const res = await getCities();
        const list = res.data || [];
        setCities(list);
        if (list.length > 0) {
          setCityId(String(list[0].id));
          loadReport(list[0].id);
        }
      } catch {}
    })();
  }, []);

  const summary = report?.summary || {};
  const rows = report?.zones || [];
  const selectedCityObj = cities.find(c => String(c.id) === String(cityId));

  const summaryCards = report ? [
    { label: 'Total Devices', value: summary.totalDevices ?? 0, color: '#38bdf8' },
    { label: 'Online', value: summary.online ?? 0, color: '#22c55e' },
    { label: 'Offline', value: summary.offline ?? 0, color: '#ef4444' },
    { label: 'Lights ON', value: summary.lightsOn ?? 0, color: '#f59e0b' },
    { label: 'Active Faults', value: summary.activeFaults ?? 0, color: '#f97316' },
    { label: 'Total Energy', value: `${summary.energyTotal ?? 0} kWh`, color: '#a855f7' },
  ] : [];

  const columns = [
    { key: 'name', label: 'Zone Name', render: r => <strong>{r.name}</strong> },
    { key: 'code', label: 'Code', dim: true },
    { key: 'totalDevices', label: 'Total Devices' },
    { key: 'online', label: 'Online', render: r => <span style={{ color: '#22c55e', fontWeight: 600 }}>{r.online}</span> },
    { key: 'offline', label: 'Offline', render: r => <span style={{ color: '#ef4444', fontWeight: 600 }}>{r.offline}</span> },
    { key: 'lightsOn', label: 'Lights ON', render: r => <span style={{ color: '#f59e0b', fontWeight: 600 }}>{r.lightsOn}</span> },
    { key: 'faults', label: 'Faults', render: r => <span style={{ color: r.faults > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 600 }}>{r.faults}</span> },
    { key: 'energyTotal', label: 'Energy (kWh)', render: r => <strong style={{ color: '#38bdf8' }}>{r.energyTotal} kWh</strong>, exportValue: r => `${r.energyTotal} kWh` },
  ];

  return (
    <ReportPageLayout
      title="City Operational Report"
      subtitle="Zone-by-zone fleet connectivity, lighting, fault, and energy summary per city"
      icon={Globe}
      csvFilename={`city_report_${selectedCityObj?.name || 'all'}`}
      filterSummary={`City: ${selectedCityObj?.name || 'None'}`}
      summaryCards={summaryCards}
      columns={columns}
      rows={rows}
      loading={loading}
      onGenerate={() => loadReport(cityId)}
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 240 }}>
            <label className="form-label">Select City</label>
            <select className="form-select" value={cityId} onChange={(e) => setCityId(e.target.value)}>
              <option value="">Select City</option>
              {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => loadReport(cityId)} disabled={!cityId || loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}

