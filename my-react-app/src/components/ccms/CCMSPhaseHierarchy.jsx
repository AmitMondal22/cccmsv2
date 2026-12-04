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
              return (
                <div
                  key={p.phase}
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: theme.color }} />
                    <span>{theme.name}</span>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    ({p.devices?.length || 0})
                  </span>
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

        {/* Only Devices Grid */}
        {visibleDevices.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
            No devices found for this selection.
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: 12,
          }}>
            {visibleDevices.map((dev) => {
              const theme = PHASE_THEMES[dev.phase] || PHASE_THEMES.R;
              const isOnline = dev.connectivity_status === 'online';
              const isFault = dev.health_status === 'fault' || dev.health_status === 'warning';
              return (
                <div
                  key={dev.id}
                  onClick={() => navigate(`/devices/${dev.id}`)}
                  title="Click to open device dashboard"
                  style={{
                    padding: '11px 12px',
                    borderRadius: 10,
                    border: `1px solid ${isFault ? '#ef4444' : 'var(--border)'}`,
                    background: 'var(--bg-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    transition: 'border-color 0.15s, transform 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = theme.border;
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isFault ? '#ef4444' : 'var(--border)';
                    e.currentTarget.style.transform = 'none';
                  }}
                >
                  <Lightbulb size={18} color={dev.light_status === 'on' ? '#f59e0b' : theme.color} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{dev.uid}</span>
                      <span style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: isFault ? 'rgba(239,68,68,0.14)' : isOnline ? 'rgba(16,185,129,0.14)' : 'rgba(100,116,139,0.14)',
                        color: isFault ? '#ef4444' : isOnline ? '#10b981' : '#64748b',
                      }}>
                        {isFault ? 'Fault' : isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {dev.name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Zap size={11} color={theme.color} /> {dev.voltage} V · {dev.power_w} W
                      </span>
                      <span style={{ color: 'var(--brand)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        Open <ArrowUpRight size={11} />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
