import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Cpu, Zap, PowerOff, Wifi, WifiOff, AlertTriangle,
  Wrench, Battery, Clock, RefreshCw, Server, Activity, Gauge,
  FolderKanban, ArrowRight, CheckCircle2, Globe, Building2, MapPin, Route, Layers,
  ChevronDown, ChevronRight, Search, ExternalLink, History, Download, Printer, FileText,
} from 'lucide-react';
import { getProjectDashboard, getCityDashboard, getZoneDashboard, getWardDashboard, getStreetDashboard, getHierarchyHistory } from '../../api/organization.api.js';
import { exportReportCSV, printOrExportPDFReport } from '../../utils/reportExport.js';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';

function timeAgo(date) {
  if (!date) return 'Never';
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
}

export default function ProjectDashboard({ mode = 'project' }) {
  const isCity = mode === 'city';
  const isZone = mode === 'zone';
  const isWard = mode === 'ward';
  const isStreet = mode === 'street';
  const backPath = isStreet ? '/org/streets' : isWard ? '/org/wards' : isZone ? '/org/zones' : isCity ? '/org/cities' : '/org/projects';
  const backLabel = isStreet ? 'Streets' : isWard ? 'Wards' : isZone ? 'Zones' : isCity ? 'Cities' : 'Projects';
  const entityLabel = isStreet ? 'Street' : isWard ? 'Ward' : isZone ? 'Zone' : isCity ? 'City' : 'Project';
  const { id } = useParams();
  const navigate = useNavigate();

  const todayStr = new Date().toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [datePreset, setDatePreset] = useState('today');
  const [activeTab, setActiveTab] = useState('overview');
  const [faultStatusFilter, setFaultStatusFilter] = useState('all');
  const [treeExpanded, setTreeExpanded] = useState({});
  const [treeSelection, setTreeSelection] = useState({ zoneId: null, wardId: null, streetId: null, ccmsId: null, phase: null, deviceId: null });
  const [hierSearch, setHierSearch] = useState('');
  const [hierStatusFilter, setHierStatusFilter] = useState('all');

  // History Tab State (CCMS + Device last 200 / From-To)
  const [historySubTab, setHistorySubTab] = useState('ccms'); // 'ccms' | 'device'
  const [histFrom, setHistFrom] = useState('');
  const [histTo, setHistTo] = useState('');
  const [histLoading, setHistLoading] = useState(false);
  const [historyData, setHistoryData] = useState({ ccmsHistory: [], deviceHistory: [] });

  const scopeType = isStreet ? 'streets' : isWard ? 'wards' : isZone ? 'zones' : isCity ? 'cities' : 'projects';

  const fetchHistory = useCallback(async (f = histFrom, t = histTo) => {
    setHistLoading(true);
    try {
      const params = { limit: 200 };
      if (f) params.from = f;
      if (t) params.to = t;
      const res = await getHierarchyHistory(scopeType, id, params);
      setHistoryData({
        ccmsHistory: res.data?.ccmsHistory || [],
        deviceHistory: res.data?.deviceHistory || [],
      });
    } catch {
      setHistoryData({ ccmsHistory: [], deviceHistory: [] });
    }
    setHistLoading(false);
  }, [scopeType, id, histFrom, histTo]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory(histFrom, histTo);
    }
  }, [activeTab]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchDashboard = useCallback(async (from = fromDate, to = toDate) => {
    setFetching(true);
    try {
      const fetcher = isStreet ? getStreetDashboard : isWard ? getWardDashboard : isZone ? getZoneDashboard : isCity ? getCityDashboard : getProjectDashboard;
      const res = await fetcher(id, { from, to });
      setData(res.data);
      setError('');
      setLastRefresh(new Date());
    } catch (err) {
      setError(err.response?.data?.error || `Failed to load ${entityLabel.toLowerCase()} dashboard`);
    } finally {
      setLoading(false);
      setFetching(false);
    }
  }, [id, isCity, isZone, isWard, isStreet, entityLabel, fromDate, toDate]);

  useEffect(() => {
    fetchDashboard(fromDate, toDate);
    const interval = setInterval(() => fetchDashboard(fromDate, toDate), 5000);
    return () => clearInterval(interval);
  }, [fetchDashboard, fromDate, toDate]);

  const applyPreset = (preset) => {
    setDatePreset(preset);
    const now = Date.now();
    const t = new Date(now).toISOString().split('T')[0];
    let f = t;
    let to = t;
    if (preset === 'yesterday') {
      const y = new Date(now - 864e5).toISOString().split('T')[0];
      f = y;
      to = y;
    } else if (preset === 'last7') {
      f = new Date(now - 7 * 864e5).toISOString().split('T')[0];
    } else if (preset === 'last30') {
      f = new Date(now - 30 * 864e5).toISOString().split('T')[0];
    }
    setFromDate(f);
    setToDate(to);
    fetchDashboard(f, to);
  };

  const project = isStreet ? data?.street : isWard ? data?.ward : isZone ? data?.zone : isCity ? data?.city : data?.project;
  const kpis = data?.kpis;
  const zones = data?.zones || [];
  const wards = data?.wards || [];
  const streets = data?.streets || [];
  const devices = data?.devices || [];
  const ccmsList = data?.ccmsList || [];
  const ccmsComparison = data?.ccmsComparison || [];
  const energySeries = data?.energySeries || [];
  const recentAlerts = data?.recentAlerts || [];
  const allFaults = data?.faults || [];

  const filteredHierarchyDevices = useMemo(() => {
    const q = hierSearch.trim().toLowerCase();
    return devices.filter((d) => {
      if (treeSelection.deviceId && String(d.id) !== String(treeSelection.deviceId)) return false;
      if (treeSelection.zoneId && String(d.zone_id) !== String(treeSelection.zoneId)) return false;
      if (treeSelection.wardId && String(d.ward_id) !== String(treeSelection.wardId)) return false;
      if (treeSelection.streetId && String(d.street_id) !== String(treeSelection.streetId)) return false;
      if (treeSelection.ccmsId && String(d.ccms_id || 'unassigned') !== String(treeSelection.ccmsId)) return false;
      if (treeSelection.phase && (d.phase || 'R') !== treeSelection.phase) return false;
      if (hierStatusFilter === 'online' && d.connectivity_status !== 'online') return false;
      if (hierStatusFilter === 'offline' && d.connectivity_status !== 'offline') return false;
      if (hierStatusFilter === 'on' && d.light_status !== 'on') return false;
      if (hierStatusFilter === 'off' && d.light_status !== 'off') return false;
      if (q) {
        const hay = `${d.uid || ''} ${d.name || ''} ${d.zone_name || ''} ${d.ward_name || ''} ${d.street_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [devices, treeSelection, hierSearch, hierStatusFilter]);

  const toggleTreeKey = (key) => {
    setTreeExpanded(prev => ({ ...prev, [key]: prev[key] === false ? true : (prev[key] === undefined ? false : !prev[key]) }));
  };
  const hierarchyTree = data?.hierarchyTree || [];
  const filteredFaults = useMemo(() => {
    if (faultStatusFilter === 'open') {
      return allFaults.filter(f => f.status !== 'resolved');
    }
    if (faultStatusFilter === 'resolved') {
      return allFaults.filter(f => f.status === 'resolved');
    }
    return allFaults;
  }, [allFaults, faultStatusFilter]);
  const energySummary = data?.energySummary || {};

  const totalDevices = kpis?.totalDevices || 0;
  const online = kpis?.online || 0;
  const warning = kpis?.warning || 0;
  const offline = kpis?.offline || 0;
  const lightsOn = kpis?.lightsOn || 0;
  const activeFaults = kpis?.activeFaults || 0;
  const connectedDevices = online + warning;
  const availabilityPct = totalDevices > 0 ? ((connectedDevices / totalDevices) * 100).toFixed(1) : '0.0';
  const isTodayOnly = fromDate === todayStr && toDate === todayStr;

  const healthData = useMemo(() => {
    const d = [];
    if (online > 0) d.push({ name: 'Online', value: online, fill: '#22c55e' });
    if (offline > 0) d.push({ name: 'Offline', value: offline, fill: '#ef4444' });
    if (activeFaults > 0) d.push({ name: 'Faults', value: activeFaults, fill: '#f97316' });
    if (d.length === 0) d.push({ name: 'No Devices', value: 1, fill: 'var(--border)' });
    return d;
  }, [online, offline, activeFaults]);

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" /> Loading {entityLabel} Command Center...
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="card" style={{ padding: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{error || `${entityLabel} not found`}</div>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate(backPath)}>
          <ArrowLeft size={14} /> Back to {backLabel}
        </button>
      </div>
    );
  }

  const kpiCards = [
    {
      icon: Battery,
      label: isTodayOnly ? 'Today kWh (CCMS)' : 'Period CCMS kWh',
      value: Number(kpis?.ccmsKwh ?? kpis?.energyToday ?? 0).toFixed(2),
      unit: 'kWh',
      sub: `Metered across ${kpis?.totalCcms ?? ccmsList.length} CCMS`,
      iconBg: 'rgba(56, 189, 248, 0.14)',
      iconColor: '#38bdf8',
      accent: '#38bdf8',
      tag: isTodayOnly ? 'Today' : `${fromDate} → ${toDate}`,
      tagBg: 'rgba(56, 189, 248, 0.12)',
      tagColor: '#38bdf8',
    },
    {
      icon: Zap,
      label: isTodayOnly ? 'Today ILM kWh' : 'Period ILM kWh',
      value: Number(kpis?.ilmKwh || 0).toFixed(2),
      unit: 'kWh',
      sub: `Sum across ${totalDevices} ILM fixtures`,
      iconBg: 'rgba(16, 185, 129, 0.14)',
      iconColor: '#10b981',
      accent: '#10b981',
      tag: 'Under ILM',
      tagBg: 'rgba(16, 185, 129, 0.12)',
      tagColor: '#10b981',
    },
    {
      icon: Gauge,
      label: 'Active Load',
      value: Number(energySummary?.currentActiveDemandKw || 0).toFixed(2),
      unit: 'kW',
      sub: `Peak in range: ${Number(energySummary?.peakDemandKw || 0).toFixed(2)} kW`,
      iconBg: 'rgba(249, 115, 22, 0.12)',
      iconColor: '#f97316',
      accent: '#f97316',
      tag: 'Live',
      tagBg: 'rgba(249, 115, 22, 0.1)',
      tagColor: '#f97316',
    },
    {
      icon: Server,
      label: 'CCMS Stations',
      value: (kpis?.totalCcms ?? ccmsList.length).toLocaleString(),
      unit: '',
      sub: `${kpis?.onlineCcms ?? ccmsList.filter((c) => c.connectivity_status === 'online').length} online`,
      iconBg: 'rgba(99, 102, 241, 0.12)',
      iconColor: '#6366f1',
      accent: '#6366f1',
      tag: 'Panels',
      tagBg: 'rgba(99, 102, 241, 0.1)',
      tagColor: '#6366f1',
    },
    {
      icon: Cpu,
      label: 'Total ILM Devices',
      value: totalDevices.toLocaleString(),
      unit: '',
      sub: `${totalDevices} registered luminaires`,
      iconBg: 'rgba(79, 142, 247, 0.12)',
      iconColor: '#4f8ef7',
      accent: '#4f8ef7',
      tag: 'Fleet',
      tagBg: 'rgba(79, 142, 247, 0.1)',
      tagColor: '#4f8ef7',
    },
    {
      icon: Zap,
      label: 'Lights ON',
      value: lightsOn.toLocaleString(),
      unit: '',
      sub: `${totalDevices > 0 ? ((lightsOn / totalDevices) * 100).toFixed(0) : 0}% of fleet burning`,
      iconBg: 'rgba(245, 158, 11, 0.12)',
      iconColor: '#f59e0b',
      accent: '#f59e0b',
      tag: lightsOn > 0 ? 'Active' : 'Standby',
      tagBg: lightsOn > 0 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(148, 163, 184, 0.1)',
      tagColor: lightsOn > 0 ? '#f59e0b' : 'var(--text-muted)',
    },
    {
      icon: PowerOff,
      label: 'Lights OFF',
      value: (kpis?.lightsOff ?? (totalDevices - lightsOn)).toLocaleString(),
      unit: '',
      sub: 'Inactive luminaires',
      iconBg: 'rgba(148, 163, 184, 0.12)',
      iconColor: '#94a3b8',
      accent: '#64748b',
      tag: 'Off',
      tagBg: 'rgba(148, 163, 184, 0.1)',
      tagColor: '#94a3b8',
    },
    {
      icon: Wifi,
      label: 'Online',
      value: online.toLocaleString(),
      unit: '',
      sub: 'Connected to gateway',
      iconBg: 'rgba(34, 197, 94, 0.12)',
      iconColor: '#22c55e',
      accent: '#22c55e',
      tag: online > 0 ? 'Healthy' : 'Zero',
      tagBg: online > 0 ? 'rgba(34, 197, 94, 0.12)' : 'rgba(148, 163, 184, 0.1)',
      tagColor: online > 0 ? '#22c55e' : 'var(--text-muted)',
    },
    {
      icon: WifiOff,
      label: 'Offline',
      value: offline.toLocaleString(),
      unit: '',
      sub: offline > 0 ? 'Requires attention' : 'All devices linked',
      iconBg: offline > 0 ? 'rgba(239, 68, 68, 0.12)' : 'rgba(148, 163, 184, 0.12)',
      iconColor: offline > 0 ? '#ef4444' : '#64748b',
      accent: offline > 0 ? '#ef4444' : '#64748b',
      tag: offline > 0 ? 'Attention' : 'None',
      tagBg: offline > 0 ? 'rgba(239, 68, 68, 0.12)' : 'rgba(34, 197, 94, 0.1)',
      tagColor: offline > 0 ? '#ef4444' : '#22c55e',
    },
    {
      icon: AlertTriangle,
      label: 'Active Faults',
      value: activeFaults.toLocaleString(),
      unit: '',
      sub: activeFaults > 0 ? 'Unresolved alarms' : 'All systems normal',
      iconBg: activeFaults > 0 ? 'rgba(249, 115, 22, 0.12)' : 'rgba(34, 197, 94, 0.12)',
      iconColor: activeFaults > 0 ? '#f97316' : '#22c55e',
      accent: activeFaults > 0 ? '#f97316' : '#22c55e',
      tag: activeFaults > 0 ? 'Alert' : 'Good',
      tagBg: activeFaults > 0 ? 'rgba(249, 115, 22, 0.12)' : 'rgba(34, 197, 94, 0.1)',
      tagColor: activeFaults > 0 ? '#f97316' : '#22c55e',
    },
    {
      icon: Clock,
      label: 'Running Hours',
      value: Number(kpis?.runningHours || 0).toLocaleString(),
      unit: 'h',
      sub: 'Cumulative operational burn',
      iconBg: 'rgba(168, 85, 247, 0.12)',
      iconColor: '#a855f7',
      accent: '#a855f7',
      tag: 'Total',
      tagBg: 'rgba(168, 85, 247, 0.1)',
      tagColor: '#a855f7',
    },
    {
      icon: Wrench,
      label: 'Open Maintenance',
      value: (kpis?.openMaintenance ?? 0).toLocaleString(),
      unit: '',
      sub: kpis?.openMaintenance > 0 ? 'Pending service tasks' : 'All tickets resolved',
      iconBg: kpis?.openMaintenance > 0 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(34, 197, 94, 0.12)',
      iconColor: kpis?.openMaintenance > 0 ? '#f59e0b' : '#22c55e',
      accent: kpis?.openMaintenance > 0 ? '#f59e0b' : '#22c55e',
      tag: kpis?.openMaintenance > 0 ? 'Open' : 'Clear',
      tagBg: kpis?.openMaintenance > 0 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(34, 197, 94, 0.1)',
      tagColor: kpis?.openMaintenance > 0 ? '#f59e0b' : '#22c55e',
    },
    {
      icon: Activity,
      label: 'Fleet Availability',
      value: availabilityPct,
      unit: '%',
      sub: `${connectedDevices} of ${totalDevices} reachable`,
      iconBg: 'rgba(16, 185, 129, 0.12)',
      iconColor: '#10b981',
      accent: '#10b981',
      tag: 'Uptime',
      tagBg: 'rgba(16, 185, 129, 0.1)',
      tagColor: '#10b981',
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate(backPath)}>
              <ArrowLeft size={13} /> {backLabel}
            </button>
            <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
              {isStreet ? <Route size={20} color="var(--brand)" /> : isWard ? <MapPin size={20} color="var(--brand)" /> : isZone ? <Building2 size={20} color="var(--brand)" /> : isCity ? <Globe size={20} color="var(--brand)" /> : <FolderKanban size={20} color="var(--brand)" />} {project.name}
            </h1>
            {project.code && <span className="badge badge-info">{project.code}</span>}
            <span className={`badge badge-${project.status === 'active' ? 'online' : 'offline'}`}>
              {project.status}
            </span>
          </div>
          <p className="page-subtitle">
            {project.client ? `${(isCity || isZone || isWard || isStreet) ? project.client : `Client: ${project.client}`} · ` : ''}
            {!isCity && !isZone && !isWard && !isStreet && project.citiesCount != null ? `${project.citiesCount} Cities · ` : ''}
            {!isZone && !isWard && !isStreet && project.zonesCount != null ? `${project.zonesCount} Zones · ` : ''}
            {!isWard && !isStreet && project.wardsCount != null ? `${project.wardsCount} Wards · ` : ''}
            {!isStreet && project.streetsCount != null ? `${project.streetsCount} Streets · ` : ''}
            Updated {timeAgo(lastRefresh)}
          </p>
        </div>

        <button className="btn btn-secondary btn-sm" onClick={() => fetchDashboard(fromDate, toDate)}>
          <RefreshCw size={13} className={fetching ? 'spin' : ''} /> Refresh
        </button>
      </div>

      {/* Dashboard Tabs: Overview / Hierarchy / History / Faults */}
      <div className="tabs" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'hierarchy' ? 'active' : ''}`}
          onClick={() => setActiveTab('hierarchy')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Layers size={14} /> Hierarchy ({devices.length} Devices)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <History size={14} /> History
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'faults' ? 'active' : ''}`}
          onClick={() => setActiveTab('faults')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <AlertTriangle size={14} /> Faults ({allFaults.length})
          {activeFaults > 0 && (
            <span className="badge badge-fault" style={{ fontSize: 10, padding: '1px 6px' }}>
              {activeFaults} open
            </span>
          )}
        </button>
      </div>

      {activeTab === 'overview' && (
        <>

      {/* Date Range Filter Bar (From Date / To Date + Go) */}
      <div className="card" style={{ padding: '12px 16px', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['today', 'yesterday', 'last7', 'last30'].map((p) => (
              <button
                key={p}
                type="button"
                className={`btn btn-sm ${datePreset === p ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => applyPreset(p)}
              >
                {p === 'today' ? 'Today' : p === 'yesterday' ? 'Yesterday' : p === 'last7' ? 'Last 7 Days' : 'Last 30 Days'}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>From</label>
            <input
              type="date"
              className="form-input"
              value={fromDate}
              max={toDate || todayStr}
              onChange={(e) => {
                setFromDate(e.target.value);
                setDatePreset('');
              }}
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12 }}
            />
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>To</label>
            <input
              type="date"
              className="form-input"
              value={toDate}
              min={fromDate}
              max={todayStr}
              onChange={(e) => {
                setToDate(e.target.value);
                setDatePreset('');
              }}
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12 }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={fetching || !fromDate || !toDate}
              onClick={() => fetchDashboard(fromDate, toDate)}
            >
              {fetching ? 'Loading...' : 'Go'}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="kpi-grid">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <div className="kpi-card" key={k.label} style={{ '--kpi-accent': k.accent }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div className="kpi-icon" style={{ background: k.iconBg, color: k.iconColor }}>
                  <Icon size={18} />
                </div>
                <span style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: k.tagBg,
                  color: k.tagColor,
                }}>
                  {k.tag}
                </span>
              </div>
              <div className="kpi-label">{k.label}</div>
              <div className="kpi-value">
                {k.value}
                {k.unit && <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 4 }}>{k.unit}</span>}
              </div>
              <div className="kpi-sub">{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* All CCMS vs Under-ILM kWh Comparison Chart */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <div className="card-title">All CCMS vs Under-ILM kWh Comparison</div>
            <div className="card-subtitle">
              Metered CCMS kWh compared against sum of connected ILM fixture kWh ({fromDate} to {toDate})
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, fontSize: 12, fontWeight: 700 }}>
            <span style={{ color: '#38bdf8' }}>CCMS Total: {Number(kpis?.ccmsKwh || 0).toFixed(2)} kWh</span>
            <span style={{ color: '#10b981' }}>ILM Total: {Number(kpis?.ilmKwh || 0).toFixed(2)} kWh</span>
          </div>
        </div>
        {ccmsComparison.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
            No CCMS panels assigned under this project
          </div>
        ) : (
          <div style={{ height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ccmsComparison} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="uid" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} unit=" kWh" />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }}
                  formatter={(value, name) => [`${Number(value).toFixed(2)} kWh`, name]}
                />
                <Legend />
                <Bar dataKey="ccmsKwh" name="CCMS Meter (kWh)" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="ilmKwh" name="Under-ILM Total (kWh)" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Charts Row: Energy Trend + Fleet Health */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Energy Trend (CCMS vs ILM kWh)</div>
              <div className="card-subtitle">Real telemetry energy profile ({fromDate} to {toDate})</div>
            </div>
          </div>
          {energySeries.length === 0 ? (
            <div style={{ height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              No telemetry records in selected date range
            </div>
          ) : (
            <div style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={energySeries}>
                  <defs>
                    <linearGradient id="projCcmsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="projIlmGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                  <Legend />
                  <Area type="monotone" dataKey="ccmsKwh" name="CCMS kWh" stroke="#38bdf8" fill="url(#projCcmsGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="ilmKwh" name="ILM kWh" stroke="#10b981" fill="url(#projIlmGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Project Fleet Health</div>
              <div className="card-subtitle">Connectivity & fault distribution across {totalDevices} devices</div>
            </div>
          </div>
          <div style={{ height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={healthData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {healthData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Section: CCMS Stations + Zones */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">CCMS Feeder Panels ({ccmsList.length})</div>
              <div className="card-subtitle">CCMS vs Under-ILM kWh & active power</div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/ccms')}>
              All CCMS <ArrowRight size={12} />
            </button>
          </div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>CCMS</th>
                  <th>Status</th>
                  <th>CCMS kWh</th>
                  <th>ILM kWh</th>
                  <th>Variance</th>
                  <th>Load (kW)</th>
                  <th>ILMs</th>
                </tr>
              </thead>
              <tbody>
                {ccmsList.map((c) => (
                  <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/ccms/${c.id}`)}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--brand)' }}>{c.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.uid}</div>
                    </td>
                    <td>
                      <span className={`badge badge-${c.connectivity_status === 'online' ? 'online' : 'offline'}`}>
                        {c.connectivity_status}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700, color: '#38bdf8' }}>{Number(c.kwh_today || 0).toFixed(2)}</td>
                    <td style={{ fontWeight: 700, color: '#10b981' }}>{Number(c.ilm_kwh || 0).toFixed(2)}</td>
                    <td style={{ fontWeight: 600, color: Math.abs(c.variance_kwh || 0) > 0.5 ? '#f59e0b' : 'var(--text-muted)' }}>
                      {Number(c.variance_kwh || 0).toFixed(2)}
                    </td>
                    <td style={{ fontWeight: 600, color: '#f97316' }}>{Number(c.active_power_kw || 0).toFixed(2)}</td>
                    <td className="dim">{c.device_count ?? 0}</td>
                  </tr>
                ))}
                {ccmsList.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No CCMS stations in this project</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">
                {isStreet ? `Street ILM Devices (${devices.length})` : isWard ? `Street Breakdown (${streets.length})` : isZone ? `Ward Breakdown (${wards.length})` : `Zone Breakdown (${zones.length})`}
              </div>
              <div className="card-subtitle">
                Device status across {isStreet ? 'this street' : isWard ? 'ward streets' : isZone ? 'zone wards' : `${entityLabel.toLowerCase()} zones`}
              </div>
            </div>
          </div>
          <div className="data-table-wrap">
            {isStreet ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>Status</th>
                    <th>Light</th>
                    <th>kWh</th>
                    <th>Health</th>
                  </tr>
                </thead>
                <tbody>
                  {devices.map((d) => (
                    <tr key={d.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/devices/${d.id}`)}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--brand)' }}>{d.uid}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.name}</div>
                      </td>
                      <td>
                        <span className={`badge badge-${d.connectivity_status === 'online' ? 'online' : 'offline'}`}>
                          {d.connectivity_status}
                        </span>
                      </td>
                      <td style={{ color: d.light_status === 'on' ? '#f59e0b' : 'var(--text-muted)', fontWeight: 600 }}>
                        {(d.light_status || 'off').toUpperCase()}
                      </td>
                      <td style={{ color: '#10b981', fontWeight: 700 }}>{Number(d.kwh || 0).toFixed(2)}</td>
                      <td style={{ color: d.health_status === 'fault' ? '#ef4444' : '#22c55e', fontWeight: 600 }}>
                        {(d.health_status || 'ok').toUpperCase()}
                      </td>
                    </tr>
                  ))}
                  {devices.length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No devices on this street</td></tr>
                  )}
                </tbody>
              </table>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{isWard ? 'Street' : isZone ? 'Ward' : 'Zone'}</th>
                    <th>Devices</th>
                    <th>Online</th>
                    <th>Lights ON</th>
                    <th>Faults</th>
                  </tr>
                </thead>
                <tbody>
                  {(isWard ? streets : isZone ? wards : zones).map((z) => (
                    <tr key={z.id}>
                      <td><strong>{z.name}</strong></td>
                      <td>{z.totalDevices}</td>
                      <td style={{ color: '#22c55e', fontWeight: 600 }}>{z.online}</td>
                      <td style={{ color: '#f59e0b', fontWeight: 600 }}>{z.lightsOn}</td>
                      <td style={{ color: z.faults > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 600 }}>{z.faults}</td>
                    </tr>
                  ))}
                  {(isWard ? streets : isZone ? wards : zones).length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No {isWard ? 'streets' : isZone ? 'wards' : 'zones'} under this {entityLabel.toLowerCase()}</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Recent Active Alerts */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Recent Active Faults ({recentAlerts.length})</div>
            <div className="card-subtitle">Open alarms detected under {project.name}</div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/alerts')}>
            View All Alerts <ArrowRight size={12} />
          </button>
        </div>
        {recentAlerts.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <CheckCircle2 size={16} color="#22c55e" /> No active faults in this project
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Device</th>
                  <th>Type</th>
                  <th>Severity</th>
                  <th>Message</th>
                  <th>Detected</th>
                </tr>
              </thead>
              <tbody>
                {recentAlerts.map((a) => (
                  <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => a.device_id && navigate(`/devices/${a.device_id}`)}>
                    <td><strong>{a.device?.uid || a.device?.name || `#${a.device_id}`}</strong></td>
                    <td>{a.alert_type}</td>
                    <td><span className="badge badge-fault">{a.severity}</span></td>
                    <td className="dim">{a.message}</td>
                    <td className="dim">{timeAgo(a.detected_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}

      {/* Hierarchy Tab — Full Location, CCMS, Phase & Device Tree + Devices Table */}
      {activeTab === 'hierarchy' && (() => {
        const emptySel = { zoneId: null, wardId: null, streetId: null, ccmsId: null, phase: null, deviceId: null };
        const hasSelection = Object.values(treeSelection).some(Boolean);
        const phaseMeta = [
          { key: 'R', label: 'Phase R (Red)', dot: '#ef4444' },
          { key: 'Y', label: 'Phase Y (Yellow)', dot: '#f59e0b' },
          { key: 'B', label: 'Phase B (Blue)', dot: '#3b82f6' },
        ];

        const selectionTitle = treeSelection.deviceId
          ? `${devices.find(d => String(d.id) === String(treeSelection.deviceId))?.uid || 'Device'} (${filteredHierarchyDevices.length})`
          : treeSelection.phase
            ? `Phase ${treeSelection.phase} Devices (${filteredHierarchyDevices.length})`
            : treeSelection.ccmsId
              ? `${ccmsList.find(c => String(c.id) === String(treeSelection.ccmsId))?.uid || 'CCMS'} Devices (${filteredHierarchyDevices.length})`
              : treeSelection.streetId
                ? `Street Devices (${filteredHierarchyDevices.length})`
                : treeSelection.wardId
                  ? `Ward Devices (${filteredHierarchyDevices.length})`
                  : treeSelection.zoneId
                    ? `Zone Devices (${filteredHierarchyDevices.length})`
                    : `All Devices (${filteredHierarchyDevices.length})`;

        const renderCcmsPhaseBranch = (ccmsObj, scopeDevs, keyPrefix) => {
          const ccmsKey = `${keyPrefix}-ccms-${ccmsObj.id}`;
          const isCcmsOpen = treeExpanded[ccmsKey] !== false;
          const isCcmsSelected = treeSelection.ccmsId === String(ccmsObj.id) && !treeSelection.phase && !treeSelection.deviceId;
          const cDevs = scopeDevs.filter(d => String(d.ccms_id) === String(ccmsObj.id));

          return (
            <div key={ccmsKey}>
              <div
                onClick={() => setTreeSelection({ ...emptySel, ccmsId: String(ccmsObj.id) })}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '5px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 700,
                  background: isCcmsSelected ? 'rgba(37,99,235,0.1)' : 'transparent',
                  color: isCcmsSelected ? '#2563eb' : 'var(--text-primary)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span onClick={(e) => { e.stopPropagation(); toggleTreeKey(ccmsKey); }} style={{ display: 'inline-flex' }}>
                    {isCcmsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <Server size={13} color="#2563eb" />
                  <span>{ccmsObj.uid || ccmsObj.name}</span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({cDevs.length})</span>
              </div>

              {isCcmsOpen && (
                <div style={{ paddingLeft: 16, marginLeft: 12, borderLeft: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 }}>
                  {phaseMeta.map((pm) => {
                    const phKey = `${ccmsKey}-${pm.key}`;
                    const phDevs = cDevs.filter(d => (d.phase || 'R') === pm.key);
                    const isPhOpen = treeExpanded[phKey] !== undefined ? treeExpanded[phKey] : phDevs.length > 0;
                    const isPhSelected = treeSelection.ccmsId === String(ccmsObj.id) && treeSelection.phase === pm.key && !treeSelection.deviceId;

                    return (
                      <div key={pm.key}>
                        <div
                          onClick={() => setTreeSelection({ ...emptySel, ccmsId: String(ccmsObj.id), phase: pm.key })}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '4px 6px', borderRadius: 6, cursor: 'pointer', fontSize: 11.5,
                            background: isPhSelected ? 'rgba(37,99,235,0.08)' : 'transparent',
                            fontWeight: isPhSelected ? 700 : 600,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span onClick={(e) => { e.stopPropagation(); toggleTreeKey(phKey); }} style={{ display: 'inline-flex', color: 'var(--text-muted)' }}>
                              {isPhOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                            </span>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: pm.dot, display: 'inline-block' }} />
                            <span>{pm.label}</span>
                          </div>
                          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>({phDevs.length})</span>
                        </div>

                        {isPhOpen && phDevs.length > 0 && (
                          <div style={{ paddingLeft: 16, marginLeft: 10, borderLeft: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {phDevs.map((dev) => {
                              const isDevSel = String(treeSelection.deviceId) === String(dev.id);
                              return (
                                <div
                                  key={dev.id}
                                  onClick={() => setTreeSelection({ ...emptySel, ccmsId: String(ccmsObj.id), phase: pm.key, deviceId: dev.id })}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 5, padding: '3px 6px', borderRadius: 5, cursor: 'pointer',
                                    fontSize: 11, background: isDevSel ? 'rgba(37,99,235,0.1)' : 'transparent',
                                    color: isDevSel ? '#2563eb' : 'var(--text-muted)', fontWeight: isDevSel ? 700 : 500,
                                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                  }}
                                  title={`${dev.uid} · ${dev.name}`}
                                >
                                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: dev.connectivity_status === 'online' ? '#22c55e' : '#94a3b8', flexShrink: 0 }} />
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{dev.uid} · {dev.name}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        };

        return (
          <div style={{ display: 'grid', gridTemplateColumns: '300px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
            {/* Left: Full Hierarchy Tree (Zone -> Ward -> Street / CCMS -> Phase -> Device) */}
            <div className="card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>Hierarchy Tree</div>
                <Layers size={15} color="var(--text-muted)" />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {hierarchyTree.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 12, textAlign: 'center' }}>
                    No hierarchy nodes found
                  </div>
                )}

                {hierarchyTree.map((z, zi) => {
                  const zKey = `zone-${z.id || zi}`;
                  const isZOpen = treeExpanded[zKey] !== false;
                  const zDevs = (z.wards || []).flatMap(w => (w.streets || []).flatMap(s => s.devices || []));
                  const isZSelected = z.id && String(treeSelection.zoneId) === String(z.id) && !treeSelection.wardId && !treeSelection.streetId && !treeSelection.ccmsId;

                  return (
                    <div key={zKey}>
                      {!isWard && !isStreet && (
                        <div
                          onClick={() => z.id && setTreeSelection({ ...emptySel, zoneId: z.id })}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '6px 8px', borderRadius: 7, cursor: 'pointer', fontSize: 12.5, fontWeight: 800,
                            background: isZSelected ? 'rgba(168,85,247,0.12)' : 'rgba(168,85,247,0.05)',
                            color: isZSelected ? '#9333ea' : 'var(--text-primary)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span onClick={(e) => { e.stopPropagation(); toggleTreeKey(zKey); }} style={{ display: 'inline-flex' }}>
                              {isZOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </span>
                            <Building2 size={14} color="#a855f7" />
                            <span>{z.name}</span>
                          </div>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({zDevs.length})</span>
                        </div>
                      )}

                      {(isZOpen || isWard || isStreet) && (
                        <div style={{ paddingLeft: (!isWard && !isStreet) ? 14 : 0, marginLeft: (!isWard && !isStreet) ? 10 : 0, borderLeft: (!isWard && !isStreet) ? '1px dashed var(--border)' : 'none', display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                          {(z.wards || []).map((w, wi) => {
                            const wKey = `${zKey}-ward-${w.id || wi}`;
                            const isWOpen = treeExpanded[wKey] !== false;
                            const wDevs = (w.streets || []).flatMap(s => s.devices || []);
                            const isWSelected = w.id && String(treeSelection.wardId) === String(w.id) && !treeSelection.streetId && !treeSelection.ccmsId;

                            return (
                              <div key={wKey}>
                                {!isStreet && (
                                  <div
                                    onClick={() => w.id && setTreeSelection({ ...emptySel, wardId: w.id })}
                                    style={{
                                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                      padding: '5px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 700,
                                      background: isWSelected ? 'rgba(245,158,11,0.12)' : 'transparent',
                                      color: isWSelected ? '#d97706' : 'var(--text-primary)',
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                      <span onClick={(e) => { e.stopPropagation(); toggleTreeKey(wKey); }} style={{ display: 'inline-flex' }}>
                                        {isWOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                      </span>
                                      <MapPin size={13} color="#f59e0b" />
                                      <span>{w.name}</span>
                                    </div>
                                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({wDevs.length})</span>
                                  </div>
                                )}

                                {(isWOpen || isStreet) && (
                                  <div style={{ paddingLeft: !isStreet ? 14 : 0, marginLeft: !isStreet ? 10 : 0, borderLeft: !isStreet ? '1px dashed var(--border)' : 'none', display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
                                    {(w.ccmsUnits || []).map((c) => renderCcmsPhaseBranch(c, wDevs, wKey))}

                                    {(w.streets || []).map((st) => {
                                      const stKey = `${wKey}-street-${st.id}`;
                                      const isStOpen = treeExpanded[stKey] === true;
                                      const isStSelected = String(treeSelection.streetId) === String(st.id) && !treeSelection.deviceId;
                                      return (
                                        <div key={stKey}>
                                          <div
                                            onClick={() => setTreeSelection({ ...emptySel, streetId: st.id })}
                                            style={{
                                              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                              padding: '5px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600,
                                              background: isStSelected ? 'rgba(16,185,129,0.12)' : 'transparent',
                                              color: isStSelected ? '#059669' : '#10b981',
                                            }}
                                          >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                              <span onClick={(e) => { e.stopPropagation(); toggleTreeKey(stKey); }} style={{ display: 'inline-flex', color: 'var(--text-muted)' }}>
                                                {isStOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                              </span>
                                              <Route size={12} />
                                              <span>{st.name}</span>
                                            </div>
                                            <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>({st.devices.length})</span>
                                          </div>

                                          {isStOpen && st.devices.length > 0 && (
                                            <div style={{ paddingLeft: 16, marginLeft: 10, borderLeft: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                              {st.devices.map((dev) => {
                                                const isDevSel = String(treeSelection.deviceId) === String(dev.id);
                                                return (
                                                  <div
                                                    key={dev.id}
                                                    onClick={() => setTreeSelection({ ...emptySel, streetId: st.id, deviceId: dev.id })}
                                                    style={{
                                                      display: 'flex', alignItems: 'center', gap: 5, padding: '3px 6px', borderRadius: 5, cursor: 'pointer',
                                                      fontSize: 11, background: isDevSel ? 'rgba(37,99,235,0.1)' : 'transparent',
                                                      color: isDevSel ? '#2563eb' : 'var(--text-muted)', fontWeight: isDevSel ? 700 : 500,
                                                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                                    }}
                                                    title={`${dev.uid} · ${dev.name}`}
                                                  >
                                                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: dev.connectivity_status === 'online' ? '#22c55e' : '#94a3b8', flexShrink: 0 }} />
                                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{dev.uid} · {dev.name}</span>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Devices Table */}
            <div className="card">
              <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="card-title">{selectionTitle}</div>
                  {hasSelection && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setTreeSelection(emptySel)}
                      style={{ fontSize: 11, padding: '2px 8px' }}
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Search UID or name..."
                      value={hierSearch}
                      onChange={e => setHierSearch(e.target.value)}
                      style={{ paddingLeft: 28, fontSize: 12, width: 190 }}
                    />
                  </div>
                  <select
                    className="form-select"
                    value={hierStatusFilter}
                    onChange={e => setHierStatusFilter(e.target.value)}
                    style={{ fontSize: 12, width: 130 }}
                  >
                    <option value="all">All Status</option>
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                    <option value="on">Light ON</option>
                    <option value="off">Light OFF</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm btn-icon"
                    onClick={() => fetchDashboard(fromDate, toDate)}
                    title="Refresh"
                  >
                    <RefreshCw size={13} className={fetching ? 'spin' : ''} />
                  </button>
                </div>
              </div>

              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>UID</th>
                      <th>DEVICE NAME</th>
                      <th>LOCATION</th>
                      <th>PHASE</th>
                      <th>STATUS</th>
                      <th>LIGHT</th>
                      <th>VOLTAGE (V)</th>
                      <th>POWER (W)</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHierarchyDevices.map((d) => {
                      const ph = d.phase || 'R';
                      const phColor = ph === 'R' ? '#ef4444' : ph === 'Y' ? '#f59e0b' : '#3b82f6';
                      return (
                        <tr key={d.id}>
                          <td>
                            <strong
                              style={{ color: '#2563eb', cursor: 'pointer' }}
                              onClick={() => navigate(`/devices/${d.id}`)}
                            >
                              {d.uid}
                            </strong>
                          </td>
                          <td>{d.name}</td>
                          <td className="dim" style={{ fontSize: 11.5 }}>
                            {[d.zone_name, d.ward_name, d.street_name].filter(Boolean).join(' › ') || '—'}
                          </td>
                          <td style={{ color: phColor, fontWeight: 700 }}>Phase {ph}</td>
                          <td>
                            <span className={`badge badge-${d.connectivity_status === 'online' ? 'online' : 'offline'}`}>
                              {d.connectivity_status === 'online' ? 'Online' : 'Offline'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 600 }}>{(d.light_status || 'off').toUpperCase()}</td>
                          <td>{Number(d.voltage || 0).toFixed(1)} V</td>
                          <td>{Number(d.real_power || 0).toFixed(1)} W</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => navigate(`/devices/${d.id}`)}
                              style={{ color: '#2563eb', border: 'none', background: 'transparent', fontWeight: 700, padding: '2px 6px' }}
                            >
                              Open <ExternalLink size={11} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredHierarchyDevices.length === 0 && (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                          No devices match the current selection
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* History Tab — CCMS & Device History (Last 200 + From/To Date + Export with ID & Location) */}
      {activeTab === 'history' && (() => {
        const isCcmsHist = historySubTab === 'ccms';
        const rows = isCcmsHist ? historyData.ccmsHistory : historyData.deviceHistory;

        const ccmsHistColumns = [
          {
            key: 'timestamp',
            label: 'Timestamp (IST)',
            render: r => new Date(r.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
            exportValue: r => new Date(r.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          },
          { key: 'ccms_id', label: 'CCMS ID' },
          { key: 'ccms_uid', label: 'CCMS UID', render: r => <strong>{r.ccms_uid}</strong> },
          { key: 'location', label: 'Location', dim: true },
          { key: 'voltage_avg_ln', label: 'Avg V', render: r => `${Number(r.voltage_avg_ln || 0).toFixed(1)} V`, exportValue: r => Number(r.voltage_avg_ln || 0).toFixed(1) },
          { key: 'current_avg', label: 'Avg I', render: r => `${Number(r.current_avg || 0).toFixed(2)} A`, exportValue: r => Number(r.current_avg || 0).toFixed(2) },
          { key: 'active_power_kw', label: 'Total kW', render: r => <strong style={{ color: '#f97316' }}>{Number(r.active_power_kw || 0).toFixed(2)}</strong>, exportValue: r => Number(r.active_power_kw || 0).toFixed(2) },
          { key: 'energy_kwh', label: 'Total kWh', render: r => <strong style={{ color: '#10b981' }}>{Number(r.energy_kwh || 0).toFixed(2)}</strong>, exportValue: r => Number(r.energy_kwh || 0).toFixed(2) },
          { key: 'power_factor', label: 'PF', render: r => Number(r.power_factor || 0).toFixed(2), exportValue: r => Number(r.power_factor || 0).toFixed(2) },
          { key: 'frequency_hz', label: 'Freq (Hz)', render: r => Number(r.frequency_hz || 0).toFixed(1), exportValue: r => Number(r.frequency_hz || 0).toFixed(1) },
          { key: 'run_hours', label: 'Burn Hrs', render: r => `${Number(r.run_hours || 0).toFixed(1)} h`, exportValue: r => Number(r.run_hours || 0).toFixed(1) },
          {
            key: 'do0',
            label: 'Light',
            render: r => {
              const on = String(r.do0 || '').toUpperCase() === 'ON' || r.do0 === '1';
              return <span className={`badge badge-${on ? 'on' : 'off'}`}>{on ? 'ON' : 'OFF'}</span>;
            },
            exportValue: r => (String(r.do0 || '').toUpperCase() === 'ON' || r.do0 === '1' ? 'ON' : 'OFF'),
          },
        ];

        const devHistColumns = [
          {
            key: 'server_timestamp',
            label: 'Timestamp (IST)',
            render: r => new Date(r.server_timestamp || r.packet_timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
            exportValue: r => new Date(r.server_timestamp || r.packet_timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          },
          { key: 'device_id', label: 'Device ID' },
          { key: 'device_uid', label: 'Device UID', render: r => <strong>{r.device_uid}</strong> },
          { key: 'device_name', label: 'Device Name' },
          { key: 'location', label: 'Location', dim: true },
          { key: 'voltage', label: 'Voltage (V)', render: r => `${Number(r.voltage || 0).toFixed(1)} V`, exportValue: r => Number(r.voltage || 0).toFixed(1) },
          { key: 'current', label: 'Current (A)', render: r => `${Number(r.current || 0).toFixed(3)} A`, exportValue: r => Number(r.current || 0).toFixed(3) },
          { key: 'real_power', label: 'Power (W)', render: r => `${Number(r.real_power || 0).toFixed(1)} W`, exportValue: r => Number(r.real_power || 0).toFixed(1) },
          { key: 'kwh', label: 'Energy (kWh)', render: r => <strong style={{ color: '#10b981' }}>{Number(r.kwh || 0).toFixed(3)}</strong>, exportValue: r => Number(r.kwh || 0).toFixed(3) },
          { key: 'run_hours', label: 'Burn Hrs', render: r => `${Number(r.run_hours || 0).toFixed(1)} h`, exportValue: r => Number(r.run_hours || 0).toFixed(1) },
          {
            key: 'light_status',
            label: 'Light',
            render: r => <span className={`badge badge-${r.light_status ? 'on' : 'off'}`}>{r.light_status ? 'ON' : 'OFF'}</span>,
            exportValue: r => (r.light_status ? 'ON' : 'OFF'),
          },
          {
            key: 'fault',
            label: 'Fault',
            render: r => <span className={`badge ${r.fault ? 'badge-fault' : 'badge-online'}`}>{r.fault ? 'FAULT' : 'OK'}</span>,
            exportValue: r => (r.fault ? 'FAULT' : 'OK'),
          },
        ];

        const activeCols = isCcmsHist ? ccmsHistColumns : devHistColumns;
        const histTitle = `${project.name} - ${isCcmsHist ? 'CCMS' : 'Device'} History`;
        const histFilterSummary = `${entityLabel}: ${project.name} | ${histFrom && histTo ? `Date: ${histFrom} to ${histTo}` : 'Last 200 Records'}`;

        const handleHistCSV = () => {
          exportReportCSV({
            filename: `${project.name}_${isCcmsHist ? 'ccms' : 'device'}_history`,
            headers: activeCols.map(c => c.label),
            rows: rows.map(r => activeCols.map(c => (c.exportValue ? c.exportValue(r) : (r[c.key] ?? '')))),
          });
        };

        const handleHistPDF = () => {
          printOrExportPDFReport({
            title: histTitle,
            subtitle: `${isCcmsHist ? 'CCMS' : 'ILM Device'} Telemetry History with Device ID & Location`,
            filterSummary: histFilterSummary,
            columns: activeCols,
            rows,
            mode: 'pdf',
          });
        };

        const handleHistPrint = () => {
          printOrExportPDFReport({
            title: histTitle,
            subtitle: `${isCcmsHist ? 'CCMS' : 'ILM Device'} Telemetry History with Device ID & Location`,
            filterSummary: histFilterSummary,
            columns: activeCols,
            rows,
            mode: 'print',
          });
        };

        return (
          <div className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isCcmsHist ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setHistorySubTab('ccms')}
                >
                  <Server size={13} /> CCMS History ({historyData.ccmsHistory.length})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${!isCcmsHist ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setHistorySubTab('device')}
                >
                  <Cpu size={13} /> Device History ({historyData.deviceHistory.length})
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>From</label>
                <input
                  type="date"
                  className="form-input"
                  value={histFrom}
                  max={histTo || todayStr}
                  onChange={e => setHistFrom(e.target.value)}
                  style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                />
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>To</label>
                <input
                  type="date"
                  className="form-input"
                  value={histTo}
                  min={histFrom}
                  max={todayStr}
                  onChange={e => setHistTo(e.target.value)}
                  style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={histLoading}
                  onClick={() => fetchHistory(histFrom, histTo)}
                >
                  {histLoading ? 'Loading...' : 'Go'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={histLoading}
                  onClick={() => { setHistFrom(''); setHistTo(''); fetchHistory('', ''); }}
                >
                  Last 200
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleHistPDF} disabled={rows.length === 0}>
                  <FileText size={13} /> Export PDF
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleHistPrint} disabled={rows.length === 0}>
                  <Printer size={13} /> Print
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleHistCSV} disabled={rows.length === 0}>
                  <Download size={13} /> Export CSV
                </button>
              </div>
            </div>

            {histLoading ? (
              <div className="loading-spinner"><div className="spinner" /> Loading History...</div>
            ) : (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      {activeCols.map(c => <th key={c.label}>{c.label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.id ?? i}>
                        {activeCols.map(c => (
                          <td key={c.label} className={c.dim ? 'dim' : ''}>
                            {c.render ? c.render(r) : (r[c.key] ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={activeCols.length} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                          No {isCcmsHist ? 'CCMS' : 'device'} telemetry history found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* Faults Tab — All Faults for this Project / City / Zone / Ward / Street */}
      {activeTab === 'faults' && (
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="card-title">All Faults &amp; Alarms ({filteredFaults.length})</div>
              <div className="card-subtitle">Complete fault history across all devices under {project.name}</div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { key: 'all', label: `All (${allFaults.length})` },
                { key: 'open', label: `Open / Active (${allFaults.filter(f => f.status !== 'resolved').length})` },
                { key: 'resolved', label: `Resolved (${allFaults.filter(f => f.status === 'resolved').length})` },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`btn btn-sm ${faultStatusFilter === opt.key ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFaultStatusFilter(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {filteredFaults.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#22c55e" /> No faults found in this category
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>Fault Type</th>
                    <th>Severity</th>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Detected At (IST)</th>
                    <th>Resolved At (IST)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFaults.map((a) => (
                    <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => a.device_id && navigate(`/devices/${a.device_id}`)}>
                      <td>
                        <strong style={{ color: 'var(--brand)' }}>{a.device?.uid || `#${a.device_id}`}</strong>
                        {a.device?.name && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.device.name}</div>}
                      </td>
                      <td>{a.alert_type}</td>
                      <td><span className="badge badge-fault">{a.severity}</span></td>
                      <td className="dim">{a.message}</td>
                      <td>
                        <span className={`badge badge-${a.status === 'resolved' ? 'online' : 'fault'}`}>
                          {a.status}
                        </span>
                      </td>
                      <td className="dim">{a.detected_at ? new Date(a.detected_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</td>
                      <td className="dim">{a.resolved_at ? new Date(a.resolved_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
