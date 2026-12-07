import { useState, useEffect, useCallback } from 'react';
import { Clock } from 'lucide-react';
import { getCities, getZones, getWards, getStreets } from '../../api/organization.api.js';
import { getDevices } from '../../api/device.api.js';
import { getLightOnOffReport } from '../../api/report.api.js';
import ReportPageLayout from '../../components/reports/ReportPageLayout.jsx';

function formatHours(hrs) {
  const n = Number(hrs || 0);
  const h = Math.floor(n);
  const m = Math.round((n - h) * 60);
  return `${n.toFixed(2)} hrs (${h}h ${String(m).padStart(2, '0')}m)`;
}

export default function LightOnOffReportPage() {
  const today = new Date().toISOString().split('T')[0];
  const last7 = new Date(Date.now() - 6 * 864e5).toISOString().split('T')[0];

  const [fromDate, setFromDate] = useState(last7);
  const [toDate, setToDate] = useState(today);
  const [cityId, setCityId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [wardId, setWardId] = useState('');
  const [streetId, setStreetId] = useState('');
  const [deviceId, setDeviceId] = useState('');

  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [streets, setStreets] = useState([]);
  const [devices, setDevices] = useState([]);

  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getLightOnOffReport({
        from: fromDate,
        to: toDate,
        city_id: cityId || undefined,
        zone_id: zoneId || undefined,
        ward_id: wardId || undefined,
        street_id: streetId || undefined,
        device_id: deviceId || undefined,
      });
      setSummary(res.data?.summary || null);
      setRows(Array.isArray(res.data?.rows) ? res.data.rows : []);
    } catch {
      setSummary(null);
      setRows([]);
    }
    setLoading(false);
  }, [fromDate, toDate, cityId, zoneId, wardId, streetId, deviceId]);

  useEffect(() => {
    Promise.all([
      getCities().then((r) => setCities(r.data || [])).catch(() => {}),
      getZones().then((r) => setZones(r.data || [])).catch(() => {}),
      getWards().then((r) => setWards(r.data || [])).catch(() => {}),
      getStreets().then((r) => setStreets(r.data || [])).catch(() => {}),
      getDevices({ limit: 500 }).then((r) => setDevices(r.data?.data || [])).catch(() => {}),
    ]);
    loadReport();
  }, []);

  const filteredZones = cityId ? zones.filter((z) => String(z.city_id) === String(cityId)) : zones;
  const filteredWards = zoneId ? wards.filter((w) => String(w.zone_id) === String(zoneId)) : wards;
  const filteredStreets = wardId ? streets.filter((s) => String(s.ward_id) === String(wardId)) : streets;

  const summaryCards = [
    { label: 'Total Days', value: summary?.totalDays ?? rows.length, color: '#38bdf8' },
    { label: 'Total Devices', value: summary?.totalDevices ?? 0, color: '#6366f1' },
    { label: 'Total Light ON Time', value: `${summary?.totalOnHours ?? 0} hrs`, color: '#10b981' },
    { label: 'Total Light OFF Time', value: `${summary?.totalOffHours ?? 0} hrs`, color: '#f59e0b' },
    { label: 'Total Energy (kWh)', value: `${summary?.totalKwh ?? 0} kWh`, color: '#a855f7' },
  ];

  const columns = [
    {
      key: 'date',
      label: 'Date',
      render: (r) => <strong>{r.date}</strong>,
      exportValue: (r) => r.date,
    },
    { key: 'totalDevices', label: 'Total Devices' },
    { key: 'reportingDevices', label: 'Reporting Devices' },
    {
      key: 'totalOnHours',
      label: 'Total Light ON Time',
      render: (r) => <strong style={{ color: '#10b981' }}>{formatHours(r.totalOnHours)}</strong>,
      exportValue: (r) => r.totalOnHours,
    },
    {
      key: 'totalOffHours',
      label: 'Total Light OFF Time',
      render: (r) => <strong style={{ color: '#f59e0b' }}>{formatHours(r.totalOffHours)}</strong>,
      exportValue: (r) => r.totalOffHours,
    },
    {
      key: 'avgOnHours',
      label: 'Avg ON / Device (hrs)',
      render: (r) => `${Number(r.avgOnHours || 0).toFixed(2)} hrs`,
      exportValue: (r) => r.avgOnHours,
    },
    {
      key: 'avgOffHours',
      label: 'Avg OFF / Device (hrs)',
      render: (r) => `${Number(r.avgOffHours || 0).toFixed(2)} hrs`,
      exportValue: (r) => r.avgOffHours,
    },
    {
      key: 'totalKwh',
      label: 'Energy (kWh)',
      render: (r) => `${Number(r.totalKwh || 0).toFixed(2)} kWh`,
      exportValue: (r) => r.totalKwh,
    },
  ];

  return (
    <ReportPageLayout
      title="Total Device Light ON & OFF Time Report"
      subtitle="Daily aggregated device Light ON and Light OFF duration (one row per date) from selected date range"
      icon={Clock}
      csvFilename={`device_light_on_off_${fromDate}_to_${toDate}`}
      filterSummary={`Date: ${fromDate} to ${toDate}${cityId ? ` | City ID: ${cityId}` : ''}${zoneId ? ` | Zone ID: ${zoneId}` : ''}${wardId ? ` | Ward ID: ${wardId}` : ''}${streetId ? ` | Street ID: ${streetId}` : ''}${deviceId ? ` | Device ID: ${deviceId}` : ''}`}
      summaryCards={summaryCards}
      columns={columns}
      rows={rows}
      loading={loading}
      onGenerate={loadReport}
      emptyMessage="No data for selected date range"
      filters={
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 145 }}>
            <label className="form-label">From Date</label>
            <input
              type="date"
              className="form-input"
              value={fromDate}
              max={toDate || today}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div style={{ minWidth: 145 }}>
            <label className="form-label">To Date</label>
            <input
              type="date"
              className="form-input"
              value={toDate}
              min={fromDate}
              max={today}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <div style={{ minWidth: 140, flex: '1 1 140px' }}>
            <label className="form-label">City</label>
            <select
              className="form-select"
              value={cityId}
              onChange={(e) => { setCityId(e.target.value); setZoneId(''); setWardId(''); setStreetId(''); }}
            >
              <option value="">All Cities</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 140, flex: '1 1 140px' }}>
            <label className="form-label">Zone</label>
            <select
              className="form-select"
              value={zoneId}
              onChange={(e) => { setZoneId(e.target.value); setWardId(''); setStreetId(''); }}
            >
              <option value="">All Zones</option>
              {filteredZones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 140, flex: '1 1 140px' }}>
            <label className="form-label">Ward</label>
            <select
              className="form-select"
              value={wardId}
              onChange={(e) => { setWardId(e.target.value); setStreetId(''); }}
            >
              <option value="">All Wards</option>
              {filteredWards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 140, flex: '1 1 140px' }}>
            <label className="form-label">Street</label>
            <select
              className="form-select"
              value={streetId}
              onChange={(e) => setStreetId(e.target.value)}
            >
              <option value="">All Streets</option>
              {filteredStreets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 180, flex: '1 1 180px' }}>
            <label className="form-label">Device</label>
            <select
              className="form-select"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
            >
              <option value="">All Devices</option>
              {devices.map((d) => <option key={d.id} value={d.id}>{d.uid} - {d.name}</option>)}
            </select>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={loadReport}
            disabled={loading}
            style={{ height: 36 }}
          >
            {loading ? 'Loading…' : 'Get Data'}
          </button>
        </div>
      }
    />
  );
}

