import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { getDevices } from '../../api/device.api.js';
import { getDeviceChangeReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

const CHANGE_TYPE_LABELS = {
  light_replaced: 'Light Replaced',
  device_replaced: 'Device Replaced',
  controller_changed: 'Controller Changed',
  driver_replaced: 'Driver Replaced',
  wiring_repaired: 'Wiring Repaired',
  other: 'Other',
};

export default function DeviceChangeReportPage() {
  const today = new Date().toISOString().split('T')[0];
  const last30 = new Date(Date.now() - 30 * 864e5).toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(last30);
  const [toDate, setToDate] = useState(today);
  const [deviceId, setDeviceId] = useState('');
  const [changeType, setChangeType] = useState('');
  const [search, setSearch] = useState('');
  const [devices, setDevices] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDeviceChangeReport({
        from: fromDate,
        to: toDate,
        device_id: deviceId || undefined,
        change_type: changeType || undefined,
        search: search || undefined,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRows([]);
    }
    setLoading(false);
  }, [fromDate, toDate, deviceId, changeType, search]);

  useEffect(() => {
    getDevices({ limit: 300 }).then(r => setDevices(r.data?.data || [])).catch(() => {});
    loadReport();
  }, []);

  const lightReplacedCount = rows.filter(r => r.change_type === 'light_replaced').length;
  const deviceReplacedCount = rows.filter(r => r.change_type === 'device_replaced').length;

  const summaryCards = [
    { label: 'Total Changes', value: rows.length, color: '#38bdf8' },
    { label: 'Light Replaced', value: lightReplacedCount, color: '#f59e0b' },
    { label: 'Device Replaced', value: deviceReplacedCount, color: '#10b981' },
  ];

  const columns = [
    {
      key: 'changed_at',
      label: 'Changed At (IST)',
      render: r => new Date(r.changed_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      exportValue: r => new Date(r.changed_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    { key: 'device_uid', label: 'Device UID', render: r => <strong>{r.device_uid}</strong> },
    { key: 'device_name', label: 'Device Name' },
    {
      key: 'change_type',
      label: 'Change Type',
      render: r => <span className="badge badge-info">{CHANGE_TYPE_LABELS[r.change_type] || r.change_type}</span>,
      exportValue: r => CHANGE_TYPE_LABELS[r.change_type] || r.change_type,
    },
    { key: 'problem', label: 'Problem', render: r => <strong style={{ color: '#ef4444' }}>{r.problem}</strong> },
    { key: 'old_details', label: 'Old Details', dim: true },
    { key: 'new_details', label: 'New Details', dim: true },
    { key: 'remarks', label: 'Remarks' },
    { key: 'changed_by_name', label: 'Changed By', dim: true },
  ];

  return (
    <ReportPageLayout
      title="Device & Light Change Report"
      subtitle="Audit trail of replaced lights, swapped controllers/devices, reported problems, and technician remarks"
      icon={RefreshCw}
      csvFilename="device_light_change_report"
      filterSummary={`Date: ${fromDate} to ${toDate}${deviceId ? ` | Device ID: ${deviceId}` : ''}${changeType ? ` | Type: ${CHANGE_TYPE_LABELS[changeType] || changeType}` : ''}${search ? ` | Search: ${search}` : ''}`}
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
          <div style={{ minWidth: 200 }}>
            <label className="form-label">Device</label>
            <select className="form-select" value={deviceId} onChange={e => setDeviceId(e.target.value)}>
              <option value="">All Devices</option>
              {devices.map(d => <option key={d.id} value={d.id}>{d.uid} - {d.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 170 }}>
            <label className="form-label">Change Type</label>
            <select className="form-select" value={changeType} onChange={e => setChangeType(e.target.value)}>
              <option value="">All Types</option>
              {Object.entries(CHANGE_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
          </div>
          <div style={{ minWidth: 190 }}>
            <label className="form-label">Search Problem / Remarks</label>
            <input type="text" className="form-input" placeholder="Search problem or remarks..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadReport} disabled={loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}

