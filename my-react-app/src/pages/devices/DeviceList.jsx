import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getDevices, createDevice, deleteDevice } from '../../api/device.api.js';
import { getCCMSList } from '../../api/ccms.api.js';
import { getCities, getZones, getWards, getStreets } from '../../api/organization.api.js';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDeleteModal from '../../components/common/ConfirmDeleteModal.jsx';
import {
  Search, RefreshCw, Plus, Globe, Building2, MapPin, Route,
  CheckCircle2, AlertTriangle, Layers, Network, Cpu, Zap,
  ChevronDown, ChevronRight, Lightbulb, Wifi, WifiOff,
  LayoutGrid, List, Folder, Server, Trash2
} from 'lucide-react';
import { timeAgo } from '../../utils/date.js';
import './DeviceList.css';

const columns = [
  { key: 'uid', label: 'UID', render: (v) => <span style={{ color: 'var(--brand)', fontWeight: 700 }}>{v}</span> },
  { key: 'name', label: 'Device Name' },
  {
    key: '_hierarchy',
    label: 'Device Type & Hierarchy',
    render: (_, r) => {
      const parentCcms = r.ccms || r.dcu?.ccms;
      if (parentCcms || r.dcu) {
        const phaseColor = r.phase === 'R' ? '#ef4444' : r.phase === 'Y' ? '#f59e0b' : '#3b82f6';
        return (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="badge badge-info" style={{ fontSize: 10, padding: '1px 5px', fontWeight: 700 }}>CCMS 3-PHASE</span>
              <span style={{ fontSize: 12, fontWeight: 600 }}>{parentCcms?.name || 'CCMS Feeder'}</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              ILM {r.phase && <span style={{ color: phaseColor, fontWeight: 700 }}>• Phase {r.phase}</span>}
            </div>
          </div>
        );
      }
      return (
        <div>
          <span className="badge" style={{ fontSize: 10, padding: '1px 5px', background: 'rgba(16, 185, 129, 0.16)', color: '#10b981', fontWeight: 700 }}>ILM</span>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{r.street?.name || 'Individual Light Monitoring'}</div>
        </div>
      );
    },
    sortable: false,
  },
  { key: 'connectivity_status', label: 'Conn.', render: (v) => <StatusBadge value={v} type="connectivity" /> },
  { key: 'light_status', label: 'Light', render: (v) => <StatusBadge value={v} type="light" /> },
  { key: '_voltage', label: 'Voltage', render: (_, r) => r.latestState?.voltage ? `${Number(r.latestState.voltage).toFixed(1)} V` : '0 V', sortable: false },
  { key: '_power', label: 'Power', render: (_, r) => r.latestState?.real_power ? `${Number(r.latestState.real_power).toFixed(1)} W` : `${r.rated_power || 60} W`, sortable: false },
  { key: 'last_seen', label: 'Last Seen', render: (v) => <span style={{ color: 'var(--text-secondary)' }}>{v ? timeAgo(v) : 'Never'}</span> },
  { key: 'health_status', label: 'Health', render: (v) => <StatusBadge value={v} type="health" /> },
];

const initialDeviceForm = {
  uid: '',
  name: '',
  serial_number: '',
  assignment_mode: 'ilm',
  ccms_id: '',
  phase: 'R',
  city_id: '',
  zone_id: '',
  ward_id: '',
  street_id: '',
  latitude: '22.5535',
  longitude: '88.3518',
  device_model: 'TLX-3000-KOL',
  rated_voltage: 230,
  rated_power: 60,
};

export default function DeviceList() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Left Tree Selection & Search
  const [treeSearch, setTreeSearch] = useState('');
  const [selection, setSelection] = useState({ type: 'all', ccmsId: null, phase: 'ALL' });
  const [treeExpanded, setTreeExpanded] = useState({
    root: true,
    normal: true,
    ccmsNet: true,
    ccms3p: true,
  });

  // Right Panel Tabs, Filters, View Mode
  const [rightTab, setRightTab] = useState('list'); // 'list' | 'ccms'
  const [phaseFilter, setPhaseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('');
  const [healthFilter, setHealthFilter] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'cards' | 'table'
  const [openPhases, setOpenPhases] = useState({ R: true, Y: false, B: false, ILM: true });

  // Add Device Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(initialDeviceForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Lookups
  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [streets, setStreets] = useState([]);
  const [ccmsList, setCcmsList] = useState([]);

  const fetchLookups = async () => {
    try {
      const [c, z, w, s, ccmsRes] = await Promise.all([
        getCities(), getZones(), getWards(), getStreets(), getCCMSList()
      ]);
      setCities(c.data || []);
      setZones(z.data || []);
      setWards(w.data || []);
      setStreets(s.data || []);
      setCcmsList(ccmsRes.data || []);
    } catch {}
  };

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const res = await getDevices({ page: 1, limit: 500 });
      setData(res.data.data || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    fetchLookups();
    fetchDevices();
  }, []);

  useEffect(() => {
    const h = searchParams.get('hierarchy');
    if (h === 'normal') setSelection({ type: 'normal', ccmsId: null, phase: 'ALL' });
    else if (h === 'ccms') setSelection({ type: 'ccmsNet', ccmsId: null, phase: 'ALL' });
  }, [searchParams]);

  // Global KPI Counts
  const totalCount = data.length;
  const normalDevices = useMemo(() => data.filter(d => !d.ccms_id && !d.dcu_id), [data]);
  const ccmsDevices = useMemo(() => data.filter(d => !!d.ccms_id || !!d.dcu_id), [data]);
  const onlineCount = useMemo(() => data.filter(d => d.connectivity_status === 'online').length, [data]);
  const offlineCount = useMemo(() => data.filter(d => d.connectivity_status !== 'online').length, [data]);
  const faultCount = useMemo(() => data.filter(d => d.health_status === 'fault' || d.health_status === 'warning').length, [data]);

  // Build CCMS stations for Left Tree (including stations from ccmsList with 0 devices)
  const ccmsStations = useMemo(() => {
    const map = new Map();
    ccmsList.forEach((c) => {
      map.set(String(c.id), {
        id: c.id,
        uid: c.uid,
        name: c.name,
        connectivity_status: c.connectivity_status,
        schedule_mode: c.schedule_mode,
        panel_capacity_kva: c.panel_capacity_kva,
        imei: c.imei,
        latest_telemetry: c.latest_telemetry,
        active_faults: c.active_faults || 0,
        phase_r_state: c.phase_r_state,
        phase_y_state: c.phase_y_state,
        phase_b_state: c.phase_b_state,
        devices: [],
        phases: { R: [], Y: [], B: [] },
      });
    });
    ccmsDevices.forEach((dev) => {
      const parent = dev.ccms || dev.dcu?.ccms;
      if (!parent) return;
      const key = String(parent.id);
      if (!map.has(key)) {
        map.set(key, {
          id: parent.id,
          uid: parent.uid,
          name: parent.name,
          devices: [],
          phases: { R: [], Y: [], B: [] },
        });
      }
      const st = map.get(key);
      st.devices.push(dev);
      const p = ['R', 'Y', 'B'].includes(dev.phase) ? dev.phase : 'R';
      st.phases[p].push(dev);
    });
    return Array.from(map.values());
  }, [ccmsList, ccmsDevices]);

  // Auto-select first CCMS panel if available and user hasn't picked anything yet, or keep All Devices
  const toggleTree = (key) => setTreeExpanded(prev => ({ ...prev, [key]: !prev[key] }));

  // Filter devices based on Left Tree selection + Right Toolbar filters
  const scopedDevices = useMemo(() => {
    let list = data;
    if (selection.type === 'normal') {
      list = normalDevices;
    } else if (selection.type === 'ccmsNet') {
      list = ccmsDevices;
    } else if (selection.type === 'ccms' && selection.ccmsId) {
      const st = ccmsStations.find(s => String(s.id) === String(selection.ccmsId));
      list = st ? st.devices : [];
      if (selection.phase !== 'ALL') {
        list = list.filter(d => (d.phase || 'R') === selection.phase);
      }
    }
    return list;
  }, [data, normalDevices, ccmsDevices, ccmsStations, selection]);

  const filteredDevices = useMemo(() => {
    return scopedDevices.filter((d) => {
      if (phaseFilter !== 'ALL' && (d.phase || '') !== phaseFilter) return false;
      if (statusFilter && d.connectivity_status !== statusFilter) return false;
      if (healthFilter && d.health_status !== healthFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit = d.uid?.toLowerCase().includes(q) || d.name?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [scopedDevices, phaseFilter, statusFilter, healthFilter, search]);

  const scopedOnline = scopedDevices.filter(d => d.connectivity_status === 'online').length;
  const scopedOffline = scopedDevices.length - scopedOnline;

  // Group filtered devices by Phase R / Y / B + Standalone ILM
  const groupedSections = useMemo(() => {
    const groups = { R: [], Y: [], B: [], ILM: [] };
    filteredDevices.forEach((d) => {
      if (d.ccms_id || d.dcu_id) {
        const p = ['R', 'Y', 'B'].includes(d.phase) ? d.phase : 'R';
        groups[p].push(d);
      } else {
        groups.ILM.push(d);
      }
    });
    return groups;
  }, [filteredDevices]);

  // Title for Right Panel Header
  const selectedHeader = useMemo(() => {
    if (selection.type === 'normal') return { title: 'Standalone ILM Devices', sub: 'Individual Light Monitoring (Direct)' };
    if (selection.type === 'ccmsNet') return { title: 'CCMS Network', sub: 'All CCMS Controlled Fixtures' };
    if (selection.type === 'ccms' && selection.ccmsId) {
      const st = ccmsStations.find(s => String(s.id) === String(selection.ccmsId));
      return { title: st?.name || 'CCMS Panel', sub: st?.uid || '' };
    }
    return { title: 'All Devices', sub: 'CCMS 3-Phase & Individual Light Monitoring' };
  }, [selection, ccmsStations]);

  // Modal helpers
  const modalZones = useMemo(() => (!form.city_id ? zones : zones.filter(z => String(z.city_id) === String(form.city_id))), [zones, form.city_id]);
  const modalWards = useMemo(() => (!form.zone_id ? wards : wards.filter(w => String(w.zone_id) === String(form.zone_id))), [wards, form.zone_id]);
  const modalStreets = useMemo(() => (!form.ward_id ? streets : streets.filter(s => String(s.ward_id) === String(form.ward_id))), [streets, form.ward_id]);

  const handleOpenModal = () => {
    setFormError('');
    setFormSuccess('');
    setForm({ ...initialDeviceForm, city_id: cities[0]?.id || '' });
    setModalOpen(true);
  };

  const handleSaveDevice = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    if (!form.uid?.trim()) {
      setFormError('Device UID is required (e.g. TS00000003)');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        uid: form.uid.trim().toUpperCase(),
        name: form.name?.trim() || `StreetLight-${form.uid.trim().toUpperCase()}`,
        serial_number: form.serial_number?.trim() || `SN-${form.uid.trim().toUpperCase()}`,
        device_type: 'ilm',
        ccms_id: form.assignment_mode === 'ccms' && form.ccms_id ? parseInt(form.ccms_id) : null,
        phase: form.assignment_mode === 'ccms' && form.ccms_id ? form.phase : null,
        street_id: form.street_id ? parseInt(form.street_id) : (modalStreets[0]?.id || null),
        latitude: parseFloat(form.latitude) || 22.5535,
        longitude: parseFloat(form.longitude) || 88.3518,
        device_model: form.device_model || 'TLX-3000',
        rated_voltage: parseFloat(form.rated_voltage) || 230,
        rated_power: parseFloat(form.rated_power) || 60,
      };
      await createDevice(payload);
      setFormSuccess(`Device ${payload.uid} added successfully!`);
      setTimeout(() => {
        setModalOpen(false);
        fetchDevices();
      }, 600);
    } catch (err) {
      setFormError(err.response?.data?.error || err.message || 'Failed to add device');
    } finally {
      setSaving(false);
    }
  };

  const pct = (n) => totalCount > 0 ? `${((n / totalCount) * 100).toFixed(1)}%` : '0.0%';

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');

  const handleDeleteDevice = (dev, e) => {
    if (e) e.stopPropagation();
    setDeleteErr('');
    setDeleteTarget(dev);
  };

  const confirmDeleteDevice = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteErr('');
    try {
      await deleteDevice(deleteTarget.id);
      setDeleteTarget(null);
      fetchDevices();
    } catch (err) {
      setDeleteErr(err.response?.data?.error || 'Failed to delete device');
    }
    setDeleting(false);
  };

  const tableColumns = useMemo(() => [
    ...columns,
    {
      key: '_actions',
      label: 'Actions',
      sortable: false,
      render: (_, r) => (
        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={(e) => handleDeleteDevice(r, e)}
          title={`Delete ${r.uid}`}
        >
          <Trash2 size={13} />
        </button>
      ),
    },
  ], []);

  return (
    <div className="dev-page">
      {/* Page Title & Add Button */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Device Hierarchy &amp; Monitoring</h1>
          <p className="page-subtitle">CCMS 3-Phase Panels &amp; Individual Light Monitoring (ILM)</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary btn-sm" onClick={fetchDevices}><RefreshCw size={13} /> Refresh</button>
          <button className="btn btn-primary btn-sm" onClick={handleOpenModal}><Plus size={13} /> Add Device</button>
        </div>
      </div>

      {/* ── Top 6 KPI Cards ── */}
      <div className="dev-kpi-grid">
        <div className="dev-kpi-card kpi-blue">
          <div className="dev-kpi-icon" style={{ background: 'rgba(59,130,246,0.14)', color: '#2563eb' }}><Layers size={20} /></div>
          <div>
            <div className="dev-kpi-label">Total Registered</div>
            <div className="dev-kpi-val" style={{ color: '#0f172a' }}>{totalCount}</div>
          </div>
        </div>

        <div className="dev-kpi-card kpi-green">
          <div className="dev-kpi-icon" style={{ background: 'rgba(16,185,129,0.14)', color: '#059669' }}><Cpu size={20} /></div>
          <div>
            <div className="dev-kpi-label">Standalone ILM</div>
            <div className="dev-kpi-val" style={{ color: '#059669' }}>{normalDevices.length}</div>
          </div>
        </div>

        <div className="dev-kpi-card kpi-purple">
          <div className="dev-kpi-icon" style={{ background: 'rgba(99,102,241,0.14)', color: '#4f46e5' }}><Network size={20} /></div>
          <div>
            <div className="dev-kpi-label">CCMS Connected</div>
            <div className="dev-kpi-val" style={{ color: '#4f46e5' }}>{ccmsDevices.length}</div>
          </div>
        </div>

        <div className="dev-kpi-card kpi-teal">
          <div className="dev-kpi-icon" style={{ background: 'rgba(16,185,129,0.14)', color: '#10b981' }}><Wifi size={20} /></div>
          <div>
            <div className="dev-kpi-label">Online</div>
            <div className="dev-kpi-val" style={{ color: '#10b981' }}>{onlineCount}</div>
            <div className="dev-kpi-sub">{pct(onlineCount)}</div>
          </div>
        </div>

        <div className="dev-kpi-card kpi-red">
          <div className="dev-kpi-icon" style={{ background: 'rgba(239,68,68,0.14)', color: '#ef4444' }}><WifiOff size={20} /></div>
          <div>
            <div className="dev-kpi-label">Offline</div>
            <div className="dev-kpi-val" style={{ color: '#ef4444' }}>{offlineCount}</div>
            <div className="dev-kpi-sub">{pct(offlineCount)}</div>
          </div>
        </div>

        <div className="dev-kpi-card kpi-amber">
          <div className="dev-kpi-icon" style={{ background: 'rgba(245,158,11,0.14)', color: '#d97706' }}><AlertTriangle size={20} /></div>
          <div>
            <div className="dev-kpi-label">Active Faults</div>
            <div className="dev-kpi-val" style={{ color: '#d97706' }}>{faultCount}</div>
            <div className="dev-kpi-sub">{pct(faultCount)}</div>
          </div>
        </div>
      </div>

      {/* ── Two-Pane Split: Left Device Hierarchy Tree + Right Device Cards ── */}
      <div className="dev-split">
        {/* LEFT PANE: Device Hierarchy Tree */}
        <aside className="dev-tree-panel">
          <div className="dev-tree-header">
            <span>Device Hierarchy</span>
            <Layers size={15} color="var(--text-muted)" />
          </div>

          <div className="dev-tree-search">
            <Search size={13} />
            <input
              placeholder="Search project, panel or device..."
              value={treeSearch}
              onChange={e => setTreeSearch(e.target.value)}
            />
          </div>

          {/* Root: All Devices */}
          <div>
            <div
              className={`dev-tree-node ${selection.type === 'all' ? 'selected' : ''}`}
              onClick={() => { setSelection({ type: 'all', ccmsId: null, phase: 'ALL' }); setPhaseFilter('ALL'); }}
            >
              <button type="button" className="dev-tree-caret" onClick={(e) => { e.stopPropagation(); toggleTree('root'); }}>
                {treeExpanded.root ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
              <Layers size={14} color="#2563eb" />
              <span>All Devices <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({totalCount})</span></span>
            </div>

            {treeExpanded.root && (
              <div className="dev-tree-children">
                {/* Standalone ILM Devices */}
                <div
                  className={`dev-tree-node ${selection.type === 'normal' ? 'selected' : ''}`}
                  onClick={() => { setSelection({ type: 'normal', ccmsId: null, phase: 'ALL' }); setPhaseFilter('ALL'); }}
                >
                  <button type="button" className="dev-tree-caret" onClick={(e) => { e.stopPropagation(); toggleTree('normal'); }}>
                    {treeExpanded.normal ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>
                  <Folder size={14} color="#64748b" />
                  <span>Standalone ILM ({normalDevices.length})</span>
                </div>

                {/* CCMS Network */}
                <div
                  className={`dev-tree-node ${selection.type === 'ccmsNet' ? 'selected' : ''}`}
                  onClick={() => { setSelection({ type: 'ccmsNet', ccmsId: null, phase: 'ALL' }); setPhaseFilter('ALL'); }}
                >
                  <button type="button" className="dev-tree-caret" onClick={(e) => { e.stopPropagation(); toggleTree('ccmsNet'); }}>
                    {treeExpanded.ccmsNet ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>
                  <Network size={14} color="#2563eb" />
                  <span>CCMS Network ({ccmsDevices.length})</span>
                </div>

                {treeExpanded.ccmsNet && (
                  <div className="dev-tree-children">
                    {ccmsStations
                          .filter(st => {
                            if (!treeSearch.trim()) return true;
                            const q = treeSearch.toLowerCase();
                            return st.name.toLowerCase().includes(q)
                              || st.uid.toLowerCase().includes(q)
                              || st.devices.some(d => (d.name || '').toLowerCase().includes(q) || (d.uid || '').toLowerCase().includes(q));
                          })
                          .map((st) => {
                            const isStOpen = treeExpanded[`st-${st.id}`] ?? true;
                            const isSelectedSt = selection.type === 'ccms' && String(selection.ccmsId) === String(st.id) && selection.phase === 'ALL';
                            return (
                              <div key={st.id}>
                                <div
                                  className={`dev-tree-node ${isSelectedSt ? 'selected' : ''}`}
                                  onClick={() => {
                                    setSelection({ type: 'ccms', ccmsId: st.id, phase: 'ALL' });
                                    setPhaseFilter('ALL');
                                    setOpenPhases({ R: true, Y: true, B: true, ILM: true });
                                  }}
                                >
                                  <button type="button" className="dev-tree-caret" onClick={(e) => { e.stopPropagation(); toggleTree(`st-${st.id}`); }}>
                                    {isStOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                  </button>
                                  <Server size={14} color="#2563eb" />
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{st.name}</div>
                                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>({st.uid})</div>
                                  </div>
                                </div>

                                {isStOpen && (
                                  <div className="dev-tree-children">
                                    {[
                                      { key: 'R', label: 'Phase R (Red)', color: '#ef4444' },
                                      { key: 'Y', label: 'Phase Y (Yellow)', color: '#f59e0b' },
                                      { key: 'B', label: 'Phase B (Blue)', color: '#3b82f6' },
                                    ].map((ph) => {
                                      const phaseDevices = st.phases[ph.key] || [];
                                      const isPhOpen = treeExpanded[`st-${st.id}-ph-${ph.key}`] ?? false;
                                      const isPhSelected = selection.type === 'ccms' && String(selection.ccmsId) === String(st.id) && selection.phase === ph.key;
                                      return (
                                        <div key={ph.key}>
                                          <div
                                            className={`dev-tree-node ${isPhSelected ? 'selected' : ''}`}
                                            onClick={() => {
                                              setSelection({ type: 'ccms', ccmsId: st.id, phase: ph.key });
                                              setPhaseFilter(ph.key);
                                              setOpenPhases(prev => ({ ...prev, [ph.key]: true }));
                                            }}
                                          >
                                            <button
                                              type="button"
                                              className="dev-tree-caret"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                toggleTree(`st-${st.id}-ph-${ph.key}`);
                                              }}
                                            >
                                              {isPhOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                            </button>
                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: ph.color, flexShrink: 0 }} />
                                            <span>{ph.label} ({phaseDevices.length})</span>
                                          </div>

                                          {isPhOpen && phaseDevices.length > 0 && (
                                            <div className="dev-tree-children">
                                              {phaseDevices
                                                .filter(d => {
                                                  if (!treeSearch.trim()) return true;
                                                  const q = treeSearch.toLowerCase();
                                                  return (d.name || '').toLowerCase().includes(q) || (d.uid || '').toLowerCase().includes(q);
                                                })
                                                .map((dev) => (
                                                  <div
                                                    key={dev.id}
                                                    className="dev-tree-node"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      navigate(`/devices/${dev.id}`);
                                                    }}
                                                    title={`Open ${dev.name || dev.uid}`}
                                                    style={{ paddingLeft: 8, gap: 6 }}
                                                  >
                                                    <span style={{
                                                      width: 6,
                                                      height: 6,
                                                      borderRadius: '50%',
                                                      background: dev.connectivity_status === 'online' ? '#10b981' : '#94a3b8',
                                                      flexShrink: 0,
                                                    }} />
                                                    <span style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                      {dev.uid} {dev.name ? `· ${dev.name}` : ''}
                                                    </span>
                                                  </div>
                                                ))}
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
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Selected Node Device List / Cards */}
        <section className="dev-detail-panel">
          {/* Header */}
          <div className="dev-detail-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 9, background: 'rgba(59,130,246,0.12)', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Building2 size={18} />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {selectedHeader.title} {selectedHeader.sub && <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>({selectedHeader.sub})</span>}
                </div>
              </div>
            </div>

            <div className="dev-detail-pills">
              <div className="dev-stat-pill">
                <Lightbulb size={15} color="#f59e0b" />
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Total Lights</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{scopedDevices.length}</div>
                </div>
              </div>
              <div className="dev-stat-pill">
                <CheckCircle2 size={15} color="#10b981" />
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Online</div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#10b981' }}>{scopedOnline}</div>
                </div>
              </div>
              <div className="dev-stat-pill">
                <WifiOff size={15} color="#ef4444" />
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Offline</div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#ef4444' }}>{scopedOffline}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Sub-Tabs (Only 2 tabs: Device List + CCMS) */}
          <div className="dev-tabs">
            <button type="button" className={`dev-tab ${rightTab === 'list' ? 'active' : ''}`} onClick={() => setRightTab('list')}>
              Device List ({filteredDevices.length})
            </button>
            <button type="button" className={`dev-tab ${rightTab === 'ccms' ? 'active' : ''}`} onClick={() => setRightTab('ccms')}>
              CCMS &amp; Diagnostics ({ccmsStations.length})
            </button>
          </div>

          {rightTab === 'list' && (
            <>
              {/* Overview Summary at Top of Device List */}
              <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)', marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
                    <div><div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Total Fixtures</div><div style={{ fontSize: 15, fontWeight: 700 }}>{scopedDevices.length}</div></div>
                    <div><div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Online</div><div style={{ fontSize: 15, fontWeight: 700, color: '#10b981' }}>{scopedOnline}</div></div>
                    <div><div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Offline</div><div style={{ fontSize: 15, fontWeight: 700, color: '#ef4444' }}>{scopedOffline}</div></div>
                    <div><div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Phase R / Y / B</div><div style={{ fontSize: 14, fontWeight: 700 }}>{groupedSections.R.length} / {groupedSections.Y.length} / {groupedSections.B.length}</div></div>
                  </div>
                  {selection.type === 'ccms' && selection.ccmsId && (
                    <button className="btn btn-primary btn-sm" onClick={() => navigate(`/ccms/${selection.ccmsId}`)}>
                      Open Full CCMS Panel Control &rarr;
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Bar */}
              <div className="dev-filter-bar">
                <select className="form-select" style={{ width: 130 }} value={phaseFilter} onChange={e => setPhaseFilter(e.target.value)}>
                  <option value="ALL">All Phases</option>
                  <option value="R">Phase R</option>
                  <option value="Y">Phase Y</option>
                  <option value="B">Phase B</option>
                </select>
                <select className="form-select" style={{ width: 130 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                  <option value="">All Status</option>
                  <option value="online">Online</option>
                  <option value="offline">Offline</option>
                  <option value="warning">Warning</option>
                </select>
                <select className="form-select" style={{ width: 130 }} value={healthFilter} onChange={e => setHealthFilter(e.target.value)}>
                  <option value="">All Health</option>
                  <option value="normal">Normal</option>
                  <option value="fault">Fault</option>
                  <option value="warning">Warning</option>
                </select>
                <div className="search-wrap" style={{ flex: 1, minWidth: 180 }}>
                  <Search size={14} />
                  <input
                    className="search-input"
                    placeholder="Search device (UID / Name)..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    style={{
                      padding: '6px 10px', border: 'none', cursor: 'pointer',
                      background: viewMode === 'cards' ? 'rgba(59,130,246,0.12)' : 'transparent',
                      color: viewMode === 'cards' ? 'var(--brand)' : 'var(--text-secondary)',
                    }}
                    title="Card Grid View"
                  >
                    <LayoutGrid size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    style={{
                      padding: '6px 10px', border: 'none', cursor: 'pointer',
                      background: viewMode === 'table' ? 'rgba(59,130,246,0.12)' : 'transparent',
                      color: viewMode === 'table' ? 'var(--brand)' : 'var(--text-secondary)',
                    }}
                    title="Table View"
                  >
                    <List size={15} />
                  </button>
                </div>
              </div>

              {loading ? (
                <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading devices...</div>
              ) : filteredDevices.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No devices match your filters.</div>
              ) : viewMode === 'table' ? (
                <DataTable
                  columns={tableColumns}
                  data={filteredDevices}
                  loading={false}
                  total={filteredDevices.length}
                  page={1}
                  pages={1}
                  limit={500}
                  onRowClick={(row) => navigate(`/devices/${row.id}`)}
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[
                    { key: 'R', title: 'Phase R (Red)', cls: 'phase-R', color: '#ef4444' },
                    { key: 'Y', title: 'Phase Y (Yellow)', cls: 'phase-Y', color: '#f59e0b' },
                    { key: 'B', title: 'Phase B (Blue)', cls: 'phase-B', color: '#3b82f6' },
                    { key: 'ILM', title: 'Individual Light Monitoring (Standalone ILM)', cls: 'phase-ILM', color: '#10b981' },
                  ].map((sec) => {
                    const devs = groupedSections[sec.key] || [];
                    if (devs.length === 0) return null;
                    const isOpen = !!openPhases[sec.key];
                    return (
                      <div key={sec.key} className="dev-phase-box">
                        <div
                          className={`dev-phase-bar ${sec.cls}`}
                          onClick={() => setOpenPhases(prev => ({ ...prev, [sec.key]: !prev[sec.key] }))}
                        >
                          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          <span>{sec.title}</span>
                          <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.85 }}>{devs.length} Lights</span>
                        </div>

                        {isOpen && (
                          <div className="dev-cards-grid">
                            {devs.map((dev) => {
                              const isOnline = dev.connectivity_status === 'online';
                              const v = dev.latestState?.voltage ? Number(dev.latestState.voltage).toFixed(1) : '0.0';
                              const w = dev.latestState?.real_power ? Number(dev.latestState.real_power).toFixed(1) : Number(dev.rated_power || 60).toFixed(1);
                              return (
                                <div
                                  key={dev.id}
                                  className="dev-light-card"
                                  onClick={() => navigate(`/devices/${dev.id}`)}
                                >
                                  <Lightbulb size={20} color={sec.color} style={{ flexShrink: 0, marginTop: 2 }} />
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                      <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{dev.uid}</span>
                                      <span className={`dev-status-badge ${isOnline ? 'online' : 'offline'}`}>
                                        ● {isOnline ? 'ONLINE' : 'OFFLINE'}
                                      </span>
                                      <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        style={{ padding: '2px 6px' }}
                                        onClick={(e) => handleDeleteDevice(dev, e)}
                                        title={`Delete ${dev.uid}`}
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {dev.name}
                                    </div>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                                      <Zap size={11} color="#f59e0b" /> {v} V | {w} W
                                    </div>
                                  </div>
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
            </>
          )}

          {rightTab === 'ccms' && (() => {
            const displayedCcms = selection.type === 'ccms' && selection.ccmsId
              ? ccmsStations.filter(s => String(s.id) === String(selection.ccmsId))
              : ccmsStations;
            return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* CCMS Stations */}
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>CCMS Feeder Panels ({displayedCcms.length})</div>
                {displayedCcms.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No CCMS panels registered.</div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
                    {displayedCcms.map(st => {
                      const isOnline = st.connectivity_status === 'online';
                      const tel = st.latest_telemetry;
                      return (
                        <div
                          key={st.id}
                          onClick={() => navigate(`/ccms/${st.id}`)}
                          style={{ padding: '14px 16px', borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--border)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: isOnline ? '#10b981' : '#64748b', flexShrink: 0 }} />
                              <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{st.name}</span>
                            </div>
                            <span style={{ fontSize: 11, color: '#2563eb', fontWeight: 600, flexShrink: 0 }}>{st.uid}</span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
                            <span style={{ padding: '2px 8px', borderRadius: 999, fontWeight: 600, background: isOnline ? 'rgba(16,185,129,0.12)' : 'rgba(100,116,139,0.12)', color: isOnline ? '#059669' : '#64748b' }}>
                              {isOnline ? 'Online' : 'Offline'}
                            </span>
                            {st.schedule_mode && (
                              <span style={{ padding: '2px 8px', borderRadius: 999, fontWeight: 600, background: 'rgba(99,102,241,0.12)', color: '#6366f1', textTransform: 'uppercase' }}>
                                {st.schedule_mode}
                              </span>
                            )}
                            {st.panel_capacity_kva && (
                              <span style={{ color: 'var(--text-muted)' }}>{st.panel_capacity_kva} kVA</span>
                            )}
                          </div>

                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Devices: <strong>{st.devices.length}</strong> · R: {st.phases.R.length} · Y: {st.phases.Y.length} · B: {st.phases.B.length}
                          </div>

                          {tel && (
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                              <span>Load: <strong>{Number(tel.active_power_kw || 0).toFixed(2)} kW</strong></span>
                              <span>Energy: <strong>{Number(tel.energy_kwh || 0).toFixed(2)} kWh</strong></span>
                            </div>
                          )}

                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
                            <span style={{ fontSize: 12, fontWeight: 600, color: '#2563eb' }}>
                              Open CCMS Dashboard &rarr;
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Diagnostics */}
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)', fontSize: 13 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>Device Diagnostics</div>
                {scopedDevices.filter(d => d.health_status === 'fault' || d.health_status === 'warning').length === 0 ? (
                  <div style={{ color: '#10b981', fontWeight: 600 }}>All devices in this selection are operating normally (0 active faults).</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {scopedDevices.filter(d => d.health_status === 'fault' || d.health_status === 'warning').map(d => (
                      <div
                        key={d.id}
                        onClick={() => navigate(`/devices/${d.id}`)}
                        style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--bg-card)', border: '1px solid rgba(239,68,68,0.3)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}
                      >
                        <span><strong>{d.uid}</strong> — {d.name}</span>
                        <StatusBadge value={d.health_status} type="health" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            );
          })()}
        </section>
      </div>

      {/* ── Add Device Modal ── */}
      <Modal
        title="Register New Street Light Device"
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSaveDevice} disabled={saving}>
              {saving ? 'Registering...' : 'Register Device'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveDevice}>
          {formError && (
            <div style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', padding: '8px 12px', borderRadius: 6, marginBottom: 14, fontSize: 12 }}>
              {formError}
            </div>
          )}
          {formSuccess && (
            <div style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid #22c55e', color: '#22c55e', padding: '8px 12px', borderRadius: 6, marginBottom: 14, fontSize: 12 }}>
              {formSuccess}
            </div>
          )}

          {/* 2-Type Device Mode Selector */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, marginBottom: 14, background: 'var(--bg-secondary)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>
              Device Type &amp; Network Assignment
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                onClick={() => setForm(p => ({ ...p, assignment_mode: 'ilm', ccms_id: '' }))}
                style={{
                  padding: '10px 12px', borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                  border: form.assignment_mode === 'ilm' ? '2px solid #10b981' : '1px solid var(--border)',
                  background: form.assignment_mode === 'ilm' ? 'rgba(16,185,129,0.1)' : 'var(--bg-card)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Individual Light (ILM)</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Standalone street light</div>
              </button>
              <button
                type="button"
                onClick={() => setForm(p => ({ ...p, assignment_mode: 'ccms', ccms_id: ccmsList[0]?.id || '' }))}
                style={{
                  padding: '10px 12px', borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                  border: form.assignment_mode === 'ccms' ? '2px solid var(--brand)' : '1px solid var(--border)',
                  background: form.assignment_mode === 'ccms' ? 'rgba(99,102,241,0.1)' : 'var(--bg-card)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Under 3-Phase CCMS</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Assign to Phase R / Y / B</div>
              </button>
            </div>

            {form.assignment_mode === 'ccms' && (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Select CCMS Station *</label>
                  <select className="form-select" value={form.ccms_id} onChange={e => setForm(p => ({ ...p, ccms_id: e.target.value }))} required>
                    <option value="">Select CCMS...</option>
                    {ccmsList.map(c => <option key={c.id} value={c.id}>{c.name} ({c.uid})</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">3-Phase Line *</label>
                  <select className="form-select" value={form.phase} onChange={e => setForm(p => ({ ...p, phase: e.target.value }))}>
                    <option value="R">Phase R (Red)</option>
                    <option value="Y">Phase Y (Yellow)</option>
                    <option value="B">Phase B (Blue)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Device UID *</label>
              <input className="form-input" placeholder="e.g. TS00000003" value={form.uid} onChange={e => setForm(p => ({ ...p, uid: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="form-label">Device Name</label>
              <input className="form-input" placeholder="e.g. SL-KOL-00003" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Serial Number</label>
              <input className="form-input" placeholder="e.g. SN-TS00000003" value={form.serial_number} onChange={e => setForm(p => ({ ...p, serial_number: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Hardware Model</label>
              <input className="form-input" placeholder="TLX-3000-KOL" value={form.device_model} onChange={e => setForm(p => ({ ...p, device_model: e.target.value }))} />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 4, marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10, textTransform: 'uppercase' }}>
              Installation Hierarchy &amp; Location
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label"><Globe size={12} /> City</label>
                <select className="form-select" value={form.city_id} onChange={e => setForm(p => ({ ...p, city_id: e.target.value, zone_id: '', ward_id: '', street_id: '' }))}>
                  <option value="">Select City</option>
                  {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label"><Building2 size={12} /> Zone</label>
                <select className="form-select" value={form.zone_id} onChange={e => setForm(p => ({ ...p, zone_id: e.target.value, ward_id: '', street_id: '' }))}>
                  <option value="">Select Zone</option>
                  {modalZones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label"><MapPin size={12} /> Ward</label>
                <select className="form-select" value={form.ward_id} onChange={e => setForm(p => ({ ...p, ward_id: e.target.value, street_id: '' }))}>
                  <option value="">Select Ward</option>
                  {modalWards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label"><Route size={12} /> Street</label>
                <select className="form-select" value={form.street_id} onChange={e => setForm(p => ({ ...p, street_id: e.target.value }))}>
                  <option value="">Select Street</option>
                  {modalStreets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Rated Power (W)</label>
              <input className="form-input" type="number" value={form.rated_power} onChange={e => setForm(p => ({ ...p, rated_power: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Rated Voltage (V)</label>
              <input className="form-input" type="number" value={form.rated_voltage} onChange={e => setForm(p => ({ ...p, rated_voltage: e.target.value }))} />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        open={!!deleteTarget}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={confirmDeleteDevice}
        title="Delete Device"
        itemLabel={deleteTarget ? `${deleteTarget.uid}${deleteTarget.name ? ` (${deleteTarget.name})` : ''}` : ''}
        description="This will permanently delete this device along with its telemetry, alerts, and change logs."
        loading={deleting}
        error={deleteErr}
      />
    </div>
  );
}
