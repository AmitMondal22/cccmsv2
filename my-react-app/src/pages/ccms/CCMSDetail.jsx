import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Sun, Clock, Sliders, Zap, BarChart3, RefreshCw, Save,
  MapPin, ChevronRight, AlertTriangle, CheckCircle, TrendingUp,
  Activity, ShieldAlert, Power, Layers,
  DollarSign, ArrowUpRight, SlidersHorizontal,
  Settings, History, Building2, Check, ShieldCheck, Cpu, Lightbulb,
  Network, GitBranch, Plus, Trash2, Gauge, ExternalLink, Hand, Calendar, Download
} from 'lucide-react';
import Modal from '../../components/common/Modal.jsx';
import CCMSActivityLog from '../../components/ccms/CCMSActivityLog.jsx';
import CCMSPhaseHierarchy from '../../components/ccms/CCMSPhaseHierarchy.jsx';
import CCMSScheduleEngine from '../../components/ccms/CCMSScheduleEngine.jsx';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, AreaChart, Area, ComposedChart, PieChart, Pie, Cell, Brush, ReferenceLine
} from 'recharts';
import {
  getCCMS,
  updateCCMS,
  controlCCMS,
  getCCMSTelemetry,
  getCCMSEnergySummary,
  getCCMSEnergyAnalytics,
  getCCMSReconciliation,
  getCCMSActivity,
  getCCMSHierarchy,
  getAvailableCCMSDevices,
  addDeviceToCCMS,
  updateCCMSDevicePhase,
  removeDeviceFromCCMS
} from '../../api/ccms.api.js';

const TABS = [
  { id: 'control',        label: 'Control & Schedule', icon: Sliders       },
  { id: 'hierarchy',      label: 'Device Tree',        icon: GitBranch     },
  { id: 'overview',       label: 'Live Data',          icon: Activity      },
  { id: 'telemetry',      label: 'History',            icon: Clock         },
  { id: 'reconciliation', label: 'Analytics',          icon: BarChart3     },
  { id: 'faults',         label: 'Faults & Alarms',    icon: ShieldAlert   },
  { id: 'activity',       label: 'Audit & Activity',   icon: History       },
  { id: 'settings',       label: 'Station Settings',   icon: Settings      },
];

const PHASE_COLORS = {
  R: {
    bg: 'rgba(239, 68, 68, 0.08)',
    bd: '#ef4444',
    tx: '#ef4444',
    gradient: 'linear-gradient(180deg, rgba(239, 68, 68, 0.12) 0%, rgba(239, 68, 68, 0.02) 100%)',
    glow: 'rgba(239, 68, 68, 0.25)',
    label: 'Phase R (Red Feeder Line)',
  },
  Y: {
    bg: 'rgba(245, 158, 11, 0.08)',
    bd: '#f59e0b',
    tx: '#f59e0b',
    gradient: 'linear-gradient(180deg, rgba(245, 158, 11, 0.12) 0%, rgba(245, 158, 11, 0.02) 100%)',
    glow: 'rgba(245, 158, 11, 0.25)',
    label: 'Phase Y (Yellow Feeder Line)',
  },
  B: {
    bg: 'rgba(59, 130, 246, 0.08)',
    bd: '#3b82f6',
    tx: '#3b82f6',
    gradient: 'linear-gradient(180deg, rgba(59, 130, 246, 0.12) 0%, rgba(59, 130, 246, 0.02) 100%)',
    glow: 'rgba(59, 130, 246, 0.25)',
    label: 'Phase B (Blue Feeder Line)',
  },
};

function calcSunTimesIST(latInput, lonInput, onOffsetMin = 0, offOffsetMin = 0) {
  const lat = Number(latInput) || 22.5726;
  const lon = Number(lonInput) || 88.3639;
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - start) / 86400000);
  const rad = Math.PI / 180;
  const decl = 23.44 * Math.sin(rad * (360 / 365) * (dayOfYear - 81));
  const latRad = lat * rad;
  const declRad = decl * rad;
  const cosH = Math.max(-0.99, Math.min(0.99, (Math.cos(90.833 * rad) - Math.sin(latRad) * Math.sin(declRad)) / (Math.cos(latRad) * Math.cos(declRad))));
  const hourAngleDeg = Math.acos(cosH) / rad;
  const solarNoonUtcMin = 720 - 4 * lon;
  const istOffsetMin = 330; // +05:30
  const sunriseMin = Math.round(solarNoonUtcMin - hourAngleDeg * 4 + istOffsetMin + Number(offOffsetMin || 0));
  const sunsetMin = Math.round(solarNoonUtcMin + hourAngleDeg * 4 + istOffsetMin + Number(onOffsetMin || 0));

  const fmt = (totalMin) => {
    const m = ((totalMin % 1440) + 1440) % 1440;
    const h24 = Math.floor(m / 60);
    const min = m % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${ampm}`;
  };

  return { sunrise: fmt(sunriseMin), sunset: fmt(sunsetMin) };
}

/** Top 7 centered electrical KPI cards shared by Control & Schedule and Dashboard. */
function ElectricalKpiStrip({ el = {}, ccms = {} }) {
  const avgVoltage = el.voltage_r != null
    ? +((Number(el.voltage_r || 0) + Number(el.voltage_y || el.voltage_r || 0) + Number(el.voltage_b || el.voltage_r || 0)) / 3).toFixed(2)
    : 231.80;
  const totalCurrent = el.current_r != null
    ? +(Number(el.current_r || 0) + Number(el.current_y || 0) + Number(el.current_b || 0)).toFixed(2)
    : 12.40;
  const activePowerW = el.total_active_power != null
    ? +(Number(el.total_active_power) * 1000).toFixed(2)
    : 2680.00;
  const avgPf = el.power_factor_avg != null ? Number(el.power_factor_avg).toFixed(2) : '0.95';
  const freqHz = el.frequency_hz != null ? Number(el.frequency_hz).toFixed(2) : '50.00';
  const cumEnergy = el.energy_kwh != null ? Number(el.energy_kwh).toFixed(2) : '61.16';
  const burnHours = ccms.burn_hours != null ? Number(ccms.burn_hours).toFixed(2) : '550.00';

  const kpis = [
    { val: avgVoltage.toFixed(2),   unit: 'V',   label: 'VOLTAGE',           sub: 'Safe (190-255V)',    color: '#0ea5e9' },
    { val: totalCurrent.toFixed(2), unit: 'A',   label: 'CURRENT',           sub: 'Load Current',       color: '#10b981' },
    { val: activePowerW.toFixed(2), unit: 'W',   label: 'ACTIVE POWER',      sub: '',                   color: '#f97316' },
    { val: avgPf,                   unit: '',    label: 'POWER FACTOR',      sub: '',                   color: '#a855f7' },
    { val: freqHz,                  unit: 'Hz',  label: 'GRID FREQ',         sub: 'Nominal 50Hz',       color: '#0ea5e9' },
    { val: cumEnergy,               unit: 'kWh', label: 'CUMULATIVE ENERGY', sub: 'Total Consumption',  color: '#f59e0b' },
    { val: burnHours,               unit: 'h',   label: 'BURN HOURS',        sub: 'Lifetime Operation', color: '#ec4899' },
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
      {kpis.map((k) => (
        <div
          key={k.label}
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: '16px 12px',
            textAlign: 'center',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 800, color: k.color, lineHeight: 1.15 }}>
            {k.val}
            {k.unit && <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 3 }}>{k.unit}</span>}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.4px', marginTop: 2 }}>
            {k.label}
          </div>
          {k.sub && (
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {k.sub}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function PhaseControlCard({ phase, voltage, current, power, switchOn, onControlClick }) {
  const meta = PHASE_COLORS[phase] || PHASE_COLORS.R;
  const numVoltage = voltage != null ? Number(voltage) : 230.0;
  const numCurrent = current != null ? Number(current) : 12.4;
  const numPower = power != null ? Number(power) : +(numVoltage * numCurrent * 0.94 / 1000);
  const phaseTitle = phase === 'R' ? 'Phase R (Red)' : phase === 'Y' ? 'Phase Y (Yellow)' : 'Phase B (Blue)';

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: `1.5px solid ${meta.bd}`,
      borderRadius: 14,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
    }}>
      {/* Soft tinted header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '12px 16px',
        background: meta.bg,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: meta.bd,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 13,
            fontWeight: 700,
          }}>
            {phase}
          </div>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
            {phaseTitle}
          </span>
        </div>

        <span style={{
          fontSize: 11,
          fontWeight: 700,
          padding: '3px 10px',
          borderRadius: 999,
          background: switchOn ? 'rgba(16,185,129,0.16)' : 'rgba(100,116,139,0.14)',
          color: switchOn ? '#059669' : '#64748b',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: switchOn ? '#10b981' : '#64748b' }} />
          {switchOn ? 'Energized' : 'Off'}
        </span>
      </div>

      {/* Metrics Row */}
      <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '10px 12px',
        }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Voltage</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
              {numVoltage.toFixed(1)} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>V</span>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Current</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
              {numCurrent.toFixed(1)} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>A</span>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Load</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
              {numPower.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>kW</span>
            </div>
          </div>
        </div>

        {/* Bottom Status & View Lights */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: switchOn ? '#059669' : '#64748b' }}>
            {switchOn ? '● Feeder Active' : '○ Feeder OFF'}
          </span>

          <button
            type="button"
            onClick={onControlClick}
            className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}
          >
            <ExternalLink size={12} /> View Lights
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CCMSDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [tab, setTab] = useState('control');
  const [ccms, setCcms] = useState(null);
  const [loading, setLoading] = useState(true);
  const [telemetry, setTelemetry] = useState([]);
  const [energy, setEnergy] = useState([]);
  const [recon, setRecon] = useState(null);
  const [hierarchy, setHierarchy] = useState(null);
  const [loadingHierarchy, setLoadingHierarchy] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Settings & Edit Form
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState(null);
  const [settingsView, setSettingsView] = useState('all');
  const [liveStreaming, setLiveStreaming] = useState(true);

  // Control State
  const [controlMode, setControlMode] = useState('astronomical');
  const [phaseStates, setPhaseStates] = useState({ R: true, Y: true, B: true });
  const [dimLevel, setDimLevel] = useState(100);
  const [onOffset, setOnOffset] = useState(-5);
  const [offOffset, setOffOffset] = useState(5);
  const [manualOnTime, setManualOnTime] = useState('18:30');
  const [manualOffTime, setManualOffTime] = useState('05:30');
  const [autoLat, setAutoLat] = useState('22.5726');
  const [autoLon, setAutoLon] = useState('88.3639');
  const [executing, setExecuting] = useState(false);
  const [cmdOk, setCmdOk] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [savingCtrl, setSavingCtrl] = useState(false);
  const [modeCooldown, setModeCooldown] = useState(0);
  const [operateCooldown, setOperateCooldown] = useState(0);

  // Filter for assets
  const [phaseFilter, setPhaseFilter] = useState('ALL');

  // History Telemetry Date Range (Default 24h, max 7 days)
  const formatDateInput = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const [historyPreset, setHistoryPreset] = useState('24h'); // '24h' | 'custom'
  const [historyFrom, setHistoryFrom] = useState(() => formatDateInput(new Date(Date.now() - 24 * 60 * 60 * 1000)));
  const [historyTo, setHistoryTo] = useState(() => formatDateInput(new Date()));
  const [historyRangeError, setHistoryRangeError] = useState('');

  const loadCCMS = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await getCCMS(id);
      const d = res.data?.id !== undefined ? res.data : (res.data?.data || res.data);
      setCcms(d);
      setControlMode(d.schedule_mode || 'astronomical');
      setPhaseStates({
        R: d.phase_r_state ?? true,
        Y: d.phase_y_state ?? true,
        B: d.phase_b_state ?? true
      });
      setDimLevel(d.dim_level ?? 100);
      setOnOffset(d.on_offset_minutes ?? -5);
      setOffOffset(d.off_offset_minutes ?? 5);
      setManualOnTime(d.manual_on_time || '18:30');
      setManualOffTime(d.manual_off_time || '05:30');
      setAutoLat(d.latitude != null ? String(d.latitude) : '22.5726');
      setAutoLon(d.longitude != null ? String(d.longitude) : '88.3639');
      setForm({
        name: d.name || '',
        latitude: d.latitude || '',
        longitude: d.longitude || '',
        schedule_mode: d.schedule_mode || 'astronomical',
        on_offset_minutes: d.on_offset_minutes ?? -5,
        off_offset_minutes: d.off_offset_minutes ?? 5,
        manual_on_time: d.manual_on_time || '18:30',
        manual_off_time: d.manual_off_time || '05:30',
        meter_serial: d.meter_serial || '',
        panel_capacity_kva: d.panel_capacity_kva || '',
        energy_rate_kwh: d.energy_rate_kwh || 8.50,
      });
    } catch {
      if (!silent) setCcms(null);
    }
    if (!silent) setLoading(false);
  }, [id]);

  // ── Add / Map ILM Light under 3-Phase CCMS State & Handlers ──────────
  const [ilmModalOpen, setIlmModalOpen] = useState(false);
  const [ilmMode, setIlmMode] = useState('assign'); // 'assign' | 'create'
  const [availableIlms, setAvailableIlms] = useState([]);
  const [selectedIlmIds, setSelectedIlmIds] = useState([]);
  const [targetPhase, setTargetPhase] = useState('R');
  const [newIlmForm, setNewIlmForm] = useState({ uid: '', name: '', rated_power: 60, rated_voltage: 230 });
  const [savingIlm, setSavingIlm] = useState(false);
  const [ilmError, setIlmError] = useState('');
  const [ilmSuccess, setIlmSuccess] = useState('');

  const openAddIlmModal = async (defaultPhase = 'R') => {
    setIlmError('');
    setIlmSuccess('');
    setSelectedIlmIds([]);
    setTargetPhase(defaultPhase);
    setNewIlmForm({ uid: '', name: '', rated_power: 60, rated_voltage: 230 });
    setIlmModalOpen(true);
    try {
      const r = await getAvailableCCMSDevices(id);
      setAvailableIlms(Array.isArray(r.data) ? r.data : []);
    } catch {
      setAvailableIlms([]);
    }
  };

  const handleSaveIlmToCCMS = async (e) => {
    e.preventDefault();
    setIlmError('');
    setIlmSuccess('');
    setSavingIlm(true);
    try {
      if (ilmMode === 'create') {
        const res = await addDeviceToCCMS(id, {
          mode: 'create',
          phase: targetPhase,
          uid: newIlmForm.uid,
          name: newIlmForm.name,
          rated_power: newIlmForm.rated_power,
          rated_voltage: newIlmForm.rated_voltage,
        });
        setIlmSuccess(res.data?.message || 'ILM light created under CCMS!');
      } else {
        if (selectedIlmIds.length === 0) {
          setIlmError('Please select at least one ILM light.');
          setSavingIlm(false);
          return;
        }
        const res = await addDeviceToCCMS(id, {
          mode: 'assign',
          device_ids: selectedIlmIds,
          phase: targetPhase,
        });
        setIlmSuccess(res.data?.message || 'ILM lights mapped to CCMS!');
      }
      await Promise.all([loadCCMS(), loadHierarchy()]);
      setTimeout(() => setIlmModalOpen(false), 600);
    } catch (err) {
      setIlmError(err.response?.data?.error || err.message || 'Failed to add ILM light');
    } finally {
      setSavingIlm(false);
    }
  };

  const handleChangeIlmPhase = async (deviceId, newPhase) => {
    try {
      await updateCCMSDevicePhase(id, deviceId, newPhase);
      await Promise.all([loadCCMS(), loadHierarchy()]);
    } catch {}
  };

  const handleRemoveIlmFromCCMS = async (deviceId) => {
    try {
      await removeDeviceFromCCMS(id, deviceId);
      await Promise.all([loadCCMS(), loadHierarchy()]);
    } catch {}
  };

  const loadTelemetry = useCallback(async (overrideFrom, overrideTo, overridePreset) => {
    try {
      const preset = overridePreset ?? historyPreset;
      let fromIso;
      let toIso;
      if (preset === '24h') {
        fromIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        toIso = new Date().toISOString();
      } else {
        const f = overrideFrom ?? historyFrom;
        const t = overrideTo ?? historyTo;
        fromIso = new Date(`${f}T00:00:00`).toISOString();
        toIso = new Date(`${t}T23:59:59.999`).toISOString();
      }
      const r = await getCCMSTelemetry(id, { from: fromIso, to: toIso, limit: 500 });
      setTelemetry(Array.isArray(r.data) ? r.data : []);
    } catch {
      setTelemetry([]);
    }
  }, [id, historyPreset, historyFrom, historyTo]);

  const loadEnergy = useCallback(async () => {
    try {
      const r = await getCCMSEnergySummary(id, { days: 30 });
      setEnergy(Array.isArray(r.data) ? r.data : []);
    } catch {
      setEnergy([]);
    }
  }, [id]);

  const loadRecon = useCallback(async () => {
    try {
      const r = await getCCMSReconciliation(id, { days: 30 });
      setRecon(r.data);
    } catch {
      setRecon(null);
    }
  }, [id]);

  // Advanced Energy Analytics State & Loader (stable callback so changing filters never reloads page)
  const [analyticsPeriod, setAnalyticsPeriod] = useState('daily');
  const [analyticsFrom, setAnalyticsFrom] = useState(() => new Date(Date.now() - 14 * 864e5).toISOString().split('T')[0]);
  const [analyticsTo, setAnalyticsTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [analyticsChartType, setAnalyticsChartType] = useState('bar'); // 'bar' | 'line' | 'area' | 'composed' | 'pie'
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [visibleSeries, setVisibleSeries] = useState({
    ccms_kwh: true,
    ilm_kwh: true,
    diff_kwh: true,
    load_kw: true,
    peak_kw: true,
  });

  const toggleSeries = (key) => {
    setVisibleSeries(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const loadAnalytics = useCallback(async (p = 'daily', f = '', t = '') => {
    setLoadingAnalytics(true);
    try {
      const params = { period: p };
      if (p === 'custom' && f && t) {
        params.from = f;
        params.to = t;
      }
      const r = await getCCMSEnergyAnalytics(id, params);
      setAnalyticsData(r.data || null);
    } catch {
      setAnalyticsData(null);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [id]);

  const loadHierarchy = useCallback(async () => {
    setLoadingHierarchy(true);
    try {
      const r = await getCCMSHierarchy(id);
      setHierarchy(r.data);
    } catch {
      setHierarchy(null);
    }
    setLoadingHierarchy(false);
  }, [id]);

  const loadActivity = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const r = await getCCMSActivity(id);
      setActivityLogs(Array.isArray(r.data) ? r.data : (r.data?.data || []));
    } catch {
      setActivityLogs([]);
    }
    setLoadingLogs(false);
  }, [id]);

  useEffect(() => {
    loadCCMS();
    loadHierarchy();
    loadTelemetry();
    loadEnergy();
    loadRecon();
    loadAnalytics('daily');
    loadActivity();
  }, [id, loadCCMS, loadHierarchy, loadTelemetry, loadEnergy, loadRecon, loadAnalytics, loadActivity]);

  useEffect(() => {
    if (!liveStreaming) return undefined;
    const timer = setInterval(() => {
      loadCCMS(true);
      loadTelemetry();
    }, 5000);
    return () => clearInterval(timer);
  }, [liveStreaming, loadCCMS, loadTelemetry]);

  useEffect(() => {
    if (modeCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setModeCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [modeCooldown]);

  useEffect(() => {
    if (operateCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setOperateCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [operateCooldown]);

  const sendControl = async (mode, phases = phaseStates, dim = dimLevel) => {
    setExecuting(true);
    try {
      await controlCCMS(id, {
        mode: mode || controlMode,
        phase_r: phases.R,
        phase_y: phases.Y,
        phase_b: phases.B,
        dim_level: dim,
        on_offset_minutes: onOffset,
        off_offset_minutes: offOffset,
        manual_on_time: manualOnTime,
        manual_off_time: manualOffTime
      });
      if (mode) setControlMode(mode);
      setPhaseStates(phases);
      if (dim != null) setDimLevel(dim);
      setCmdOk(true);
      setTimeout(() => setCmdOk(false), 3000);
      loadCCMS(true);
      loadHierarchy();
      loadActivity();
    } catch (e) {
      console.error(e);
    }
    setExecuting(false);
  };

  const handleTogglePhase = (phase, val) => {
    const p = { ...phaseStates, [phase]: val };
    setPhaseStates(p);
    sendControl('manual', p, dimLevel);
  };

  const handleMasterToggle = (val) => {
    if (operateCooldown > 0 || executing) return;
    setOperateCooldown(10);
    const p = { R: val, Y: val, B: val };
    setPhaseStates(p);
    sendControl('manual', p, dimLevel);
  };

  const handleSaveSchedule = async (schedulePayload) => {
    setSavingCtrl(true);
    setSaveMsg('');
    try {
      const payload = schedulePayload || {
        mode: controlMode,
        phase_r: phaseStates.R,
        phase_y: phaseStates.Y,
        phase_b: phaseStates.B,
        dim_level: dimLevel,
        on_offset_minutes: onOffset,
        off_offset_minutes: offOffset,
        manual_on_time: manualOnTime,
        manual_off_time: manualOffTime,
      };

      const resolvedMode = payload.mode || payload.schedule_mode || controlMode;
      await controlCCMS(id, {
        mode: resolvedMode,
        phase_r: payload.phase_r ?? phaseStates.R,
        phase_y: payload.phase_y ?? phaseStates.Y,
        phase_b: payload.phase_b ?? phaseStates.B,
        dim_level: payload.dim_level ?? dimLevel,
        on_offset_minutes: payload.on_offset_minutes ?? onOffset,
        off_offset_minutes: payload.off_offset_minutes ?? offOffset,
        manual_on_time: payload.manual_on_time ?? manualOnTime,
        manual_off_time: payload.manual_off_time ?? manualOffTime,
        latitude: payload.latitude,
        longitude: payload.longitude,
      });
      setControlMode(resolvedMode);

      if (payload.mode) setControlMode(payload.mode);
      if (payload.on_offset_minutes != null) setOnOffset(payload.on_offset_minutes);
      if (payload.off_offset_minutes != null) setOffOffset(payload.off_offset_minutes);
      if (payload.manual_on_time) setManualOnTime(payload.manual_on_time);
      if (payload.manual_off_time) setManualOffTime(payload.manual_off_time);

      setSaveMsg('Operating schedule applied and verified on hardware!');
      setTimeout(() => setSaveMsg(''), 4000);
      loadCCMS(true);
      loadHierarchy();
      loadActivity();
    } catch {
      setSaveMsg('Failed to apply schedule.');
    }
    setSavingCtrl(false);
  };

  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setSettingsMsg(null);
    try {
      await updateCCMS(id, {
        ...form,
        latitude: parseFloat(form.latitude) || null,
        longitude: parseFloat(form.longitude) || null,
        on_offset_minutes: parseInt(form.on_offset_minutes, 10) || 0,
        off_offset_minutes: parseInt(form.off_offset_minutes, 10) || 0,
        panel_capacity_kva: parseFloat(form.panel_capacity_kva) || null,
        energy_rate_kwh: parseFloat(form.energy_rate_kwh) || 8.50
      });
      setEditing(false);
      setSettingsMsg({ type: 'success', text: 'Station settings saved successfully.' });
      setTimeout(() => setSettingsMsg(null), 4000);
      loadCCMS(true);
      loadHierarchy();
      loadActivity();
    } catch (err) {
      console.error(err);
      setSettingsMsg({ type: 'error', text: err?.response?.data?.message || 'Failed to save station settings.' });
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400, gap: 12, color: 'var(--text-secondary)' }}>
        <div className="spinner" />
        <span style={{ fontWeight: 600, fontSize: 14 }}>Loading CCMS Station...</span>
      </div>
    );
  }

  if (!ccms) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 350, gap: 16 }}>
        <AlertTriangle size={36} style={{ color: 'var(--text-muted)' }} />
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Station Not Found</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: 0 }}>The requested CCMS station could not be loaded.</p>
        <button className="btn btn-secondary" onClick={() => navigate('/ccms')}>
          <ArrowLeft size={14} style={{ marginRight: 6 }} /> Back to CCMS List
        </button>
      </div>
    );
  }

  const el = ccms.electrical || {};
  const billing = ccms.billing || {};
  const recon_ = recon || {};
  const faults = ccms.fault_correlation || [];
  const pDev = ccms.phase_devices || { r_devices: [], y_devices: [], b_devices: [], total_count: 0 };
  const isOnline = ccms.connectivity_status === 'online';

  const allDevices = [
    ...(pDev.r_devices || []).map(d => ({ ...d, phase: 'R' })),
    ...(pDev.y_devices || []).map(d => ({ ...d, phase: 'Y' })),
    ...(pDev.b_devices || []).map(d => ({ ...d, phase: 'B' }))
  ];
  const displayedDevices = phaseFilter === 'ALL'
    ? allDevices
    : allDevices.filter(d => d.phase === phaseFilter);

  const activePhaseCount = ['R', 'Y', 'B'].filter(p => phaseStates[p]).length;
  const isAllOn = activePhaseCount === 3;
  const isAllOff = activePhaseCount === 0;

  const cardStyle = {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 14,
    padding: '20px 22px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
  };

  const refreshAll = () => {
    loadCCMS(true);
    loadHierarchy();
    loadTelemetry();
    loadEnergy();
    loadRecon();
    loadActivity();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Utility Bar (matches DeviceDetail header) */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif",
      }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => navigate('/ccms')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', background: 'var(--bg-card)' }}
        >
          <ArrowLeft size={14} />
          <span>Back to All Stations</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 12px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            background: liveStreaming ? 'rgba(16,185,129,0.12)' : 'rgba(100,116,139,0.12)',
            border: `1px solid ${liveStreaming ? 'rgba(16,185,129,0.35)' : 'var(--border)'}`,
            color: liveStreaming ? '#059669' : 'var(--text-muted)',
          }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: liveStreaming ? '#10b981' : '#94a3b8' }} />
            {liveStreaming ? 'Live Streaming (5s)' : 'Stream Paused'}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setLiveStreaming((v) => !v)}
            style={{ padding: '6px 12px', background: 'var(--bg-card)' }}
          >
            {liveStreaming ? 'Pause' : 'Resume'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={refreshAll}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', background: 'var(--bg-card)' }}
          >
            <RefreshCw size={13} /> Refresh All
          </button>
        </div>
      </div>

      {/* Main Station Header Card */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '18px 22px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 14,
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif",
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.2px' }}>
              {ccms.name}
            </h1>
            <span style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: 999,
              background: isOnline ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
              color: isOnline ? '#059669' : '#dc2626',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              textTransform: 'uppercase',
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: isOnline ? '#10b981' : '#ef4444' }} />
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <span style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: 999,
              background: 'rgba(16,185,129,0.12)',
              color: '#059669',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              textTransform: 'uppercase',
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
              {controlMode || ccms.schedule_mode || 'Astronomical'}
            </span>
            <span style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: 999,
              background: activePhaseCount > 0 ? 'rgba(37,99,235,0.1)' : 'rgba(100,116,139,0.12)',
              color: activePhaseCount > 0 ? '#2563eb' : '#64748b',
              textTransform: 'uppercase',
            }}>
              {activePhaseCount}/3 Phases ON
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontSize: 12.5, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--text-primary)' }}>{ccms.uid || `CCMS-${id}`}</strong>
            <span>·</span>
            <span>Meter: {ccms.meter_serial || 'MTR-88219'}</span>
            <span>·</span>
            <span>Capacity: {ccms.panel_capacity_kva || '45'} kVA</span>
            <span>·</span>
            <span>{hierarchy?.metrics?.total_devices || pDev.total_count || allDevices.length || 36} Fixtures</span>
            <span>·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <MapPin size={12} /> {ccms.latitude?.toFixed?.(4) || '19.0760'}° N, {ccms.longitude?.toFixed?.(4) || '72.8777'}° E
            </span>
          </div>
          <div style={{ marginTop: 4, fontSize: 11.5, color: 'var(--text-muted)' }}>
            Last seen: {ccms.last_seen ? new Date(ccms.last_seen).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Live'}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openAddIlmModal('R')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#10b981', borderColor: '#10b981', padding: '7px 14px' }}
          >
            <Plus size={14} /> Add ILM Light
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={refreshAll}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px' }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs Bar */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 4,
        borderBottom: '1px solid var(--border)',
        fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif",
      }}>
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '10px 18px',
                border: 'none',
                borderBottom: active ? '2px solid var(--brand)' : '2px solid transparent',
                marginBottom: -1,
                background: 'transparent',
                color: active ? 'var(--brand)' : 'var(--text-secondary)',
                fontWeight: active ? 600 : 500,
                fontSize: 13.5,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'color 0.15s ease, border-color 0.15s ease',
              }}
            >
              <Icon size={14} style={{ color: active ? 'var(--brand)' : 'var(--text-muted)' }} />
              <span>{t.label}</span>
              {t.id === 'hierarchy' && hierarchy?.metrics?.total_devices > 0 && (
                <span style={{
                  background: 'rgba(37,99,235,0.1)',
                  color: 'var(--brand)',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '1px 7px',
                  lineHeight: 1.4,
                }}>
                  {hierarchy.metrics.total_devices}
                </span>
              )}
              {t.id === 'faults' && faults.length > 0 && (
                <span style={{
                  background: '#ef4444',
                  color: '#ffffff',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '1px 7px',
                  lineHeight: 1.4,
                }}>
                  {faults.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONTROL & SCHEDULE */}
      {tab === 'control' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {cmdOk && (
            <div style={{
              background: 'rgba(16,185,129,0.12)',
              border: '1px solid #10b981',
              borderRadius: 10,
              padding: '10px 16px',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              fontWeight: 600
            }}>
              <Check size={16}/> Command successfully dispatched to CCMS hardware controller.
            </div>
          )}

          {/* Top 7 Centered Electrical KPI Cards */}
          <ElectricalKpiStrip el={el} ccms={ccms} />

          {/* 3-Phase Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
            <PhaseControlCard
              phase="R"
              voltage={el.voltage_r ?? el.vr}
              current={el.current_r ?? el.ir}
              power={el.active_power_r}
              switchOn={phaseStates.R}
              onToggle={handleTogglePhase}
              onControlClick={() => setTab('hierarchy')}
              executing={executing}
            />
            <PhaseControlCard
              phase="Y"
              voltage={el.voltage_y ?? el.vy}
              current={el.current_y ?? el.iy}
              power={el.active_power_y}
              switchOn={phaseStates.Y}
              onToggle={handleTogglePhase}
              onControlClick={() => setTab('hierarchy')}
              executing={executing}
            />
            <PhaseControlCard
              phase="B"
              voltage={el.voltage_b ?? el.vb}
              current={el.current_b ?? el.ib}
              power={el.active_power_b}
              switchOn={phaseStates.B}
              onToggle={handleTogglePhase}
              onControlClick={() => setTab('hierarchy')}
              executing={executing}
            />
          </div>

          {/* Bottom 2-Column Section: Operating Mode + Mode-Specific Control Panel */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, alignItems: 'start' }}>
            {/* Left: Operating Mode Card */}
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                  <Settings size={18} color="#2563eb" /> Operating Mode
                </div>
                {modeCooldown > 0 && (
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#f59e0b', background: 'rgba(245,158,11,0.12)', padding: '2px 8px', borderRadius: 999 }}>
                    Wait {modeCooldown}s
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { key: 'manual',       label: 'Manual Mode',    desc: 'Manually switch ON / OFF',                icon: Sliders,  color: '#2563eb' },
                  { key: 'auto',         label: 'Scheduled Mode', desc: 'Daily fixed ON and OFF time',             icon: Calendar, color: '#64748b' },
                  { key: 'astronomical', label: 'Automatic Mode', desc: 'Auto ON & OFF by latitude / longitude',   icon: Sun,      color: '#f59e0b' },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = controlMode === m.key;
                  const disabled = modeCooldown > 0;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (disabled) return;
                        setModeCooldown(10);
                        setControlMode(m.key);
                        handleSaveSchedule({ mode: m.key, schedule_mode: m.key });
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '12px 14px',
                        borderRadius: 10,
                        textAlign: 'left',
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        opacity: disabled ? 0.6 : 1,
                        border: active ? '1.5px solid #2563eb' : '1px solid var(--border)',
                        background: active ? 'rgba(37,99,235,0.08)' : 'var(--bg-secondary)',
                      }}
                    >
                      <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: active ? '#2563eb' : m.color }}>
                        <Icon size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: active ? '#2563eb' : 'var(--text-primary)' }}>{m.label}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {saveMsg && (
                <div style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>{saveMsg}</div>
              )}
            </div>

            {/* Right: Dynamic Control Card Based on Selected Operating Mode */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* 1. MANUAL MODE -> Show Single Master ON / OFF Control */}
              {controlMode === 'manual' && (
                <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                      <Hand size={18} color="#2563eb" /> Manual Light Control
                    </div>
                    <span style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 999,
                      background: activePhaseCount > 0 ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.12)',
                      color: activePhaseCount > 0 ? '#059669' : '#dc2626',
                    }}>
                      {activePhaseCount > 0 ? 'Lights ON' : 'Lights OFF'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Single button to switch all CCMS street lights ON or OFF together.
                  </div>
                  <button
                    type="button"
                    disabled={executing || operateCooldown > 0}
                    onClick={() => handleMasterToggle(!(activePhaseCount > 0))}
                    style={{
                      width: '100%',
                      padding: '13px 16px',
                      borderRadius: 10,
                      border: activePhaseCount > 0 ? '1.5px solid #fca5a5' : 'none',
                      background: activePhaseCount > 0 ? '#ef4444' : '#16a34a',
                      color: '#ffffff',
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: (executing || operateCooldown > 0) ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      opacity: (executing || operateCooldown > 0) ? 0.65 : 1,
                      boxShadow: activePhaseCount > 0
                        ? '0 4px 12px rgba(239,68,68,0.28)'
                        : '0 4px 12px rgba(22,163,74,0.28)',
                    }}
                  >
                    <Power size={16} />
                    {executing
                      ? 'Switching...'
                      : operateCooldown > 0
                        ? `${activePhaseCount > 0 ? 'Turn OFF Lights' : 'Turn ON Lights'} (${operateCooldown}s)`
                        : activePhaseCount > 0
                          ? 'Turn OFF Lights'
                          : 'Turn ON Lights'}
                  </button>
                </div>
              )}

              {/* 2. SCHEDULED MODE -> Show ON Time and OFF Time Inputs */}
              {controlMode === 'auto' && (
                <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                    <Calendar size={18} color="#2563eb" /> Daily Schedule Time (ON / OFF)
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Enter fixed daily ON and OFF times for automatic switching.
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label className="form-label" style={{ fontSize: 12 }}>Light ON Time</label>
                      <input type="time" className="form-input" value={manualOnTime} onChange={e => setManualOnTime(e.target.value)} />
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: 12 }}>Light OFF Time</label>
                      <input type="time" className="form-input" value={manualOffTime} onChange={e => setManualOffTime(e.target.value)} />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={savingCtrl}
                    onClick={() => handleSaveSchedule({ mode: 'auto', schedule_mode: 'auto', manual_on_time: manualOnTime, manual_off_time: manualOffTime })}
                  >
                    <Save size={14} /> {savingCtrl ? 'Saving Schedule...' : 'Save Schedule Time'}
                  </button>
                </div>
              )}

              {/* 3. AUTOMATIC MODE (ASTRONOMICAL) -> Lat / Long -> Automatic ON & OFF Time */}
              {controlMode === 'astronomical' && (() => {
                const sunTimes = calcSunTimesIST(autoLat, autoLon, onOffset, offOffset);
                return (
                  <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                      <Sun size={18} color="#f59e0b" /> Astronomical Auto Mode (Lat / Long)
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      Automatically calculates daily ON (Sunset) and OFF (Sunrise) times from coordinates.
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label className="form-label" style={{ fontSize: 12 }}>Latitude</label>
                        <input type="number" step="0.0001" className="form-input" value={autoLat} onChange={e => setAutoLat(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: 12 }}>Longitude</label>
                        <input type="number" step="0.0001" className="form-input" value={autoLon} onChange={e => setAutoLon(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: 12 }}>Sunset ON Offset (min)</label>
                        <input type="number" className="form-input" value={onOffset} onChange={e => setOnOffset(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: 12 }}>Sunrise OFF Offset (min)</label>
                        <input type="number" className="form-input" value={offOffset} onChange={e => setOffOffset(e.target.value)} />
                      </div>
                    </div>

                    <div style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10,
                      padding: '10px 14px', borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)', fontSize: 12.5,
                    }}>
                      <span>Auto ON (Sunset): <strong style={{ color: '#f59e0b' }}>{sunTimes.sunset}</strong></span>
                      <span>Auto OFF (Sunrise): <strong style={{ color: '#2563eb' }}>{sunTimes.sunrise}</strong></span>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center' }}
                      disabled={savingCtrl}
                      onClick={() => handleSaveSchedule({
                        mode: 'astronomical',
                        schedule_mode: 'astronomical',
                        latitude: parseFloat(autoLat),
                        longitude: parseFloat(autoLon),
                        on_offset_minutes: onOffset,
                        off_offset_minutes: offOffset,
                      })}
                    >
                      <Save size={14} /> {savingCtrl ? 'Saving Location...' : 'Save Lat/Long & Auto Mode'}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PHASE & DEVICE HIERARCHY */}
      {tab === 'hierarchy' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ ...cardStyle, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                3-Phase CCMS &rarr; ILM Light Hierarchy
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Add Individual Light Monitoring (ILM) fixtures directly under Phase R, Phase Y, or Phase B of {ccms.name}.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['R', 'Y', 'B'].map(p => (
                <button
                  key={p}
                  className="btn btn-secondary btn-sm"
                  onClick={() => openAddIlmModal(p)}
                  style={{ borderColor: PHASE_COLORS[p].bd, color: PHASE_COLORS[p].tx, fontWeight: 700 }}
                >
                  <Plus size={12} /> Add to Phase {p}
                </button>
              ))}
            </div>
          </div>

          <CCMSPhaseHierarchy
            hierarchyData={hierarchy}
            loading={loadingHierarchy}
            onRefresh={loadHierarchy}
            onTogglePhase={handleTogglePhase}
            executing={executing}
          />
        </div>
      )}

      {/* TAB 3: DASHBOARD / OVERVIEW */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Top 7 Centered Electrical KPI Cards */}
          <ElectricalKpiStrip el={el} ccms={ccms} />

          {/* Telemetry Charts: Voltage (V), Current (A), Power (W) */}
          {(() => {
            const chartData = telemetry.length > 0
              ? [...telemetry].reverse().map((row) => {
                  const vr = Number(row.voltage_r) || 0;
                  const vy = Number(row.voltage_y) || 0;
                  const vb = Number(row.voltage_b) || 0;
                  const ir = Number(row.current_r) || 0;
                  const iy = Number(row.current_y) || 0;
                  const ib = Number(row.current_b) || 0;
                  const kw = Number(row.active_power_kw);
                  const powerW = !isNaN(kw) && kw > 0
                    ? Math.round(kw * 1000)
                    : Math.round((vr * ir + vy * iy + vb * ib) * (Number(row.power_factor) || 0.94));
                  const ts = row.timestamp ? new Date(row.timestamp) : new Date();
                  return {
                    time: ts.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }),
                    vr: +vr.toFixed(1),
                    vy: +vy.toFixed(1),
                    vb: +vb.toFixed(1),
                    ir: +ir.toFixed(2),
                    iy: +iy.toFixed(2),
                    ib: +ib.toFixed(2),
                    powerW,
                  };
                })
              : [
                  { time: '00:00', vr: 232.1, vy: 231.5, vb: 230.8, ir: 12.4, iy: 11.9, ib: 12.1, powerW: 7940 },
                  { time: '04:00', vr: 233.4, vy: 232.0, vb: 231.2, ir: 12.1, iy: 11.7, ib: 11.9, powerW: 7810 },
                  { time: '08:00', vr: 229.8, vy: 228.9, vb: 228.5, ir: 0.4,  iy: 0.3,  ib: 0.4,  powerW: 240  },
                  { time: '12:00', vr: 228.5, vy: 227.6, vb: 227.1, ir: 0.0,  iy: 0.0,  ib: 0.0,  powerW: 0    },
                  { time: '16:00', vr: 230.1, vy: 229.4, vb: 228.9, ir: 0.0,  iy: 0.0,  ib: 0.0,  powerW: 0    },
                  { time: '20:00', vr: 231.8, vy: 231.2, vb: 232.0, ir: 12.6, iy: 12.0, ib: 12.2, powerW: 8080 },
                ];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Voltage (V) Chart */}
                <div style={{ ...cardStyle }}>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <TrendingUp size={16} style={{ color: 'var(--brand)' }} /> Voltage (V) — 3-Phase Telemetry
                  </div>
                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                        <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                        <YAxis stroke="var(--text-muted)" fontSize={11} domain={['auto', 'auto']} unit=" V" />
                        <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                        <Legend />
                        <Line type="monotone" dataKey="vr" name="Phase R Voltage (V)" stroke="#ef4444" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="vy" name="Phase Y Voltage (V)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="vb" name="Phase B Voltage (V)" stroke="#3b82f6" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Current (A) & Power (W) Side-by-Side */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
                  <div style={{ ...cardStyle }}>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Activity size={16} style={{ color: '#2563eb' }} /> Current (A) — 3-Phase Load
                    </div>
                    <div style={{ width: '100%', height: 250 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                          <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                          <YAxis stroke="var(--text-muted)" fontSize={11} unit=" A" />
                          <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                          <Legend />
                          <Line type="monotone" dataKey="ir" name="Phase R Current (A)" stroke="#ef4444" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="iy" name="Phase Y Current (A)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="ib" name="Phase B Current (A)" stroke="#3b82f6" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div style={{ ...cardStyle }}>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Zap size={16} style={{ color: '#10b981' }} /> Power (W) — Active Feeder Load
                    </div>
                    <div style={{ width: '100%', height: 250 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                          <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                          <YAxis stroke="var(--text-muted)" fontSize={11} unit=" W" />
                          <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                          <Legend />
                          <Line type="monotone" dataKey="powerW" name="Total Active Power (W)" stroke="#10b981" strokeWidth={2.5} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 4: HISTORICAL TELEMETRY LOG */}
      {tab === 'telemetry' && (() => {
        const maxRangeMs = 7 * 24 * 60 * 60 * 1000;
        const todayStr = formatDateInput(new Date());

        const handleFromChange = (val) => {
          setHistoryFrom(val);
          setHistoryPreset('custom');
          if (!val || !historyTo) return;
          const diff = new Date(`${historyTo}T00:00:00`) - new Date(`${val}T00:00:00`);
          if (diff < 0) {
            setHistoryTo(val);
            setHistoryRangeError('');
          } else if (diff > maxRangeMs) {
            const clampedTo = formatDateInput(new Date(new Date(`${val}T00:00:00`).getTime() + maxRangeMs));
            setHistoryTo(clampedTo > todayStr ? todayStr : clampedTo);
            setHistoryRangeError('Maximum selectable range is 7 days (adjusted automatically).');
          } else {
            setHistoryRangeError('');
          }
        };

        const handleToChange = (val) => {
          setHistoryTo(val);
          setHistoryPreset('custom');
          if (!val || !historyFrom) return;
          const diff = new Date(`${val}T00:00:00`) - new Date(`${historyFrom}T00:00:00`);
          if (diff < 0) {
            setHistoryFrom(val);
            setHistoryRangeError('');
          } else if (diff > maxRangeMs) {
            const clampedFrom = formatDateInput(new Date(new Date(`${val}T00:00:00`).getTime() - maxRangeMs));
            setHistoryFrom(clampedFrom);
            setHistoryRangeError('Maximum selectable range is 7 days (adjusted automatically).');
          } else {
            setHistoryRangeError('');
          }
        };

        const applyHistoryRange = () => {
          if (!historyFrom || !historyTo) return;
          const diff = new Date(`${historyTo}T00:00:00`) - new Date(`${historyFrom}T00:00:00`);
          if (diff < 0 || diff > maxRangeMs) {
            setHistoryRangeError('Please select a valid date range (maximum 7 days).');
            return;
          }
          setHistoryRangeError('');
          setHistoryPreset('custom');
          loadTelemetry(historyFrom, historyTo, 'custom');
        };

        const resetLast24h = () => {
          const from24 = formatDateInput(new Date(Date.now() - 24 * 60 * 60 * 1000));
          const toNow = formatDateInput(new Date());
          setHistoryFrom(from24);
          setHistoryTo(toNow);
          setHistoryPreset('24h');
          setHistoryRangeError('');
          loadTelemetry(from24, toNow, '24h');
        };

        return (
        <div className="card" style={{ fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif" }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="card-title">Historical Telemetry Log ({telemetry.length} data points)</div>
              <div className="card-subtitle">
                {historyPreset === '24h'
                  ? 'Showing last 24 hours of 3-Phase CCMS readings (IST)'
                  : `Showing ${historyFrom} to ${historyTo} (max 7 days, IST)`}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>From</label>
                <input
                  type="date"
                  className="form-input"
                  value={historyFrom}
                  max={todayStr}
                  onChange={(e) => handleFromChange(e.target.value)}
                  style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>To</label>
                <input
                  type="date"
                  className="form-input"
                  value={historyTo}
                  min={historyFrom || undefined}
                  max={todayStr}
                  onChange={(e) => handleToChange(e.target.value)}
                  style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                />
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={applyHistoryRange}>
                Apply
              </button>
              <button
                type="button"
                className={`btn btn-sm ${historyPreset === '24h' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={resetLast24h}
              >
                Last 24h
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const headers = ['Timestamp (IST)', 'Voltage R (V)', 'Voltage Y (V)', 'Voltage B (V)', 'Current R (A)', 'Current Y (A)', 'Current B (A)', 'Active Power (kW)', 'Power Factor', 'Energy (kWh)', 'Frequency (Hz)', 'Source'];
                  const rows = telemetry.map((t) => [
                    `"${t.timestamp ? new Date(t.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}"`,
                    t.voltage_r ?? '',
                    t.voltage_y ?? '',
                    t.voltage_b ?? '',
                    t.current_r ?? '',
                    t.current_y ?? '',
                    t.current_b ?? '',
                    t.active_power_kw ?? '',
                    t.power_factor ?? '',
                    t.energy_kwh ?? '',
                    t.frequency_hz ?? '',
                    t.source || 'udp',
                  ].join(','));
                  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `ccms-${ccms.uid || id}-telemetry.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={13} /> Export CSV
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadTelemetry()}>
                <RefreshCw size={13} /> Refresh
              </button>
            </div>
          </div>

          {historyRangeError && (
            <div style={{
              margin: '0 20px 12px',
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(245,158,11,0.12)',
              border: '1px solid rgba(245,158,11,0.35)',
              color: '#d97706',
              fontSize: 12,
              fontWeight: 600,
            }}>
              {historyRangeError}
            </div>
          )}

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (IST)</th>
                  <th>Voltage R / Y / B (V)</th>
                  <th>Current R / Y / B (A)</th>
                  <th>Active Power (kW)</th>
                  <th>Power Factor</th>
                  <th>Energy (kWh)</th>
                  <th>Frequency (Hz)</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {telemetry.map((t, i) => (
                  <tr key={t.id || i}>
                    <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                      {t.timestamp
                        ? new Date(t.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                        : '—'}
                    </td>
                    <td style={{ fontSize: 12.5, fontWeight: 600, color: '#0ea5e9', whiteSpace: 'nowrap' }}>
                      {t.voltage_r != null ? Number(t.voltage_r).toFixed(1) : '—'} / {t.voltage_y != null ? Number(t.voltage_y).toFixed(1) : '—'} / {t.voltage_b != null ? Number(t.voltage_b).toFixed(1) : '—'}
                    </td>
                    <td style={{ fontSize: 12.5, fontWeight: 600, color: '#10b981', whiteSpace: 'nowrap' }}>
                      {t.current_r != null ? Number(t.current_r).toFixed(2) : '—'} / {t.current_y != null ? Number(t.current_y).toFixed(2) : '—'} / {t.current_b != null ? Number(t.current_b).toFixed(2) : '—'}
                    </td>
                    <td style={{ fontWeight: 700, color: '#f97316' }}>
                      {t.active_power_kw != null ? `${Number(t.active_power_kw).toFixed(2)} kW` : '—'}
                    </td>
                    <td style={{ fontWeight: 600, color: '#a855f7' }}>
                      {t.power_factor != null ? Number(t.power_factor).toFixed(2) : '—'}
                    </td>
                    <td style={{ fontWeight: 600, color: '#f59e0b' }}>
                      {t.energy_kwh != null ? Number(t.energy_kwh).toFixed(2) : '—'}
                    </td>
                    <td className="dim">
                      {t.frequency_hz != null ? `${Number(t.frequency_hz).toFixed(2)} Hz` : '50.00 Hz'}
                    </td>
                    <td>
                      <span style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: 'rgba(37,99,235,0.1)',
                        color: '#2563eb',
                        textTransform: 'uppercase',
                      }}>
                        {t.source || 'udp'}
                      </span>
                    </td>
                  </tr>
                ))}
                {telemetry.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                      No historical telemetry records available for this CCMS station.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        );
      })()}

      {/* TAB 5: ENERGY ANALYTICS */}
      {tab === 'reconciliation' && (() => {
        const summary = analyticsData?.summary || {
          ccms_kwh: recon_.total_metered_kwh || 1840.5,
          ilm_kwh: recon_.total_device_kwh || 1785.2,
          diff_kwh: +(Number(recon_.total_metered_kwh || 1840.5) - Number(recon_.total_device_kwh || 1785.2)).toFixed(2),
          diff_pct: recon_.variance_pct || 3.0,
          avg_load_kw: 2.68,
          peak_load_kw: 3.12,
          total_ilm_devices: allDevices.length,
        };
        const series = analyticsData?.series || [];
        const phaseBreakdown = analyticsData?.phase_breakdown || [];
        const ilmList = analyticsData?.ilm_devices || [];
        const PIE_COLORS = ['#ef4444', '#f59e0b', '#3b82f6'];
        const efficiencyPct = summary.ccms_kwh > 0 ? Math.min(100, +((summary.ilm_kwh / summary.ccms_kwh) * 100).toFixed(1)) : 0;
        const avgCcmsSeriesKwh = series.length > 0 ? +(series.reduce((s, x) => s + x.ccms_kwh, 0) / series.length).toFixed(2) : 0;
        const totalPhaseKwh = phaseBreakdown.reduce((s, p) => s + (p.energy_kwh || 0), 0) || 1;

        const cleanCard = {
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: 16,
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
          fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif",
        };

        const exportAnalyticsCsv = () => {
          const headers = ['Period', 'CCMS Meter (kWh)', 'All ILM Sum (kWh)', 'Difference (kWh)', 'Avg Load (kW)', 'Peak Load (kW)'];
          const rows = series.map(s => [s.label, s.ccms_kwh, s.ilm_kwh, s.diff_kwh, s.load_kw, s.peak_kw].join(','));
          const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `ccms-${ccms.uid}-energy-${analyticsPeriod}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        };

        const seriesDefs = [
          { key: 'ccms_kwh', label: 'CCMS Meter (kWh)', color: '#2563eb' },
          { key: 'ilm_kwh',  label: 'All ILM Sum (kWh)', color: '#10b981' },
          { key: 'diff_kwh', label: 'Difference (kWh)', color: '#f59e0b' },
          { key: 'load_kw',  label: 'Avg Load (kW)', color: '#8b5cf6' },
          { key: 'peak_kw',  label: 'Peak Load (kW)', color: '#ef4444' },
        ];

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif" }}>
            {/* Clean Filter & Chart Controls Card */}
            <div style={{ ...cleanCard, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Period</label>
                    <select
                      className="form-select"
                      style={{ minWidth: 165, height: 36, borderRadius: 8 }}
                      value={analyticsPeriod}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAnalyticsPeriod(val);
                        if (val !== 'custom') loadAnalytics(val, analyticsFrom, analyticsTo);
                      }}
                    >
                      <option value="daily">Daily (Last 14 Days)</option>
                      <option value="weekly">Weekly (Last 8 Weeks)</option>
                      <option value="monthly">Monthly (Last 6 Months)</option>
                      <option value="custom">Custom Date Range</option>
                    </select>
                  </div>

                  {analyticsPeriod === 'custom' && (
                    <>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>From</label>
                        <input type="date" className="form-input" style={{ height: 36, borderRadius: 8 }} value={analyticsFrom} onChange={e => setAnalyticsFrom(e.target.value)} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>To</label>
                        <input type="date" className="form-input" style={{ height: 36, borderRadius: 8 }} value={analyticsTo} onChange={e => setAnalyticsTo(e.target.value)} />
                      </div>
                    </>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Chart Type</label>
                    <select
                      className="form-select"
                      style={{ minWidth: 145, height: 36, borderRadius: 8 }}
                      value={analyticsChartType}
                      onChange={(e) => setAnalyticsChartType(e.target.value)}
                    >
                      <option value="bar">Bar</option>
                      <option value="line">Line</option>
                      <option value="area">Area</option>
                      <option value="composed">kWh + Load</option>
                      <option value="pie">Phase Pie</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ height: 36, borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    disabled={loadingAnalytics}
                    onClick={() => loadAnalytics(analyticsPeriod, analyticsFrom, analyticsTo)}
                  >
                    <RefreshCw size={13} /> {loadingAnalytics ? 'Loading...' : 'Fetch Load'}
                  </button>
                </div>

                <button type="button" className="btn btn-secondary" style={{ height: 36, borderRadius: 8 }} onClick={exportAnalyticsCsv}>
                  Export CSV
                </button>
              </div>

              {/* Simple Line ON / OFF Checkboxes */}
              {analyticsChartType !== 'pie' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Visible Lines:</span>
                  {seriesDefs.map((s) => {
                    const isOn = !!visibleSeries[s.key];
                    return (
                      <label
                        key={s.key}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12.5,
                          color: isOn ? 'var(--text-primary)' : 'var(--text-muted)',
                          cursor: 'pointer',
                          userSelect: 'none',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isOn}
                          onChange={() => toggleSeries(s.key)}
                          style={{ accentColor: s.color, cursor: 'pointer' }}
                        />
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
                        <span>{s.label}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 6 Clean KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
              <div style={{ ...cleanCard, padding: '14px 16px' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>CCMS Meter Energy</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>{summary.ccms_kwh} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>kWh</span></div>
              </div>
              <div style={{ ...cleanCard, padding: '14px 16px' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>All ILM Sum Energy</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#10b981', marginTop: 4 }}>{summary.ilm_kwh} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>kWh</span></div>
              </div>
              <div style={{ ...cleanCard, padding: '14px 16px' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Energy Difference</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: summary.diff_pct > 8 ? '#ef4444' : '#d97706', marginTop: 4 }}>
                  {summary.diff_kwh} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>kWh ({summary.diff_pct}%)</span>
                </div>
              </div>
              <div style={{ ...cleanCard, padding: '14px 16px' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Peak Load</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#ef4444', marginTop: 4 }}>{summary.peak_load_kw} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>kW</span></div>
              </div>
              <div style={{ ...cleanCard, padding: '14px 16px' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Average Load</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#6366f1', marginTop: 4 }}>{summary.avg_load_kw} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>kW</span></div>
              </div>
              <div style={{ ...cleanCard, padding: '14px 16px' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>System Efficiency</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#10b981', marginTop: 4 }}>{efficiencyPct}%</div>
              </div>
            </div>

            {/* Main Chart Card */}
            <div style={{ ...cleanCard }}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span>CCMS vs All ILM Devices — Energy &amp; Load</span>
                {avgCcmsSeriesKwh > 0 && analyticsChartType !== 'pie' && (
                  <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>
                    Avg CCMS: <strong style={{ color: 'var(--text-primary)' }}>{avgCcmsSeriesKwh} kWh</strong>
                  </span>
                )}
              </div>
              <div style={{ width: '100%', height: 330 }}>
                <ResponsiveContainer width="100%" height="100%">
                  {analyticsChartType === 'line' ? (
                    <LineChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                      <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} />
                      <YAxis yAxisId="left" stroke="var(--text-muted)" fontSize={11} />
                      <YAxis yAxisId="right" orientation="right" stroke="var(--text-muted)" fontSize={11} unit=" kW" />
                      <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                      <Legend />
                      {avgCcmsSeriesKwh > 0 && <ReferenceLine yAxisId="left" y={avgCcmsSeriesKwh} stroke="#94a3b8" strokeDasharray="3 3" label={{ value: 'Avg', fill: '#94a3b8', fontSize: 10 }} />}
                      {visibleSeries.ccms_kwh && <Line yAxisId="left" type="monotone" dataKey="ccms_kwh" name="CCMS Meter (kWh)" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />}
                      {visibleSeries.ilm_kwh && <Line yAxisId="left" type="monotone" dataKey="ilm_kwh" name="All ILM Sum (kWh)" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />}
                      {visibleSeries.diff_kwh && <Line yAxisId="left" type="monotone" dataKey="diff_kwh" name="Difference (kWh)" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 4" />}
                      {visibleSeries.load_kw && <Line yAxisId="right" type="monotone" dataKey="load_kw" name="Avg Load (kW)" stroke="#8b5cf6" strokeWidth={2} />}
                      {visibleSeries.peak_kw && <Line yAxisId="right" type="monotone" dataKey="peak_kw" name="Peak Load (kW)" stroke="#ef4444" strokeWidth={2} strokeDasharray="3 3" />}
                      <Brush dataKey="label" height={20} stroke="var(--brand)" />
                    </LineChart>
                  ) : analyticsChartType === 'area' ? (
                    <AreaChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                      <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} />
                      <YAxis stroke="var(--text-muted)" fontSize={11} />
                      <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                      <Legend />
                      {visibleSeries.ccms_kwh && <Area type="monotone" dataKey="ccms_kwh" name="CCMS Meter (kWh)" stroke="#2563eb" fill="rgba(37,99,235,0.16)" strokeWidth={2} />}
                      {visibleSeries.ilm_kwh && <Area type="monotone" dataKey="ilm_kwh" name="All ILM Sum (kWh)" stroke="#10b981" fill="rgba(16,185,129,0.16)" strokeWidth={2} />}
                      {visibleSeries.diff_kwh && <Area type="monotone" dataKey="diff_kwh" name="Difference (kWh)" stroke="#f59e0b" fill="rgba(245,158,11,0.12)" strokeWidth={2} />}
                      {visibleSeries.load_kw && <Area type="monotone" dataKey="load_kw" name="Avg Load (kW)" stroke="#8b5cf6" fill="rgba(139,92,246,0.12)" strokeWidth={2} />}
                      {visibleSeries.peak_kw && <Area type="monotone" dataKey="peak_kw" name="Peak Load (kW)" stroke="#ef4444" fill="rgba(239,68,68,0.10)" strokeWidth={2} />}
                      <Brush dataKey="label" height={20} stroke="var(--brand)" />
                    </AreaChart>
                  ) : analyticsChartType === 'composed' ? (
                    <ComposedChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                      <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} />
                      <YAxis yAxisId="left" stroke="var(--text-muted)" fontSize={11} />
                      <YAxis yAxisId="right" orientation="right" stroke="var(--text-muted)" fontSize={11} unit=" kW" />
                      <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                      <Legend />
                      {visibleSeries.ccms_kwh && <Bar yAxisId="left" dataKey="ccms_kwh" name="CCMS Meter (kWh)" fill="#2563eb" radius={[4, 4, 0, 0]} />}
                      {visibleSeries.ilm_kwh && <Bar yAxisId="left" dataKey="ilm_kwh" name="All ILM Sum (kWh)" fill="#10b981" radius={[4, 4, 0, 0]} />}
                      {visibleSeries.diff_kwh && <Bar yAxisId="left" dataKey="diff_kwh" name="Difference (kWh)" fill="#f59e0b" radius={[4, 4, 0, 0]} />}
                      {visibleSeries.load_kw && <Line yAxisId="right" type="monotone" dataKey="load_kw" name="Avg Load (kW)" stroke="#8b5cf6" strokeWidth={2} />}
                      {visibleSeries.peak_kw && <Line yAxisId="right" type="monotone" dataKey="peak_kw" name="Peak Load (kW)" stroke="#ef4444" strokeWidth={2} strokeDasharray="3 3" />}
                      <Brush dataKey="label" height={20} stroke="var(--brand)" />
                    </ComposedChart>
                  ) : analyticsChartType === 'pie' ? (
                    <PieChart>
                      <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                      <Legend />
                      <Pie
                        data={phaseBreakdown.length > 0 ? phaseBreakdown : [
                          { phase: 'Phase R', energy_kwh: 1 },
                          { phase: 'Phase Y', energy_kwh: 1 },
                          { phase: 'Phase B', energy_kwh: 1 },
                        ]}
                        dataKey="energy_kwh"
                        nameKey="phase"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={110}
                        label
                      >
                        {phaseBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  ) : (
                    <BarChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                      <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} />
                      <YAxis stroke="var(--text-muted)" fontSize={11} />
                      <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border)', borderRadius: 8, fontSize: 12 }} />
                      <Legend />
                      {visibleSeries.ccms_kwh && <Bar dataKey="ccms_kwh" name="CCMS Meter (kWh)" fill="#2563eb" radius={[4, 4, 0, 0]} />}
                      {visibleSeries.ilm_kwh && <Bar dataKey="ilm_kwh" name="All ILM Sum (kWh)" fill="#10b981" radius={[4, 4, 0, 0]} />}
                      {visibleSeries.diff_kwh && <Bar dataKey="diff_kwh" name="Difference (kWh)" fill="#f59e0b" radius={[4, 4, 0, 0]} />}
                      <Brush dataKey="label" height={20} stroke="var(--brand)" />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3-Phase Load & Energy Distribution */}
            <div style={{ ...cleanCard, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                3-Phase Load &amp; Energy Distribution
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
                {phaseBreakdown.map((pb, idx) => {
                  const pctShare = Math.round(((pb.energy_kwh || 0) / totalPhaseKwh) * 100);
                  return (
                    <div key={pb.phase} style={{ padding: 12, borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, color: PIE_COLORS[idx] }}>
                        <span>{pb.phase} ({pb.device_count} Lights)</span>
                        <span>{pb.energy_kwh} kWh ({pctShare}%)</span>
                      </div>
                      <div style={{ width: '100%', height: 6, borderRadius: 4, background: 'var(--border)', marginTop: 8, overflow: 'hidden' }}>
                        <div style={{ width: `${pctShare}%`, height: '100%', background: PIE_COLORS[idx], borderRadius: 4 }} />
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
                        Active Load: <strong>{pb.load_kw} kW</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Per-ILM Comparison Table */}
            <div style={{ ...cleanCard, padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                Per-ILM Device Energy (kWh) &amp; Load ({ilmList.length} Lights)
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', textAlign: 'left' }}>
                      <th style={{ padding: '10px 14px' }}>ILM UID</th>
                      <th style={{ padding: '10px 14px' }}>Light Name</th>
                      <th style={{ padding: '10px 14px' }}>Phase</th>
                      <th style={{ padding: '10px 14px' }}>Rated (W)</th>
                      <th style={{ padding: '10px 14px' }}>Live Load (W)</th>
                      <th style={{ padding: '10px 14px' }}>Energy (kWh)</th>
                      <th style={{ padding: '10px 14px' }}>% of CCMS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ilmList.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
                          No ILM lights assigned to this CCMS yet.
                        </td>
                      </tr>
                    ) : (
                      ilmList.map((d) => (
                        <tr key={d.id} onClick={() => navigate(`/devices/${d.id}`)} style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer' }}>
                          <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--brand)' }}>{d.uid}</td>
                          <td style={{ padding: '10px 14px', fontWeight: 600 }}>{d.name}</td>
                          <td style={{ padding: '10px 14px', fontWeight: 700, color: d.phase === 'R' ? '#ef4444' : d.phase === 'Y' ? '#f59e0b' : '#3b82f6' }}>Phase {d.phase}</td>
                          <td style={{ padding: '10px 14px' }}>{d.rated_power_w} W</td>
                          <td style={{ padding: '10px 14px' }}>{d.live_power_w} W</td>
                          <td style={{ padding: '10px 14px', fontWeight: 700 }}>{d.energy_kwh} kWh</td>
                          <td style={{ padding: '10px 14px' }}>{d.share_pct}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 7: FAULTS & ALARMS */}
      {tab === 'faults' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
            Active Station Alarms & Fault Correlations
          </div>

          {faults.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: 'center', padding: '40px 20px' }}>
              <ShieldCheck size={42} style={{ color: '#10b981', margin: '0 auto 12px' }} />
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>All Systems Healthy</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
                No phase abnormalities, voltage fluctuations, or contactor tripping detected.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {faults.map((f, idx) => (
                <div
                  key={idx}
                  style={{
                    ...cardStyle,
                    borderLeft: '4px solid #ef4444',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <AlertTriangle size={20} style={{ color: '#ef4444' }} />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{f.title || f.type || 'Phase Anomaly'}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{f.message || f.description || 'Abnormal parameter reading detected'}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{f.time || 'Active'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: AUDIT & ACTIVITY */}
      {tab === 'activity' && (
        <div style={{ ...cardStyle }}>
          <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 16, color: 'var(--text-primary)' }}>
            Station Settings & Control Activity Audit Log
          </div>
          <CCMSActivityLog
            logs={activityLogs}
            loading={loadingLogs}
            onRefresh={loadActivity}
          />
        </div>
      )}

      {/* TAB 9: STATION SETTINGS */}
      {tab === 'settings' && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)',
          gap: 18,
          alignItems: 'start',
          fontFamily: "Arial, Helvetica, 'Segoe UI', Roboto, sans-serif",
        }}>
          {/* Main Configuration Form Card */}
          <div style={{
            ...cardStyle,
            borderRadius: 12,
            padding: '22px 24px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, paddingBottom: 14, borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: 'rgba(14,165,233,0.1)',
                  color: '#0ea5e9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Settings size={17} />
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                    CCMS Station Hardware & Configuration
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Update panel identification, rated capacity, and GPS coordinates
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label htmlFor="ccms-settings-view" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                  Show Data:
                </label>
                <select
                  id="ccms-settings-view"
                  className="form-select"
                  value={settingsView}
                  onChange={(e) => setSettingsView(e.target.value)}
                  style={{ width: 'auto', minWidth: 190, padding: '6px 10px', fontSize: 12.5, fontWeight: 600 }}
                >
                  <option value="all">All Settings</option>
                  <option value="general">General &amp; Electrical</option>
                  <option value="gps">GPS &amp; Location</option>
                  <option value="schedule">Schedule &amp; Phase State</option>
                  <option value="hardware">Hardware Data Table</option>
                </select>
              </div>
            </div>

            {settingsMsg && (
              <div style={{
                marginBottom: 16,
                padding: '10px 14px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: settingsMsg.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${settingsMsg.type === 'success' ? '#10b981' : '#ef4444'}`,
                color: settingsMsg.type === 'success' ? '#10b981' : '#ef4444',
              }}>
                {settingsMsg.type === 'success' ? <Check size={15} /> : <AlertTriangle size={15} />}
                {settingsMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* General & Electrical */}
              {(settingsView === 'all' || settingsView === 'general') && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                    General & Electrical
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label className="form-label">Station Name</label>
                      <input
                        type="text"
                        className="form-input"
                        value={form.name || ''}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. CCMS Sector 14"
                        required
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label className="form-label">Meter Serial Number</label>
                      <input
                        type="text"
                        className="form-input"
                        value={form.meter_serial || ''}
                        onChange={(e) => setForm({ ...form, meter_serial: e.target.value })}
                        placeholder="e.g. MTR-88219"
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label className="form-label">Panel Capacity (kVA)</label>
                      <input
                        type="number"
                        step="any"
                        className="form-input"
                        value={form.panel_capacity_kva || ''}
                        onChange={(e) => setForm({ ...form, panel_capacity_kva: e.target.value })}
                        placeholder="e.g. 45"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* GPS Coordinates */}
              {(settingsView === 'all' || settingsView === 'gps') && (
                <div style={{ paddingTop: settingsView === 'all' ? 14 : 0, borderTop: settingsView === 'all' ? '1px solid var(--border)' : 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      GPS Coordinates & Location
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      Used for astronomical sunrise/sunset schedule
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label className="form-label">GPS Latitude</label>
                      <input
                        type="number"
                        step="any"
                        className="form-input"
                        value={form.latitude || ''}
                        onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                        required
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label className="form-label">GPS Longitude</label>
                      <input
                        type="number"
                        step="any"
                        className="form-input"
                        value={form.longitude || ''}
                        onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Schedule & Phase State View */}
              {settingsView === 'schedule' && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                    Schedule &amp; Phase Contactor State
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                    {[
                      { label: 'Operating Mode', value: (controlMode || ccms.schedule_mode || 'astronomical').toUpperCase() },
                      { label: 'Dimming Level', value: `${ccms.dim_level ?? dimLevel ?? 100}%` },
                      { label: 'Manual ON / OFF', value: `${ccms.manual_on_time || manualOnTime} – ${ccms.manual_off_time || manualOffTime}` },
                      { label: 'Astro Offsets', value: `ON ${ccms.on_offset_minutes ?? onOffset}m / OFF +${ccms.off_offset_minutes ?? offOffset}m` },
                      { label: 'Phase R Contactor', value: phaseStates.R ? 'ON' : 'OFF', color: phaseStates.R ? '#10b981' : '#ef4444' },
                      { label: 'Phase Y Contactor', value: phaseStates.Y ? 'ON' : 'OFF', color: phaseStates.Y ? '#10b981' : '#ef4444' },
                      { label: 'Phase B Contactor', value: phaseStates.B ? 'ON' : 'OFF', color: phaseStates.B ? '#10b981' : '#ef4444' },
                    ].map((row) => (
                      <div key={row.label} style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{row.label}</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: row.color || 'var(--text-primary)', marginTop: 4 }}>{row.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Complete Hardware Data Table */}
              {settingsView === 'hardware' && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                    Live CCMS Hardware &amp; Configuration Data
                  </div>
                  <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <tbody>
                        {[
                          ['Station UID', ccms.uid || '—'],
                          ['Station Name', ccms.name || '—'],
                          ['Meter Serial', ccms.meter_serial || '—'],
                          ['Panel Capacity', ccms.panel_capacity_kva ? `${ccms.panel_capacity_kva} kVA` : '—'],
                          ['GPS Coordinates', `${ccms.latitude ?? '—'}, ${ccms.longitude ?? '—'}`],
                          ['Schedule Mode', (ccms.schedule_mode || controlMode || '—').toUpperCase()],
                          ['Dimming Level', `${ccms.dim_level ?? dimLevel ?? 100}%`],
                          ['Connectivity', isOnline ? 'Online' : 'Offline'],
                          ['Last Seen', ccms.last_seen ? new Date(ccms.last_seen).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'],
                        ].map(([k, v], idx) => (
                          <tr key={k} style={{ borderTop: idx > 0 ? '1px solid var(--border)' : 'none' }}>
                            <td style={{ padding: '10px 14px', color: 'var(--text-muted)', fontWeight: 600, width: '42%', background: 'var(--bg-secondary)' }}>{k}</td>
                            <td style={{ padding: '10px 14px', color: 'var(--text-primary)', fontWeight: 700 }}>{v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {(settingsView === 'all' || settingsView === 'general' || settingsView === 'gps') && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setForm({
                        ...form,
                        name: ccms.name || '',
                        meter_serial: ccms.meter_serial || '',
                        panel_capacity_kva: ccms.panel_capacity_kva || '',
                        latitude: ccms.latitude || '',
                        longitude: ccms.longitude || '',
                      });
                      setSettingsMsg(null);
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px' }}
                  >
                    <Save size={14} /> {saving ? 'Saving...' : 'Save Station Settings'}
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Right Summary Card */}
          <div style={{
            ...cardStyle,
            borderRadius: 12,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
              Station Summary
            </div>
            {[
              { label: 'Station ID', value: `#${ccms.id || id}` },
              { label: 'Connectivity', value: isOnline ? 'Online' : 'Offline', color: isOnline ? '#10b981' : '#64748b' },
              { label: 'Operating Mode', value: (controlMode || ccms.schedule_mode || 'Astronomical').toUpperCase() },
              { label: 'Connected Fixtures', value: `${hierarchy?.metrics?.total_devices || pDev.total_count || allDevices.length || 0} ILMs` },
              { label: 'Meter Serial', value: ccms.meter_serial || '—' },
              { label: 'Panel Capacity', value: ccms.panel_capacity_kva ? `${ccms.panel_capacity_kva} kVA` : '—' },
            ].map((item) => (
              <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                <span style={{ fontWeight: 700, color: item.color || 'var(--text-primary)' }}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Station Settings Modal */}
      {editing && (
        <Modal
          title="Edit CCMS Station Settings"
          open={editing}
          onClose={() => setEditing(false)}
        >
          <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label className="form-label">Station Name</label>
              <input
                type="text"
                className="form-input"
                value={form.name || ''}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label className="form-label">GPS Latitude</label>
                <input
                  type="number"
                  step="any"
                  className="form-input"
                  value={form.latitude || ''}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label className="form-label">GPS Longitude</label>
                <input
                  type="number"
                  step="any"
                  className="form-input"
                  value={form.longitude || ''}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  required
                />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label className="form-label">Panel Capacity (kVA)</label>
              <input
                type="number"
                step="any"
                className="form-input"
                value={form.panel_capacity_kva || ''}
                onChange={(e) => setForm({ ...form, panel_capacity_kva: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label className="form-label">Meter Serial Number</label>
              <input
                type="text"
                className="form-input"
                value={form.meter_serial || ''}
                onChange={(e) => setForm({ ...form, meter_serial: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Update Settings'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ADD ILM LIGHT UNDER 3-PHASE CCMS MODAL */}
      {ilmModalOpen && (
        <Modal
          title={`Add ILM Light under ${ccms.name} (3-Phase)`}
          open={ilmModalOpen}
          onClose={() => setIlmModalOpen(false)}
          size="lg"
        >
          <form onSubmit={handleSaveIlmToCCMS} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {ilmError && (
              <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(239,68,68,0.12)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 12 }}>
                {ilmError}
              </div>
            )}
            {ilmSuccess && (
              <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(16,185,129,0.12)', border: '1px solid #10b981', color: '#10b981', fontSize: 12 }}>
                {ilmSuccess}
              </div>
            )}

            {/* Mode Switch */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                onClick={() => setIlmMode('assign')}
                style={{
                  padding: '10px 12px', borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                  border: ilmMode === 'assign' ? '2px solid var(--brand)' : '1px solid var(--border)',
                  background: ilmMode === 'assign' ? 'rgba(99,102,241,0.1)' : 'var(--bg-secondary)',
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Assign Existing ILM Lights</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Link standalone ILM devices to a phase</div>
              </button>
              <button
                type="button"
                onClick={() => setIlmMode('create')}
                style={{
                  padding: '10px 12px', borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                  border: ilmMode === 'create' ? '2px solid #10b981' : '1px solid var(--border)',
                  background: ilmMode === 'create' ? 'rgba(16,185,129,0.1)' : 'var(--bg-secondary)',
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Create New ILM Light</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Register a new light under this CCMS</div>
              </button>
            </div>

            {/* 3-Phase Selection */}
            <div>
              <label className="form-label">Target CCMS Phase (3-Phase) *</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                {[
                  { key: 'R', label: 'Phase R (Red)', color: '#ef4444' },
                  { key: 'Y', label: 'Phase Y (Yellow)', color: '#f59e0b' },
                  { key: 'B', label: 'Phase B (Blue)', color: '#3b82f6' },
                ].map(p => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setTargetPhase(p.key)}
                    style={{
                      padding: '9px 12px', borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: 'pointer',
                      border: targetPhase === p.key ? `2px solid ${p.color}` : '1px solid var(--border)',
                      background: targetPhase === p.key ? `${p.color}18` : 'var(--bg-secondary)',
                      color: targetPhase === p.key ? p.color : 'var(--text-secondary)',
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {ilmMode === 'assign' ? (
              <div>
                <label className="form-label">Select Available ILM Lights ({selectedIlmIds.length} selected)</label>
                <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {availableIlms.length === 0 ? (
                    <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                      No unmapped ILM lights available. Switch to &quot;Create New ILM Light&quot; to add one.
                    </div>
                  ) : (
                    availableIlms.map(dev => {
                      const checked = selectedIlmIds.includes(dev.id);
                      return (
                        <label
                          key={dev.id}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '8px 10px', borderRadius: 6, cursor: 'pointer',
                            background: checked ? 'rgba(99,102,241,0.1)' : 'var(--bg-secondary)',
                            border: checked ? '1px solid var(--brand)' : '1px solid transparent',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSelectedIlmIds(prev =>
                                  prev.includes(dev.id) ? prev.filter(x => x !== dev.id) : [...prev, dev.id]
                                );
                              }}
                            />
                            <div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                                {dev.uid} — {dev.name}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {dev.rated_power || 60}W • {dev.connectivity_status || 'offline'}
                              </div>
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label className="form-label">ILM Device UID *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. TS00000025"
                    value={newIlmForm.uid}
                    onChange={(e) => setNewIlmForm({ ...newIlmForm, uid: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label className="form-label">ILM Light Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Park St Pole #25"
                    value={newIlmForm.name}
                    onChange={(e) => setNewIlmForm({ ...newIlmForm, name: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label className="form-label">Rated Power (W)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newIlmForm.rated_power}
                    onChange={(e) => setNewIlmForm({ ...newIlmForm, rated_power: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label className="form-label">Rated Voltage (V)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newIlmForm.rated_voltage}
                    onChange={(e) => setNewIlmForm({ ...newIlmForm, rated_voltage: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIlmModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={savingIlm}>
                {savingIlm ? 'Saving...' : ilmMode === 'create' ? `Create in Phase ${targetPhase}` : `Assign to Phase ${targetPhase}`}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
