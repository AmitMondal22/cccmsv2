import { useState, useEffect, useCallback } from 'react';
import { Wrench } from 'lucide-react';
import { getMaintenanceReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function MaintenanceReportPage() {
  const today = new Date().toISOString().split('T')[0];
  const last30 = new Date(Date.now() - 30 * 864e5).toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(last30);
  const [toDate, setToDate] = useState(today);
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMaintenanceReport({
        from: fromDate,
        to: toDate,
        status: status || undefined,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRows([]);
    }
    setLoading(false);
  }, [fromDate, toDate, status]);

  useEffect(() => {
    loadReport();
  }, []);

  const openCount = rows.filter(r => r.status !== 'resolved' && r.status !== 'closed').length;
  const resolvedCount = rows.filter(r => r.status === 'resolved' || r.status === 'closed').length;

  const summaryCards = [
    { label: 'Total Tickets', value: rows.length, color: '#38bdf8' },
    { label: 'Open / Pending', value: openCount, color: '#f59e0b' },
    { label: 'Resolved / Closed', value: resolvedCount, color: '#22c55e' },
  ];

  const columns = [
    { key: 'ticket_number', label: 'Ticket #', render: r => <strong>{r.ticket_number || `#${r.id}`}</strong>, exportValue: r => r.ticket_number || `#${r.id}` },
    { key: 'device', label: 'Device', render: r => r.device?.uid || `#${r.device_id}`, exportValue: r => r.device?.uid || `#${r.device_id}` },
    { key: 'title', label: 'Issue Title' },
    { key: 'priority', label: 'Priority', render: r => <span className="badge badge-info">{(r.priority || 'medium').toUpperCase()}</span> },
    { key: 'status', label: 'Status', render: r => <span className={`badge badge-${r.status === 'resolved' || r.status === 'closed' ? 'online' : 'fault'}`}>{r.status}</span> },
    {
      key: 'created_at',
      label: 'Created At (IST)',
      render: r => r.created_at ? new Date(r.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—',
      exportValue: r => r.created_at ? new Date(r.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—',
    },
  ];

  return (
    <ReportPageLayout
      title="Maintenance & Service Report"
      subtitle="Field maintenance tickets, technician assignments, and resolution history"
      icon={Wrench}
      csvFilename="maintenance_report"
      filterSummary={`Date: ${fromDate} to ${toDate}${status ? ` | Status: ${status}` : ' | All Status'}`}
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
            <label className="form-label">Status</label>
            <select className="form-select" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All Status</option>
              <option value="open">Open</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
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

