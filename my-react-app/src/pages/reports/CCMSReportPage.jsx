import { useState, useEffect, useCallback } from 'react';
import { Network } from 'lucide-react';
import { getWards } from '../../api/organization.api.js';
import { getCCMSList, getCCMSTelemetry } from '../../api/ccms.api.js';
import { getCCMSReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

export default function CCMSReportPage() {
  const today = new Date().toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [ccmsId, setCcmsId] = useState('');
  const [wardId, setWardId] = useState('');
  const [status, setStatus] = useState('');
  const [ccmsOptions, setCcmsOptions] = useState([]);
  const [wards, setWards] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      if (ccmsId) {
        const res = await getCCMSTelemetry(ccmsId, {
          from: `${fromDate}T00:00:00+05:30`,
          to: `${toDate}T23:59:59+05:30`,
          limit: 500,
        });
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setRows(list);
      } else {
        const res = await getCCMSReport({
          from: fromDate,
          to: toDate,
          ward_id: wardId || undefined,
          connectivity_status: status || undefined,
        });
        setRows(Array.isArray(res.data) ? res.data : []);
      }
    } catch {
      setRows([]);
    }
    setLoading(false);
  }, [ccmsId, fromDate, toDate, wardId, status]);

  useEffect(() => {
    getWards().then(r => setWards(r.data || [])).catch(() => {});
    getCCMSList().then(r => {
      const list = r.data?.data || r.data || [];
      setCcmsOptions(Array.isArray(list) ? list : []);
    }).catch(() => {});
    loadReport();
  }, []);

  const isDetailMode = Boolean(ccmsId);
  const selectedCcms = ccmsOptions.find(c => String(c.id) === String(ccmsId));

  const summaryCards = isDetailMode
    ? [
        { label: 'Telemetry Records', value: rows.length, color: '#38bdf8' },
        {
          label: 'Latest Load',
          value: `${Number(rows[0]?.active_power_kw || 0).toFixed(2)} kW`,
          color: '#f97316',
        },
        {
          label: 'Latest Energy',
          value: `${Number(rows[0]?.energy_kwh || 0).toFixed(2)} kWh`,
          color: '#10b981',
        },
        {
          label: 'Latest Burn Hours',
          value: `${Number(rows[0]?.run_hours || 0).toFixed(1)} h`,
          color: '#a855f7',
        },
      ]
    : [
        { label: 'Total CCMS', value: rows.length, color: '#38bdf8' },
        { label: 'Online CCMS', value: rows.filter(r => r.connectivity_status === 'online').length, color: '#22c55e' },
        { label: 'Period Energy', value: `${rows.reduce((s, r) => s + Number(r.period_kwh || 0), 0).toFixed(2)} kWh`, color: '#10b981' },
        { label: 'Active Load', value: `${rows.reduce((s, r) => s + Number(r.active_power_kw || 0), 0).toFixed(2)} kW`, color: '#f97316' },
      ];

  const summaryColumns = [
    { key: 'uid', label: 'CCMS UID', render: r => <strong>{r.uid}</strong> },
    { key: 'name', label: 'Name' },
    { key: 'city', label: 'City', dim: true },
    { key: 'zone', label: 'Zone', dim: true },
    { key: 'ward', label: 'Ward', dim: true },
    {
      key: 'connectivity_status',
      label: 'Status',
      render: r => <span className={`badge badge-${r.connectivity_status === 'online' ? 'online' : 'offline'}`}>{r.connectivity_status}</span>,
    },
    { key: 'device_count', label: 'ILMs' },
    { key: 'voltage_avg_ln', label: 'Avg V (L-N)', render: r => `${Number(r.voltage_avg_ln || 0).toFixed(1)} V`, exportValue: r => Number(r.voltage_avg_ln || 0).toFixed(1) },
    { key: 'current_avg', label: 'Avg I (A)', render: r => `${Number(r.current_avg || 0).toFixed(2)} A`, exportValue: r => Number(r.current_avg || 0).toFixed(2) },
    { key: 'active_power_kw', label: 'Load (kW)', render: r => `${Number(r.active_power_kw || 0).toFixed(2)} kW`, exportValue: r => Number(r.active_power_kw || 0).toFixed(2) },
    { key: 'period_kwh', label: 'Period kWh', render: r => <strong style={{ color: '#38bdf8' }}>{Number(r.period_kwh || 0).toFixed(2)}</strong>, exportValue: r => Number(r.period_kwh || 0).toFixed(2) },
    { key: 'total_kwh', label: 'Total kWh', render: r => Number(r.total_kwh || 0).toFixed(2), exportValue: r => Number(r.total_kwh || 0).toFixed(2) },
    { key: 'burn_hours', label: 'Burn Hours', render: r => `${Number(r.burn_hours || 0).toFixed(1)} h`, exportValue: r => Number(r.burn_hours || 0).toFixed(1) },
  ];

  const detailColumns = [
    {
      key: 'timestamp',
      label: 'Timestamp (IST)',
      render: r => new Date(r.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      exportValue: r => new Date(r.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    { key: 'voltage_r', label: 'VR (V)', render: r => Number(r.voltage_r || 0).toFixed(1), exportValue: r => Number(r.voltage_r || 0).toFixed(1) },
    { key: 'voltage_y', label: 'VY (V)', render: r => Number(r.voltage_y || 0).toFixed(1), exportValue: r => Number(r.voltage_y || 0).toFixed(1) },
    { key: 'voltage_b', label: 'VB (V)', render: r => Number(r.voltage_b || 0).toFixed(1), exportValue: r => Number(r.voltage_b || 0).toFixed(1) },
    { key: 'current_r', label: 'IR (A)', render: r => Number(r.current_r || 0).toFixed(2), exportValue: r => Number(r.current_r || 0).toFixed(2) },
    { key: 'current_y', label: 'IY (A)', render: r => Number(r.current_y || 0).toFixed(2), exportValue: r => Number(r.current_y || 0).toFixed(2) },
    { key: 'current_b', label: 'IB (A)', render: r => Number(r.current_b || 0).toFixed(2), exportValue: r => Number(r.current_b || 0).toFixed(2) },
    { key: 'active_power_kw', label: 'Total kW', render: r => <strong style={{ color: '#f97316' }}>{Number(r.active_power_kw || 0).toFixed(2)}</strong>, exportValue: r => Number(r.active_power_kw || 0).toFixed(2) },
    { key: 'power_factor', label: 'PF', render: r => Number(r.power_factor || 0).toFixed(2), exportValue: r => Number(r.power_factor || 0).toFixed(2) },
    { key: 'frequency_hz', label: 'Freq (Hz)', render: r => Number(r.frequency_hz || 0).toFixed(1), exportValue: r => Number(r.frequency_hz || 0).toFixed(1) },
    { key: 'energy_kwh', label: 'Total kWh', render: r => <strong style={{ color: '#10b981' }}>{Number(r.energy_kwh || 0).toFixed(2)}</strong>, exportValue: r => Number(r.energy_kwh || 0).toFixed(2) },
    { key: 'run_hours', label: 'Burn Hrs', render: r => `${Number(r.run_hours || 0).toFixed(1)} h`, exportValue: r => Number(r.run_hours || 0).toFixed(1) },
    {
      key: 'do0',
      label: 'Light Status',
      render: r => {
        const isOn = String(r.do0 || '').toUpperCase() === 'ON' || r.do0 === '1';
        return <span className={`badge badge-${isOn ? 'on' : 'off'}`}>{isOn ? 'ON' : 'OFF'}</span>;
      },
      exportValue: r => (String(r.do0 || '').toUpperCase() === 'ON' || r.do0 === '1' ? 'ON' : 'OFF'),
    },
  ];

  return (
    <ReportPageLayout
      title={isDetailMode ? `CCMS 3-Phase Report: ${selectedCcms?.uid || ''}` : 'CCMS Feeder Panel Report'}
      subtitle="3-Phase CCMS meter readings, load, burn hours, and period kWh consumption"
      icon={Network}
      csvFilename={isDetailMode ? `ccms_${selectedCcms?.uid || ccmsId}_report` : 'ccms_summary_report'}
      filterSummary={`Date: ${fromDate} to ${toDate}${selectedCcms ? ` | CCMS: ${selectedCcms.uid}` : ' | All CCMS'}${wardId ? ` | Ward ID: ${wardId}` : ''}${status ? ` | Status: ${status}` : ''}`}
      summaryCards={summaryCards}
      columns={isDetailMode ? detailColumns : summaryColumns}
      rows={rows}
      loading={loading}
      onGenerate={loadReport}
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 200 }}>
            <label className="form-label">CCMS Station</label>
            <select className="form-select" value={ccmsId} onChange={e => setCcmsId(e.target.value)}>
              <option value="">All CCMS (Summary)</option>
              {ccmsOptions.map(c => <option key={c.id} value={c.id}>{c.uid} - {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">From Date</label>
            <input type="date" className="form-input" value={fromDate} max={toDate || today} onChange={e => setFromDate(e.target.value)} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" className="form-input" value={toDate} min={fromDate} max={today} onChange={e => setToDate(e.target.value)} />
          </div>
          {!isDetailMode && (
            <>
              <div style={{ minWidth: 160 }}>
                <label className="form-label">Ward</label>
                <select className="form-select" value={wardId} onChange={e => setWardId(e.target.value)}>
                  <option value="">All Wards</option>
                  {wards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div style={{ minWidth: 140 }}>
                <label className="form-label">Status</label>
                <select className="form-select" value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="">All Status</option>
                  <option value="online">Online</option>
                  <option value="offline">Offline</option>
                </select>
              </div>
            </>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={loadReport} disabled={loading}>
            Generate
          </button>
        </div>
      }
    />
  );
}
