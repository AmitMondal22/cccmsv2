import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight, ChevronDown, Zap, Lightbulb, Search,
  Layers, RefreshCw, ArrowUpRight, Server
} from 'lucide-react';

const PHASE_THEMES = {
  R: {
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.08)',
    border: '#ef4444',
    name: 'Phase R (Red)',
  },
  Y: {
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.10)',
    border: '#f59e0b',
    name: 'Phase Y (Yellow)',
  },
  B: {
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.08)',
    border: '#3b82f6',
    name: 'Phase B (Blue)',
  },
};

export default function CCMSPhaseHierarchy({
  hierarchyData,
  loading = false,
  onRefresh,
}) {
  const navigate = useNavigate();

  const [selectedPhase, setSelectedPhase] = useState('ALL'); // 'ALL' | 'R' | 'Y' | 'B'
  const [treeOpen, setTreeOpen] = useState(true);
  const [openPhases, setOpenPhases] = useState({ R: true, Y: false, B: false });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const phases = hierarchyData?.phases || [];
  const metrics = hierarchyData?.metrics || {};

  const allDevices = useMemo(() => {
    return phases.flatMap((p) =>
      (p.devices || []).map((d) => ({ ...d, phase: d.phase || p.phase }))
    );
  }, [phases]);

  const visibleDevices = useMemo(() => {
    return allDevices.filter((dev) => {
      if (selectedPhase !== 'ALL' && dev.phase !== selectedPhase) return false;
      if (statusFilter === 'online' && dev.connectivity_status !== 'online') return false;
      if (statusFilter === 'offline' && dev.connectivity_status !== 'offline') return false;
      if (statusFilter === 'fault' && dev.health_status !== 'fault' && dev.health_status !== 'warning') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          dev.name?.toLowerCase().includes(q) ||
          dev.uid?.toLowerCase().includes(q) ||
          dev.pole_number?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [allDevices, selectedPhase, statusFilter, searchQuery]);

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading Phase &amp; Device Tree...
      </div>
    );
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '280px minmax(0, 1fr)',
      gap: 16,
      alignItems: 'start',
    }}>
      {/* LEFT SIDEBAR: Hierarchy Tree */}
      <aside className="card" style={{ padding: 14, borderRadius: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
            Phase &amp; Device Tree
          </span>
          <Layers size={15} color="var(--text-muted)" />
        </div>

        {/* Root CCMS Node */}
        <div
          onClick={() => setSelectedPhase('ALL')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 10px',
            borderRadius: 8,
            cursor: 'pointer',
            background: selectedPhase === 'ALL' ? 'rgba(37,99,235,0.12)' : 'var(--bg-secondary)',
            color: selectedPhase === 'ALL' ? 'var(--brand)' : 'var(--text-primary)',
            fontWeight: 700,
            fontSize: 12.5,
          }}
        >
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setTreeOpen(o => !o); }}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'flex' }}
          >
            {treeOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          <Server size={14} color="#2563eb" />
          <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {hierarchyData?.name || 'CCMS Panel'}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
            ({metrics.total_devices ?? allDevices.length})
          </span>
        </div>

        {/* 3-Phase Branches */}
        {treeOpen && (
          <div style={{
            marginLeft: 14,
            paddingLeft: 12,
            borderLeft: '1.5px dashed var(--border)',
            marginTop: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}>
            {phases.map((p) => {
              const theme = PHASE_THEMES[p.phase] || PHASE_THEMES.R;
              const isSelected = selectedPhase === p.phase;
              const isPhOpen = !!openPhases[p.phase];
              const phDevices = p.devices || [];
              return (
                <div key={p.phase}>
                  <div
                    onClick={() => setSelectedPhase(p.phase)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '7px 10px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: isSelected ? theme.bg : 'transparent',
                      border: isSelected ? `1px solid ${theme.border}` : '1px solid transparent',
                      fontSize: 12.5,
                      fontWeight: isSelected ? 700 : 500,
                      color: isSelected ? theme.color : 'var(--text-primary)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenPhases(prev => ({ ...prev, [p.phase]: !prev[p.phase] }));
                        }}
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'flex' }}
                      >
                        {isPhOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: theme.color }} />
                      <span>{theme.name}</span>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      ({phDevices.length})
                    </span>
                  </div>

                  {isPhOpen && phDevices.length > 0 && (
                    <div style={{
                      marginLeft: 16,
                      paddingLeft: 10,
                      borderLeft: '1px dashed var(--border)',
                      marginTop: 4,
                      marginBottom: 4,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}>
                      {phDevices.map((dev) => {
                        const isOnline = dev.connectivity_status === 'online';
                        return (
                          <div
                            key={dev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/devices/${dev.id}`);
                            }}
                            title={`Open ${dev.name || dev.uid}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '5px 8px',
                              borderRadius: 6,
                              cursor: 'pointer',
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: isOnline ? '#10b981' : '#94a3b8',
                              flexShrink: 0,
                            }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {dev.uid} {dev.name ? `· ${dev.name}` : ''}
                            </span>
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
      </aside>

      {/* RIGHT PANEL: Only Devices Grid */}
      <section className="card" style={{ padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Filter Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
            {selectedPhase === 'ALL'
              ? `All Devices (${visibleDevices.length})`
              : `${PHASE_THEMES[selectedPhase]?.name || `Phase ${selectedPhase}`} Devices (${visibleDevices.length})`}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="search-wrap" style={{ width: 220 }}>
              <Search size={13} />
              <input
                className="search-input"
                placeholder="Search UID or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <select
              className="form-select"
              style={{ width: 120 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Status</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="fault">Fault</option>
            </select>
            {onRefresh && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh} title="Refresh">
                <RefreshCw size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Only Devices Table */}
        {visibleDevices.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
            No devices found for this selection.
          </div>
        ) : (
          <div className="data-table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 10, overflowX: 'auto' }}>
            <table className="data-table" style={{ fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th>UID</th>
                  <th>Device Name</th>
                  <th>Phase</th>
                  <th>Status</th>
                  <th>Light</th>
                  <th>Voltage (V)</th>
                  <th>Power (W)</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleDevices.map((dev) => {
                  const theme = PHASE_THEMES[dev.phase] || PHASE_THEMES.R;
                  const isOnline = dev.connectivity_status === 'online';
                  const isFault = dev.health_status === 'fault' || dev.health_status === 'warning';
                  const isLightOn = dev.light_status === 'on' || dev.light_status === 1 || dev.light_status === true;
                  return (
                    <tr
                      key={dev.id}
                      onClick={() => navigate(`/devices/${dev.id}`)}
                      style={{ cursor: 'pointer' }}
                      title="Click to open device dashboard"
                    >
                      <td style={{ fontWeight: 700, color: 'var(--brand)', whiteSpace: 'nowrap' }}>{dev.uid}</td>
                      <td style={{ color: 'var(--text-primary)' }}>{dev.name}</td>
                      <td>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: theme.soft,
                          color: theme.color,
                          whiteSpace: 'nowrap',
                        }}>
                          Phase {dev.phase}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: isFault ? 'rgba(239,68,68,0.14)' : isOnline ? 'rgba(16,185,129,0.14)' : 'rgba(100,116,139,0.14)',
                          color: isFault ? '#ef4444' : isOnline ? '#10b981' : '#64748b',
                        }}>
                          {isFault ? 'Fault' : isOnline ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: isLightOn ? '#f59e0b' : 'var(--text-muted)',
                        }}>
                          {isLightOn ? 'ON' : 'OFF'}
                        </span>
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{dev.voltage != null ? `${Number(dev.voltage).toFixed(1)} V` : '—'}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{dev.power_w != null ? `${Number(dev.power_w).toFixed(1)} W` : '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ color: 'var(--brand)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12 }}>
                          Open <ArrowUpRight size={12} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
