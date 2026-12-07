import { useState, useEffect, useMemo, useCallback } from 'react';
import { Clock, Sun, AlertTriangle, RefreshCw, Download, Printer, FileText, RotateCcw } from 'lucide-react';
import { getDeviceWiseEnergy } from '../../api/energy.api.js';
import { getCities, getZones, getWards, getStreets } from '../../api/organization.api.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import { exportReportCSV, printOrExportPDFReport } from '../../utils/reportExport.js';

export default function RunningHours() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Hierarchy options
  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [streets, setStreets] = useState([]);

  // Filters
  const [cityId, setCityId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [wardId, setWardId] = useState('');
  const [streetId, setStreetId] = useState('');
  const [connFilter, setConnFilter] = useState('');
  const [lightFilter, setLightFilter] = useState('');
  const [healthFilter, setHealthFilter] = useState('');
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDeviceWiseEnergy({
        limit: 500,
        city_id: cityId || undefined,
        zone_id: zoneId || undefined,
        ward_id: wardId || undefined,
        street_id: streetId || undefined,
      });
      setDevices(res.data?.data || []);
    } catch {
      setDevices([]);
    }
    setLoading(false);
  }, [cityId, zoneId, wardId, streetId]);

  useEffect(() => {
    Promise.all([getCities(), getZones(), getWards(), getStreets()])
      .then(([c, z, w, s]) => {
        setCities(c.data || []);
        setZones(z.data || []);
        setWards(w.data || []);
        setStreets(s.data || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredZones = useMemo(
    () => (cityId ? zones.filter(z => String(z.city_id) === String(cityId)) : zones),
    [zones, cityId]
  );
  const filteredWards = useMemo(
    () => (zoneId ? wards.filter(w => String(w.zone_id) === String(zoneId)) : wards),
    [wards, zoneId]
  );
  const filteredStreets = useMemo(
    () => (wardId ? streets.filter(s => String(s.ward_id) === String(wardId)) : streets),
    [streets, wardId]
  );

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return devices.filter(d => {
      if (connFilter && d.connectivity_status !== connFilter) return false;
      if (lightFilter && d.light_status !== lightFilter) return false;
      const hrs = parseFloat(d.run_hours || 0);
      if (healthFilter === 'abnormal' && hrs <= 15) return false;
      if (healthFilter === 'normal' && hrs > 15) return false;
      if (q) {
        const hay = `${d.uid || ''} ${d.name || ''} ${d.city || ''} ${d.zone || ''} ${d.ward || ''} ${d.street || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [devices, connFilter, lightFilter, healthFilter, search]);

  const resetFilters = () => {
    setCityId('');
    setZoneId('');
    setWardId('');
    setStreetId('');
    setConnFilter('');
    setLightFilter('');
    setHealthFilter('');
    setSearch('');
  };

  const totalRunHours = filteredDevices.reduce((sum, d) => sum + parseFloat(d.run_hours || 0), 0);
  const avgRunHours = filteredDevices.length > 0 ? (totalRunHours / filteredDevices.length).toFixed(1) : '0.0';
  const abnormalBurners = filteredDevices.filter(d => parseFloat(d.run_hours || 0) > 15);

  const maxLife = 50000;
  const exportColumns = [
    { key: 'uid', label: 'UID' },
    { key: 'name', label: 'Device Name' },
    { key: 'city', label: 'City' },
    { key: 'zone', label: 'Zone' },
    { key: 'ward', label: 'Ward' },
    { key: 'street', label: 'Street' },
    { key: 'connectivity_status', label: 'Status' },
    { key: 'light_status', label: 'Light', exportValue: d => (d.light_status || 'off').toUpperCase() },
    { key: 'run_hours', label: 'Burn Hours', exportValue: d => `${parseFloat(d.run_hours || 0).toFixed(1)} hrs` },
    { key: 'remaining', label: 'Remaining Life (%)', exportValue: d => `${Math.max(0, ((maxLife - parseFloat(d.run_hours || 0)) / maxLife) * 100).toFixed(1)}%` },
    { key: 'health', label: 'Burn Health', exportValue: d => (parseFloat(d.run_hours || 0) > 15 ? 'Abnormal (>15h)' : 'Good') },
  ];

  const filterSummary = [
    cityId && `City ID: ${cityId}`,
    zoneId && `Zone ID: ${zoneId}`,
    wardId && `Ward ID: ${wardId}`,
    streetId && `Street ID: ${streetId}`,
    connFilter && `Connectivity: ${connFilter}`,
    lightFilter && `Light: ${lightFilter.toUpperCase()}`,
    healthFilter && `Burn Health: ${healthFilter}`,
    search && `Search: ${search}`,
  ].filter(Boolean).join(' | ') || 'All Fixtures';

  const summaryCards = [
    { label: 'Fixtures', value: filteredDevices.length },
    { label: 'Total Burn Hours', value: `${totalRunHours.toFixed(0)} hrs` },
    { label: 'Average Burn Hours', value: `${avgRunHours} hrs` },
    { label: 'Abnormal Burners', value: abnormalBurners.length },
  ];

  const handleExportCSV = () => {
    exportReportCSV({
      filename: 'running_hours_analytics',
      headers: exportColumns.map(c => c.label),
      rows: filteredDevices.map(d => exportColumns.map(c => (c.exportValue ? c.exportValue(d) : (d[c.key] ?? '')))),
    });
  };

  const handleExportPDF = () => {
    printOrExportPDFReport({
      title: 'Running Hours & Lamp Burn Analytics',
      subtitle: 'Expected vs actual running hours per street fixture',
      filterSummary,
      summaryCards,
      columns: exportColumns,
      rows: filteredDevices,
      mode: 'pdf',
    });
  };

  const handlePrint = () => {
    printOrExportPDFReport({
      title: 'Running Hours & Lamp Burn Analytics',
      subtitle: 'Expected vs actual running hours per street fixture',
      filterSummary,
      summaryCards,
      columns: exportColumns,
      rows: filteredDevices,
      mode: 'print',
    });
  };

  return (
    <div>
      <div className="page-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title">Running Hours &amp; Lamp Burn Analytics</h1>
          <p className="page-subtitle">
            Expected vs actual running hours per street fixture · Daylight burning detection
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={fetchData} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'spin' : ''} /> Refresh
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleExportPDF} disabled={filteredDevices.length === 0}>
            <FileText size={13} /> Export PDF
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handlePrint} disabled={filteredDevices.length === 0}>
            <Printer size={13} /> Print
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleExportCSV} disabled={filteredDevices.length === 0}>
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* All-Type Filter Bar */}
      <div className="card" style={{ padding: '14px 16px', marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, alignItems: 'end' }}>
          <div>
            <label className="form-label">City</label>
            <select className="form-select" value={cityId} onChange={e => { setCityId(e.target.value); setZoneId(''); setWardId(''); setStreetId(''); }}>
              <option value="">All Cities</option>
              {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Zone</label>
            <select className="form-select" value={zoneId} onChange={e => { setZoneId(e.target.value); setWardId(''); setStreetId(''); }}>
              <option value="">All Zones</option>
              {filteredZones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Ward</label>
            <select className="form-select" value={wardId} onChange={e => { setWardId(e.target.value); setStreetId(''); }}>
              <option value="">All Wards</option>
              {filteredWards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Street</label>
            <select className="form-select" value={streetId} onChange={e => setStreetId(e.target.value)}>
              <option value="">All Streets</option>
              {filteredStreets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Connectivity</label>
            <select className="form-select" value={connFilter} onChange={e => setConnFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
            </select>
          </div>
          <div>
            <label className="form-label">Light Status</label>
            <select className="form-select" value={lightFilter} onChange={e => setLightFilter(e.target.value)}>
              <option value="">All Lights</option>
              <option value="on">Light ON</option>
              <option value="off">Light OFF</option>
            </select>
          </div>
          <div>
            <label className="form-label">Burn Health</label>
            <select className="form-select" value={healthFilter} onChange={e => setHealthFilter(e.target.value)}>
              <option value="">All Health</option>
              <option value="normal">Good (&le; 15 hrs)</option>
              <option value="abnormal">Abnormal (&gt; 15 hrs)</option>
            </select>
          </div>
          <div>
            <label className="form-label">Search UID / Name</label>
            <input type="text" className="form-input" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters} style={{ width: '100%', justifyContent: 'center' }}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-card-icon" style={{ background: 'rgba(79,142,247,0.15)', color: '#4f8ef7' }}>
            <Clock size={18} />
          </div>
          <div className="kpi-card-value">{totalRunHours.toFixed(0)} <span style={{ fontSize: 14 }}>hrs</span></div>
          <div className="kpi-card-label">Total Cumulative Burn Hours</div>
          <div className="kpi-card-sub">Across {filteredDevices.length} matching fixtures</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-icon" style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}>
            <Sun size={18} />
          </div>
          <div className="kpi-card-value">{avgRunHours} <span style={{ fontSize: 14 }}>hrs</span></div>
          <div className="kpi-card-label">Average Burn Hours</div>
          <div className="kpi-card-sub">Normal: 10.5 - 12.0 hours / night</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-icon" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>
            <AlertTriangle size={18} />
          </div>
          <div className="kpi-card-value" style={{ color: abnormalBurners.length > 0 ? '#ef4444' : '#22c55e' }}>
            {abnormalBurners.length}
          </div>
          <div className="kpi-card-label">Abnormal / Daylight Burners</div>
          <div className="kpi-card-sub">Fixtures running &gt; 15 hours</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Fixture Running Hours Details ({filteredDevices.length})</div>
            <div className="card-subtitle">Burn hours tracking and expected lifespan evaluation</div>
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>UID</th>
                <th>Device Name</th>
                <th>Zone / Ward</th>
                <th>Status</th>
                <th>Light</th>
                <th>Total Burn Hours</th>
                <th>Expected Lifetime</th>
                <th>Remaining Life</th>
                <th>Health</th>
              </tr>
            </thead>
            <tbody>
              {filteredDevices.map(d => {
                const hrs = parseFloat(d.run_hours || 0);
                const remaining = Math.max(0, maxLife - hrs);
                const percentLeft = ((remaining / maxLife) * 100).toFixed(1);
                const isAbnormal = hrs > 15;

                return (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 700, color: 'var(--brand)' }}>{d.uid}</td>
                    <td>{d.name}</td>
                    <td>{d.zone} &rsaquo; {d.ward}</td>
                    <td><StatusBadge value={d.connectivity_status} type="connectivity" /></td>
                    <td><StatusBadge value={d.light_status} type="light" /></td>
                    <td style={{ fontWeight: 600 }}>{hrs.toFixed(1)} hrs</td>
                    <td className="dim">50,000 hrs</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden', minWidth: 60 }}>
                          <div style={{ width: `${percentLeft}%`, height: '100%', background: '#22c55e' }} />
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 600 }}>{percentLeft}%</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${isAbnormal ? 'badge-fault' : 'badge-online'}`}>
                        {isAbnormal ? 'Abnormal' : 'Good'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filteredDevices.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No fixtures match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
