import { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { Eye, Server, Compass, MapPin } from 'lucide-react';

const FILTER_OPTIONS = ['All', 'Online', 'Offline', 'Light ON', 'Light OFF', 'Fault'];

const TILE_PROVIDERS = [
  {
    id: 'osm',
    name: 'Street View',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  {
    id: 'satellite',
    name: 'Satellite View',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
];

function getMarkerColor(device) {
  if (device.health_status === 'fault' || device.connectivity_status === 'offline') return '#ef4444';
  if (device.health_status === 'warning' || device.connectivity_status === 'warning') return '#f59e0b';
  if (device.light_status === 'on') return '#22c55e';
  return '#64748b';
}

const LIGHTBULB_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
const ALERT_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;
const CCMS_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><line x1="7" y1="7" x2="7.01" y2="7"/><line x1="7" y1="17" x2="7.01" y2="17"/><path d="M13 7h4"/><path d="M13 17h4"/></svg>`;

function createPinIcon(device) {
  const color = getMarkerColor(device);
  const isAlert =
    device.health_status === 'fault' ||
    device.health_status === 'warning' ||
    device.connectivity_status === 'offline' ||
    device.connectivity_status === 'warning';
  const iconSvg = isAlert ? ALERT_SVG : LIGHTBULB_SVG;

  const html = `
    <div class="normal-map-pin-wrap">
      <div class="normal-map-pin" style="background:${color}; border-color:${color}; display:flex; align-items:center; justify-content:center;">
        ${iconSvg}
      </div>
      <div class="normal-map-pin-point" style="border-top-color:${color};"></div>
    </div>
  `;

  return L.divIcon({
    className: 'leaflet-custom-pin',
    html,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -36],
  });
}

function createCCMSIcon(ccms) {
  const bg = ccms.connectivity_status === 'online' ? '#2563eb' : '#475569';
  const html = `
    <div style="display:flex; flex-direction:column; align-items:center;">
      <div style="width:32px; height:32px; border-radius:8px; background:${bg}; border:2px solid #ffffff; box-shadow:0 3px 10px rgba(0,0,0,0.35); display:flex; align-items:center; justify-content:center;">
        ${CCMS_SVG}
      </div>
      <div style="margin-top:2px; padding:1px 5px; border-radius:4px; background:rgba(15,23,42,0.85); color:#ffffff; font-size:9px; font-weight:700; white-space:nowrap;">
        ${ccms.uid || 'CCMS'}
      </div>
    </div>
  `;
  return L.divIcon({
    className: 'leaflet-ccms-pin',
    html,
    iconSize: [44, 48],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

function FitMapBounds({ bounds }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    if (bounds && bounds.length > 0) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 17, animate: true });
    }
  }, [bounds, map]);
  return null;
}

export default function HierarchyGISMap({ devices = [], ccmsList = [], title = 'Location' }) {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('All');
  const [tileLayer, setTileLayer] = useState('osm');
  const [markerStyle, setMarkerStyle] = useState('pins');
  const [showCcms, setShowCcms] = useState(true);

  const validDevices = useMemo(
    () =>
      devices.filter((d) => {
        const lat = Number(d.latitude);
        const lng = Number(d.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return false;
        if (statusFilter === 'Online') return d.connectivity_status === 'online';
        if (statusFilter === 'Offline') return d.connectivity_status === 'offline';
        if (statusFilter === 'Light ON') return d.light_status === 'on';
        if (statusFilter === 'Light OFF') return d.light_status === 'off';
        if (statusFilter === 'Fault') return d.health_status === 'fault';
        return true;
      }),
    [devices, statusFilter]
  );

  const validCcms = useMemo(
    () =>
      ccmsList.filter((c) => {
        const lat = Number(c.latitude);
        const lng = Number(c.longitude);
        return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
      }),
    [ccmsList]
  );

  const ccmsById = useMemo(() => {
    const m = new Map();
    for (const c of validCcms) m.set(String(c.id), c);
    return m;
  }, [validCcms]);

  const bounds = useMemo(() => {
    const pts = [];
    for (const d of validDevices) pts.push([Number(d.latitude), Number(d.longitude)]);
    if (showCcms) {
      for (const c of validCcms) pts.push([Number(c.latitude), Number(c.longitude)]);
    }
    return pts;
  }, [validDevices, validCcms, showCcms]);

  const activeTile = TILE_PROVIDERS.find((t) => t.id === tileLayer) || TILE_PROVIDERS[0];
  const defaultCenter = bounds[0] || [22.5726, 88.3639];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Map Controls Bar */}
      <div className="card" style={{ padding: '12px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              <Compass size={15} color="var(--brand)" /> {title} GIS Map
            </span>
            <span className="badge badge-info" style={{ fontSize: 11 }}>
              {validDevices.length} / {devices.length} Devices Mapped
            </span>
            <span className="badge badge-online" style={{ fontSize: 11 }}>
              {validCcms.length} CCMS Mapped
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {/* Status Filter */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`btn btn-sm ${statusFilter === opt ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setStatusFilter(opt)}
                  style={{ fontSize: 11.5, padding: '4px 10px' }}
                >
                  {opt}
                </button>
              ))}
            </div>

            {/* CCMS Toggle */}
            <button
              type="button"
              className={`btn btn-sm ${showCcms ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setShowCcms((v) => !v)}
              style={{ fontSize: 11.5, padding: '4px 10px' }}
            >
              <Server size={12} /> CCMS ({validCcms.length})
            </button>

            {/* Marker Style */}
            <select
              className="form-select"
              value={markerStyle}
              onChange={(e) => setMarkerStyle(e.target.value)}
              style={{ width: 'auto', fontSize: 12, padding: '4px 10px', height: 30 }}
            >
              <option value="pins">Pin Markers</option>
              <option value="dots">Dot Markers</option>
            </select>

            {/* Map Layer */}
            <select
              className="form-select"
              value={tileLayer}
              onChange={(e) => setTileLayer(e.target.value)}
              style={{ width: 'auto', fontSize: 12, padding: '4px 10px', height: 30 }}
            >
              {TILE_PROVIDERS.map((tp) => (
                <option key={tp.id} value={tp.id}>{tp.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Map Card */}
      <div className="card" style={{ padding: 0, overflow: 'hidden', position: 'relative' }}>
        {bounds.length === 0 ? (
          <div style={{ height: 460, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--text-muted)' }}>
            <MapPin size={34} style={{ opacity: 0.35 }} />
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>No GIS coordinates available</div>
            <div style={{ fontSize: 12.5 }}>Add latitude &amp; longitude to devices or CCMS stations in this location to display them on the map.</div>
          </div>
        ) : (
          <div style={{ height: '65vh', minHeight: 460, width: '100%' }}>
            <MapContainer
              center={defaultCenter}
              zoom={14}
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom
            >
              <TileLayer url={activeTile.url} attribution={activeTile.attribution} />
              <FitMapBounds bounds={bounds} />

              {/* Feeder-to-device lines */}
              {showCcms &&
                validDevices.map((d) => {
                  const parentCcms = d.ccms_id ? ccmsById.get(String(d.ccms_id)) : null;
                  if (!parentCcms) return null;
                  const phColor = d.phase === 'R' ? '#ef4444' : d.phase === 'Y' ? '#f59e0b' : '#3b82f6';
                  return (
                    <Polyline
                      key={`line-${d.id}`}
                      positions={[
                        [Number(parentCcms.latitude), Number(parentCcms.longitude)],
                        [Number(d.latitude), Number(d.longitude)],
                      ]}
                      pathOptions={{ color: phColor, weight: 1.5, opacity: 0.55, dashArray: '4 4' }}
                    />
                  );
                })}

              {/* CCMS Feeder Markers */}
              {showCcms &&
                validCcms.map((c) => (
                  <Marker
                    key={`ccms-${c.id}`}
                    position={[Number(c.latitude), Number(c.longitude)]}
                    icon={createCCMSIcon(c)}
                  >
                    <Popup>
                      <div style={{ minWidth: 190, fontSize: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{c.name}</div>
                        <div style={{ fontFamily: 'monospace', color: '#64748b', marginBottom: 6 }}>{c.uid}</div>
                        <div>Status: <strong>{c.connectivity_status || 'offline'}</strong></div>
                        <div>Devices: <strong>{c.device_count ?? 0}</strong></div>
                        <div>Active Power: <strong>{c.active_power_kw ?? 0} kW</strong></div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ marginTop: 8, width: '100%' }}
                          onClick={() => navigate(`/ccms/${c.id}`)}
                        >
                          <Eye size={12} /> Open CCMS
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                ))}

              {/* Device Markers */}
              {validDevices.map((d) => {
                const pos = [Number(d.latitude), Number(d.longitude)];
                const color = getMarkerColor(d);
                const popup = (
                  <Popup>
                    <div style={{ minWidth: 200, fontSize: 12 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{d.uid}</div>
                      <div style={{ color: '#475569', marginBottom: 4 }}>{d.name}</div>
                      <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>
                        {[d.city_name, d.zone_name, d.ward_name, d.street_name].filter(Boolean).join(' › ')}
                      </div>
                      <div>Connectivity: <strong>{d.connectivity_status || 'offline'}</strong></div>
                      <div>Light: <strong>{(d.light_status || 'off').toUpperCase()}</strong> · Phase <strong>{d.phase || 'R'}</strong></div>
                      <div>Voltage: <strong>{Number(d.voltage || 0).toFixed(1)} V</strong> · Power: <strong>{Number(d.real_power || 0).toFixed(1)} W</strong></div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ marginTop: 8, width: '100%' }}
                        onClick={() => navigate(`/devices/${d.id}`)}
                      >
                        <Eye size={12} /> Open Device
                      </button>
                    </div>
                  </Popup>
                );

                return markerStyle === 'dots' ? (
                  <CircleMarker
                    key={`dev-${d.id}`}
                    center={pos}
                    radius={7}
                    pathOptions={{ color: '#ffffff', weight: 1.5, fillColor: color, fillOpacity: 0.92 }}
                  >
                    {popup}
                  </CircleMarker>
                ) : (
                  <Marker key={`dev-${d.id}`} position={pos} icon={createPinIcon(d)}>
                    {popup}
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        )}

        {/* Legend */}
        <div
          style={{
            padding: '10px 16px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            gap: 16,
            flexWrap: 'wrap',
            fontSize: 11.5,
            color: 'var(--text-secondary)',
            background: 'var(--bg-card)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#22c55e' }} /> Light ON
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#64748b' }} /> Light OFF
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#f59e0b' }} /> Warning
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ef4444' }} /> Fault / Offline
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: '#2563eb' }} /> CCMS Station
          </span>
        </div>
      </div>
    </div>
  );
}

