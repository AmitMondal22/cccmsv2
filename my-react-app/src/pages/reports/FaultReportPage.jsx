import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getFaultReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function FaultReportPage() {
  const today = new Date().toISOString().split('T')[0];
  const last7 = new Date(Date.now() - 7 * 864e5).toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(last7);
  const [toDate, setToDate] = useState(today);
  const [severity, setSeverity] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getFaultReport({
        from: fromDate,
        to: toDate,
        severity: severity || undefined,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRows([]);
    }
    setLoading(false);
  }, [fromDate, toDate, severity]);

  useEffect(() => {
    loadReport();
  }, []);

  const criticalCount = rows.filter(r => r.severity === 'critical').length;
  const openCount = rows.filter(r => r.status === 'open').length;

  const summaryCards = [
    { label: 'Total Incidents', value: rows.length, color: '#38bdf8' },
    { label: 'Open Faults', value: openCount, color: '#ef4444' },
    { label: 'Critical', value: criticalCount, color: '#f97316' },
  ];

  const columns = [
    {
      key: 'detected_at',
      label: 'Detected At (IST)',
      render: r => new Date(r.detected_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      exportValue: r => new Date(r.detected_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    { key: 'device', label: 'Device', render: r => <strong>{r.device?.uid || `#${r.device_id}`}</strong>, exportValue: r => r.device?.uid || `#${r.device_id}` },
    { key: 'alert_type', label: 'Fault Type' },
    { key: 'severity', label: 'Severity', render: r => <span className="badge badge-fault">{r.severity}</span> },
    { key: 'message', label: 'Message', dim: true },
    { key: 'status', label: 'Status', render: r => <span className={`badge badge-${r.status === 'resolved' ? 'online' : 'fault'}`}>{r.status}</span> },
  ];

  return (
    <ReportPageLayout
      title="Fault & Outage Incidents Report"
      subtitle="Historical alarm, power outage, and device fault incident log"
      icon={AlertTriangle}
      csvFilename="fault_incidents_report"
      filterSummary={`Date: ${fromDate} to ${toDate}${severity ? ` | Severity: ${severity}` : ' | All Severities'}`}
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
          <div style={{ minWidth: 160 }}>
            <label className="form-label">Severity</label>
            <select className="form-select" value={severity} onChange={e => setSeverity(e.target.value)}>
              <option value="">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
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

