import { useState, useEffect, useCallback } from 'react';
import { Zap } from 'lucide-react';
import { getDevices } from '../../api/device.api.js';
import { getTelemetryDataReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function EnergyReportPage() {
  const today = new Date().toISOString().split('T')[0];
  const last7 = new Date(Date.now() - 7 * 864e5).toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(last7);
  const [toDate, setToDate] = useState(today);
  const [deviceId, setDeviceId] = useState('');
  const [devices, setDevices] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTelemetryDataReport({
        from: fromDate,
        to: toDate,
        device_id: deviceId || undefined,
        limit: 500,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRows([]);
    }
    setLoading(false);
  }, [fromDate, toDate, deviceId]);

  useEffect(() => {
    getDevices({ limit: 300 }).then(r => setDevices(r.data?.data || [])).catch(() => {});
    loadReport();
  }, []);

  const totalKwh = rows.reduce((s, r) => s + Number(r.kwh || 0), 0);
  const avgPower = rows.length > 0 ? rows.reduce((s, r) => s + Number(r.real_power || 0), 0) / rows.length : 0;

  const summaryCards = [
    { label: 'Telemetry Records', value: rows.length, color: '#38bdf8' },
    { label: 'Cumulative kWh Sum', value: `${totalKwh.toFixed(2)} kWh`, color: '#10b981' },
    { label: 'Avg Real Power', value: `${avgPower.toFixed(1)} W`, color: '#f59e0b' },
  ];

  const columns = [
    {
      key: 'server_timestamp',
      label: 'Timestamp (IST)',
      render: r => new Date(r.server_timestamp || r.packet_timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      exportValue: r => new Date(r.server_timestamp || r.packet_timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    { key: 'uid', label: 'Device UID', render: r => <strong>{r.uid}</strong> },
    { key: 'voltage', label: 'Voltage (V)', render: r => `${Number(r.voltage || 0).toFixed(1)} V`, exportValue: r => Number(r.voltage || 0).toFixed(1) },
    { key: 'current', label: 'Current (A)', render: r => `${Number(r.current || 0).toFixed(3)} A`, exportValue: r => Number(r.current || 0).toFixed(3) },
    { key: 'real_power', label: 'Power (W)', render: r => `${Number(r.real_power || 0).toFixed(1)} W`, exportValue: r => Number(r.real_power || 0).toFixed(1) },
    { key: 'pf', label: 'PF', render: r => Number(r.pf || 0).toFixed(2) },
    { key: 'kwh', label: 'Energy (kWh)', render: r => <strong style={{ color: '#10b981' }}>{Number(r.kwh || 0).toFixed(3)}</strong>, exportValue: r => Number(r.kwh || 0).toFixed(3) },
    { key: 'run_hours', label: 'Run Hours', render: r => `${Number(r.run_hours || 0).toFixed(1)} h`, exportValue: r => Number(r.run_hours || 0).toFixed(1) },
    {
      key: 'light_status',
      label: 'Light',
      render: r => <span className={`badge badge-${r.light_status ? 'on' : 'off'}`}>{r.light_status ? 'ON' : 'OFF'}</span>,
      exportValue: r => (r.light_status ? 'ON' : 'OFF'),
    },
  ];

  return (
    <ReportPageLayout
      title="Energy & Telemetry Report"
      subtitle="Historical electrical energy (kWh), power, voltage, and burn-hour telemetry log"
      icon={Zap}
      csvFilename="energy_telemetry_report"
      filterSummary={`Date: ${fromDate} to ${toDate}${deviceId ? ` | Device ID: ${deviceId}` : ' | All Devices'}`}
      summaryCards={summaryCards}
      columns={columns}
      rows={rows}
      loading={loading}
      onGenerate={loadReport}
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <label className="form-label">From Date</label>
            <input type="date" className="form-input" value={fromDate} max={toDate || today} onChange={e => setFromDate(e.target.value)} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" className="form-input" value={toDate} min={fromDate} max={today} onChange={e => setToDate(e.target.value)} />
          </div>
          <div style={{ minWidth: 220 }}>
            <label className="form-label">Device</label>
            <select className="form-select" value={deviceId} onChange={e => setDeviceId(e.target.value)}>
              <option value="">All Devices</option>
              {devices.map(d => <option key={d.id} value={d.id}>{d.uid} - {d.name}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadReport} disabled={loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}

