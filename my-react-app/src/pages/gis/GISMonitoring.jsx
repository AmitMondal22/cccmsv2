import { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getDevices } from '../../api/device.api.js';
import { getCCMSList } from '../../api/ccms.api.js';
import { getCities, getZones, getWards, getStreets } from '../../api/organization.api.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import { useNavigate } from 'react-router-dom';
import {
  Eye, Wrench, Layers, MapPin, Globe, Building2, Route,
  Crosshair, Zap, Compass, RefreshCw, Server, Filter, List,
  Maximize2, Minimize2, Search, X
} from 'lucide-react';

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
    name: "Satellite Eye's View",
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
  },
];

function getMarkerColor(device) {
  if (device.health_status === 'fault' || device.connectivity_status === 'offline') return '#ef4444'; // Alert / Fault / Offline -> Red
  if (device.health_status === 'warning' || device.connectivity_status === 'warning') return '#f59e0b'; // Warning -> Amber
  if (device.light_status === 'on') return '#22c55e'; // Light ON -> Green
  return '#64748b'; // Light OFF -> Slate
}

const LIGHTBULB_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
const ALERT_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;
const CCMS_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><line x1="7" y1="7" x2="7.01" y2="7"/><line x1="7" y1="17" x2="7.01" y2="17"/><path d="M13 7h4"/><path d="M13 17h4"/></svg>`;

// Generate stylized SVG pin icon for street light markers
function createPinIcon(device, isSelected) {
  const color = getMarkerColor(device);
  const isAlertOrWarning =
    device.health_status === 'fault' ||
    device.health_status === 'warning' ||
    device.connectivity_status === 'offline' ||
    device.connectivity_status === 'warning';
  const iconSvg = isAlertOrWarning ? ALERT_SVG : LIGHTBULB_SVG;
  const selectedClass = isSelected ? 'selected' : '';

  const html = `
    <div class="normal-map-pin-wrap ${selectedClass}">
      <div class="normal-map-pin" style="background: ${color}; border-color: ${isSelected ? '#ffffff' : color}; display:flex; align-items:center; justify-content:center;">
        ${iconSvg}
      </div>
      <div class="normal-map-pin-point" style="border-top-color: ${color};"></div>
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

// Distinct CCMS Feeder Panel marker icon
function createCCMSIcon(ccms) {
  const isOnline = ccms.connectivity_status === 'online';
  const bg = isOnline ? '#2563eb' : '#475569';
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

// Helper component to programmatically pan/zoom map on selection
function MapController({ targetCenter, targetZoom, bounds, isFullscreen }) {
  const map = useMap();

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 80);
    return () => clearTimeout(t);
  }, [isFullscreen, map]);

  useEffect(() => {
    if (bounds && bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17, animate: true });
    } else if (targetCenter) {
      map.flyTo(targetCenter, targetZoom || 15, { duration: 1.2 });
    }
  }, [targetCenter, targetZoom, bounds, map]);

  return null;
}

export default function GISMonitoring() {
  const navigate = useNavigate();
  const [devices, setDevices] = useState([]);
  const [ccmsList, setCcmsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [tileLayer, setTileLayer] = useState('osm'); // Default to Street View mode
  const [markerStyle, setMarkerStyle] = useState('pins'); // 'pins' or 'dots'

  // Hierarchy State
  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [streets, setStreets] = useState([]);

  const [selectedCity, setSelectedCity] = useState('');
  const [selectedZone, setSelectedZone] = useState('');
  const [selectedWard, setSelectedWard] = useState('');
  const [selectedStreet, setSelectedStreet] = useState('');
  const [selectedCCMS, setSelectedCCMS] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  // Map Navigation State
  const [mapTarget, setMapTarget] = useState(null);
  const [mapZoom, setMapZoom] = useState(14);
  const [mapBounds, setMapBounds] = useState(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState(new Date());

  // Full-page in-map overlay controls ('filter' | 'list' | null)
  const [activeOverlay, setActiveOverlay] = useState(null);
  const [listTab, setListTab] = useState('devices');
  const [listSearch, setListSearch] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Initial Load & Silent Periodic Refresh
  const fetchHierarchy = async () => {
    try {
      const [cityRes, zoneRes, wardRes, streetRes] = await Promise.all([
        getCities(),
        getZones(),
        getWards(),
        getStreets(),
      ]);
      setCities(cityRes.data || []);
      setZones(zoneRes.data || []);
      setWards(wardRes.data || []);
      setStreets(streetRes.data || []);
    } catch (e) {
      console.error('Failed to load hierarchy data', e);
    }
  };

  const fetchDevices = async (silent = false) => {
    if (!silent) setLoading(true);
    setIsSyncing(true);
    try {
      const [res, ccmsRes] = await Promise.all([
        getDevices({ limit: 500 }),
        getCCMSList().catch(() => ({ data: [] })),
      ]);
      const devList = res.data.data || [];
      setDevices(devList);
      const cList = ccmsRes.data?.data || ccmsRes.data || [];
      setCcmsList(Array.isArray(cList) ? cList : []);
      setLastSyncTime(new Date());
    } catch (e) {
      console.error('Failed to fetch devices', e);
    }
    if (!silent) setLoading(false);
    setTimeout(() => setIsSyncing(false), 500);
  };

  useEffect(() => {
    fetchHierarchy();
    fetchDevices(false);

    let interval = null;
    if (autoRefresh) {
      interval = setInterval(() => {
        fetchDevices(true);
        fetchHierarchy();
      }, 5000); // Live poll every 5s for auto-reflection of seed/database changes
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [autoRefresh]);

  // Filter Zones by selected City
  const filteredZones = useMemo(() => {
    if (!selectedCity) return zones;
    return zones.filter(z => String(z.city_id) === String(selectedCity));
  }, [zones, selectedCity]);

  // Filter Wards by selected Zone
  const filteredWards = useMemo(() => {
    if (!selectedZone) return wards;
    return wards.filter(w => String(w.zone_id) === String(selectedZone));
  }, [wards, selectedZone]);

  // Filter Streets by selected Ward
  const filteredStreets = useMemo(() => {
    if (!selectedWard) return streets;
    return streets.filter(s => String(s.ward_id) === String(selectedWard));
  }, [streets, selectedWard]);

  // Handle City Change
  const handleCityChange = (e) => {
    const cityId = e.target.value;
    setSelectedCity(cityId);
    setSelectedZone('');
    setSelectedWard('');
    setSelectedStreet('');
    setSelectedCCMS('');
    setSelectedDeviceId('');

    if (!cityId) {
      resetViewToBounds(devices);
      return;
    }

    const matched = devices.filter(d => String(d.street?.ward?.zone?.city_id) === String(cityId));
    recalculateBounds(matched);
  };

  // Handle Zone Change
  const handleZoneChange = (e) => {
    const zoneId = e.target.value;
    setSelectedZone(zoneId);
    setSelectedWard('');
    setSelectedStreet('');
    setSelectedCCMS('');
    setSelectedDeviceId('');

    if (!zoneId) {
      if (selectedCity) {
        const matched = devices.filter(d => String(d.street?.ward?.zone?.city_id) === String(selectedCity));
        recalculateBounds(matched);
      } else {
        resetViewToBounds(devices);
      }
      return;
    }

    const matched = devices.filter(d => String(d.street?.ward?.zone_id) === String(zoneId));
    recalculateBounds(matched);
  };

  // Handle Ward Change
  const handleWardChange = (e) => {
    const wardId = e.target.value;
    setSelectedWard(wardId);
    setSelectedStreet('');
    setSelectedCCMS('');
    setSelectedDeviceId('');

    if (!wardId) {
      if (selectedZone) {
        const matched = devices.filter(d => String(d.street?.ward?.zone_id) === String(selectedZone));
        recalculateBounds(matched);
      }
      return;
    }

    const matched = devices.filter(d => String(d.street?.ward_id) === String(wardId));
    recalculateBounds(matched);
  };

  // Handle Street Change
  const handleStreetChange = (e) => {
    const streetId = e.target.value;
    setSelectedStreet(streetId);
    setSelectedCCMS('');
    setSelectedDeviceId('');

    if (!streetId) {
      if (selectedWard) {
        const matched = devices.filter(d => String(d.street?.ward_id) === String(selectedWard));
        recalculateBounds(matched);
      }
      return;
    }

    const matched = devices.filter(d => String(d.street_id) === String(streetId));
    recalculateBounds(matched);
  };

  // Handle CCMS Change
  const handleCCMSChange = (e) => {
    const ccmsId = e.target.value;
    setSelectedCCMS(ccmsId);
    setSelectedDeviceId('');

    if (!ccmsId) {
      const matched = devices.filter(d => {
        if (selectedCity && String(d.street?.ward?.zone?.city_id) !== String(selectedCity)) return false;
        if (selectedZone && String(d.street?.ward?.zone_id) !== String(selectedZone)) return false;
        if (selectedWard && String(d.street?.ward_id) !== String(selectedWard)) return false;
        if (selectedStreet && String(d.street_id) !== String(selectedStreet)) return false;
        return true;
      });
      recalculateBounds(matched);
      return;
    }

    const matched = devices.filter(d => String(d.ccms_id || d.dcu?.ccms_id || '') === String(ccmsId));
    const ccmsObj = ccmsList.find(c => String(c.id) === String(ccmsId));
    const validMatched = matched.filter(d => d.latitude && d.longitude);
    if (validMatched.length > 0) {
      const latLngs = validMatched.map(d => [parseFloat(d.latitude), parseFloat(d.longitude)]);
      if (ccmsObj && ccmsObj.latitude && ccmsObj.longitude) {
        latLngs.push([parseFloat(ccmsObj.latitude), parseFloat(ccmsObj.longitude)]);
      }
      setMapTarget(null);
      setMapBounds(latLngs);
    } else if (ccmsObj && ccmsObj.latitude && ccmsObj.longitude) {
      setMapBounds(null);
      setMapTarget([parseFloat(ccmsObj.latitude), parseFloat(ccmsObj.longitude)]);
      setMapZoom(17);
    }
  };

  // Handle Single Device Select
  const handleDeviceSelect = (e) => {
    const devId = e.target.value;
    setSelectedDeviceId(devId);
    if (!devId) return;

    const dev = devices.find(d => String(d.id) === String(devId));
    if (dev && dev.latitude && dev.longitude) {
      setMapBounds(null);
      setMapTarget([parseFloat(dev.latitude), parseFloat(dev.longitude)]);
      setMapZoom(18);
    }
  };

  // Recalculate bounds from matched devices
  const recalculateBounds = (devList) => {
    const valid = devList.filter(d => d.latitude && d.longitude);
    if (valid.length === 0) return;
    if (valid.length === 1) {
      setMapBounds(null);
      setMapTarget([parseFloat(valid[0].latitude), parseFloat(valid[0].longitude)]);
      setMapZoom(17);
      return;
    }

    const latLngs = valid.map(d => [parseFloat(d.latitude), parseFloat(d.longitude)]);
    setMapTarget(null);
    setMapBounds(latLngs);
  };

  const resetViewToBounds = (devList) => {
    const valid = devList.filter(d => d.latitude && d.longitude);
    if (valid.length > 0) {
      recalculateBounds(valid);
    } else {
      setMapTarget([22.5726, 88.3639]);
      setMapZoom(14);
    }
  };

  // Available CCMS options filtered by selected hierarchy (City / Zone / Ward / Street)
  const availableCCMSOptions = useMemo(() => {
    if (!selectedCity && !selectedZone && !selectedWard && !selectedStreet) {
      return ccmsList;
    }
    const matchingCcmsIds = new Set(
      devices
        .filter(d => {
          if (selectedCity && String(d.street?.ward?.zone?.city_id) !== String(selectedCity)) return false;
          if (selectedZone && String(d.street?.ward?.zone_id) !== String(selectedZone)) return false;
          if (selectedWard && String(d.street?.ward_id) !== String(selectedWard)) return false;
          if (selectedStreet && String(d.street_id) !== String(selectedStreet)) return false;
          return true;
        })
        .map(d => String(d.ccms_id || d.dcu?.ccms_id || ''))
        .filter(Boolean)
    );
    return ccmsList.filter(c => matchingCcmsIds.has(String(c.id)));
  }, [ccmsList, devices, selectedCity, selectedZone, selectedWard, selectedStreet]);

  // Visible CCMS panels on the map
  const visibleCCMSList = useMemo(() => {
    return availableCCMSOptions.filter(c => {
      if (selectedCCMS && String(c.id) !== String(selectedCCMS)) return false;
      return true;
    });
  }, [availableCCMSOptions, selectedCCMS]);

  // Filtered devices based on all dropdowns + status pills
  const filteredDevices = useMemo(() => {
    return devices.filter(d => {
      if (selectedCity && String(d.street?.ward?.zone?.city_id) !== String(selectedCity)) return false;
      if (selectedZone && String(d.street?.ward?.zone_id) !== String(selectedZone)) return false;
      if (selectedWard && String(d.street?.ward_id) !== String(selectedWard)) return false;
      if (selectedStreet && String(d.street_id) !== String(selectedStreet)) return false;
      if (selectedCCMS && String(d.ccms_id || d.dcu?.ccms_id || '') !== String(selectedCCMS)) return false;
      if (selectedDeviceId && String(d.id) !== String(selectedDeviceId)) return false;

      if (statusFilter === 'All') return true;
      if (statusFilter === 'Online') return d.connectivity_status === 'online';
      if (statusFilter === 'Offline') return d.connectivity_status === 'offline';
      if (statusFilter === 'Light ON') return d.light_status === 'on';
      if (statusFilter === 'Light OFF') return d.light_status === 'off';
      if (statusFilter === 'Fault') return d.health_status === 'fault';
      return true;
    }).filter(d => d.latitude && d.longitude);
  }, [devices, selectedCity, selectedZone, selectedWard, selectedStreet, selectedCCMS, selectedDeviceId, statusFilter]);

  // Hierarchy statistics for currently filtered view
  const stats = useMemo(() => {
    const total = filteredDevices.length;
    const online = filteredDevices.filter(d => d.connectivity_status === 'online').length;
    const on = filteredDevices.filter(d => d.light_status === 'on').length;
    const fault = filteredDevices.filter(d => d.health_status === 'fault' || d.connectivity_status === 'offline').length;
    const totalPowerKw = filteredDevices
      .filter(d => d.light_status === 'on')
      .reduce((sum, d) => sum + parseFloat(d.latestState?.real_power || 0), 0) / 1000;

    return { total, online, on, fault, totalPowerKw: totalPowerKw.toFixed(2) };
  }, [filteredDevices]);

  const activeTileConfig = TILE_PROVIDERS.find(t => t.id === tileLayer) || TILE_PROVIDERS[0];
  const initialCenter = [22.5535, 88.3518];

  const activeFilterCount =
    [selectedCity, selectedZone, selectedWard, selectedStreet, selectedCCMS, selectedDeviceId].filter(Boolean).length +
    (statusFilter !== 'All' ? 1 : 0);

  const clearAllFilters = () => {
    setSelectedCity('');
    setSelectedZone('');
    setSelectedWard('');
    setSelectedStreet('');
    setSelectedCCMS('');
    setSelectedDeviceId('');
    setStatusFilter('All');
    resetViewToBounds(devices);
  };

  const listSearchLower = listSearch.trim().toLowerCase();
  const listDevices = useMemo(
    () =>
      filteredDevices.filter(
        (d) =>
          !listSearchLower ||
          (d.uid || '').toLowerCase().includes(listSearchLower) ||
          (d.name || '').toLowerCase().includes(listSearchLower) ||
          (d.street?.name || '').toLowerCase().includes(listSearchLower)
      ),
    [filteredDevices, listSearchLower]
  );

  const listCcms = useMemo(
    () =>
      availableCCMSOptions.filter(
        (c) =>
          !listSearchLower ||
          (c.uid || '').toLowerCase().includes(listSearchLower) ||
          (c.name || '').toLowerCase().includes(listSearchLower)
      ),
    [availableCCMSOptions, listSearchLower]
  );

  const flyToDevice = (dev) => {
    setSelectedDeviceId(String(dev.id));
    if (dev.latitude && dev.longitude) {
      setMapBounds(null);
      setMapTarget([parseFloat(dev.latitude), parseFloat(dev.longitude)]);
      setMapZoom(18);
    }
  };

  const flyToCcms = (ccmsObj) => {
    const idStr = String(ccmsObj.id);
    setSelectedCCMS(idStr);
    setSelectedDeviceId('');
    const matched = devices.filter(
      (d) => String(d.ccms_id || d.dcu?.ccms_id || '') === idStr && d.latitude && d.longitude
    );
    if (matched.length > 0) {
      const latLngs = matched.map((d) => [parseFloat(d.latitude), parseFloat(d.longitude)]);
      if (ccmsObj.latitude && ccmsObj.longitude) {
        latLngs.push([parseFloat(ccmsObj.latitude), parseFloat(ccmsObj.longitude)]);
      }
      setMapTarget(null);
      setMapBounds(latLngs);
    } else if (ccmsObj.latitude && ccmsObj.longitude) {
      setMapBounds(null);
      setMapTarget([parseFloat(ccmsObj.latitude), parseFloat(ccmsObj.longitude)]);
      setMapZoom(17);
    }
  };

  const renderDevicePopup = (device) => {
    const state = device.latestState;
    return (
      <Popup>
        <div style={{ minWidth: 230, padding: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)' }}>{device.uid}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{device.name}</div>
            </div>
            <StatusBadge value={device.light_status} type="light" />
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, background: 'var(--bg-secondary)', padding: '3px 6px', borderRadius: 4 }}>
            {device.street?.ward?.zone?.city?.name || 'City'} &rsaquo; {device.street?.ward?.zone?.name || 'Zone'} &rsaquo; {device.street?.ward?.name || 'Ward'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11, background: 'var(--bg-secondary)', padding: 8, borderRadius: 6, marginBottom: 10 }}>
            <div>Voltage: <strong style={{ color: '#38bdf8' }}>{state?.voltage ?? '—'} V</strong></div>
            <div>Current: <strong style={{ color: '#22c55e' }}>{state?.current ?? '—'} A</strong></div>
            <div>Power: <strong style={{ color: '#f97316' }}>{state?.real_power ?? '—'} W</strong></div>
            <div>PF: <strong style={{ color: 'var(--text-primary)' }}>{state?.pf ?? '—'}</strong></div>
            <div>Energy: <strong style={{ color: '#a855f7' }}>{state?.kwh ?? '—'} kWh</strong></div>
            <div>Status: <strong style={{ color: device.connectivity_status === 'online' ? '#22c55e' : '#ef4444' }}>{device.connectivity_status}</strong></div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => navigate(`/devices/${device.id}`)}
              style={{ flex: 1, justifyContent: 'center', fontSize: 11 }}
            >
              <Eye size={12} /> Diagnostics
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/maintenance')}
              style={{ flex: 1, justifyContent: 'center', fontSize: 11 }}
            >
              <Wrench size={12} /> Ticket
            </button>
          </div>
        </div>
      </Popup>
    );
  };

  const overlayCardStyle = {
    background: 'rgba(15, 23, 42, 0.88)',
    backdropFilter: 'blur(10px)',
    color: '#f8fafc',
    border: '1px solid rgba(148, 163, 184, 0.25)',
    borderRadius: 12,
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.35)',
  };

  const containerStyle = isFullscreen
    ? { position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: 2000, overflow: 'hidden', background: 'var(--bg-primary)' }
    : { position: 'relative', margin: '-24px', width: 'calc(100% + 48px)', height: 'calc(100vh - 60px)', minHeight: 560, overflow: 'hidden' };

  return (
    <div style={containerStyle}>
      {/* ── Full-Page Interactive Leaflet Map ── */}
      {loading ? (
        <div className="loading-spinner" style={{ height: '100%' }}><div className="spinner" /> Loading Map Telemetry...</div>
      ) : (
        <div style={{ height: '100%', width: '100%', position: 'relative' }}>
          <MapContainer
            center={initialCenter}
            zoom={14}
            style={{ height: '100%', width: '100%' }}
          >
            {/* Tile Layer */}
            <TileLayer
              key={activeTileConfig.id}
              attribution={activeTileConfig.attribution}
              url={activeTileConfig.url}
              maxZoom={19}
            />

            {/* Dynamic View Controller */}
            <MapController targetCenter={mapTarget} targetZoom={mapZoom} bounds={mapBounds} isFullscreen={isFullscreen} />

            {/* Street Feeder Lines: CCMS -> Light 1 -> Light 2 -> ... */}
            {visibleCCMSList
              .filter(c => c.latitude != null && c.longitude != null && !isNaN(parseFloat(c.latitude)) && !isNaN(parseFloat(c.longitude)))
              .map(ccms => {
                const cLat = parseFloat(ccms.latitude);
                const cLng = parseFloat(ccms.longitude);
                const phaseColors = { R: '#ef4444', Y: '#f59e0b', B: '#3b82f6' };
                const ccmsDevs = filteredDevices.filter(
                  d => String(d.ccms_id || d.dcu?.ccms_id || '') === String(ccms.id)
                );
                return ['R', 'Y', 'B'].map(ph => {
                  const remaining = ccmsDevs
                    .filter(d => (d.phase || 'R') === ph && d.latitude != null && d.longitude != null)
                    .map(d => ({ ...d, lat: parseFloat(d.latitude), lng: parseFloat(d.longitude) }))
                    .filter(d => !isNaN(d.lat) && !isNaN(d.lng));
                  if (remaining.length === 0) return null;

                  // Nearest-neighbor chain: CCMS -> closest device -> next closest device -> ...
                  const positions = [[cLat, cLng]];
                  let curLat = cLat;
                  let curLng = cLng;
                  while (remaining.length > 0) {
                    let bestIdx = 0;
                    let bestDist = Infinity;
                    for (let i = 0; i < remaining.length; i++) {
                      const d = Math.hypot(remaining[i].lat - curLat, remaining[i].lng - curLng);
                      if (d < bestDist) {
                        bestDist = d;
                        bestIdx = i;
                      }
                    }
                    const [nextDev] = remaining.splice(bestIdx, 1);
                    positions.push([nextDev.lat, nextDev.lng]);
                    curLat = nextDev.lat;
                    curLng = nextDev.lng;
                  }

                  return (
                    <Polyline
                      key={`line-${ccms.id}-${ph}`}
                      positions={positions}
                      pathOptions={{
                        color: phaseColors[ph],
                        weight: 3,
                        opacity: 0.85,
                        dashArray: '6 4',
                      }}
                    />
                  );
                });
              })}

            {/* CCMS Feeder Panel Markers */}
            {visibleCCMSList
              .filter(c => c.latitude != null && c.longitude != null && !isNaN(parseFloat(c.latitude)) && !isNaN(parseFloat(c.longitude)))
              .map(ccms => {
                const cPos = [parseFloat(ccms.latitude), parseFloat(ccms.longitude)];
                const isOnline = ccms.connectivity_status === 'online';
                return (
                  <Marker
                    key={`ccms-${ccms.id}`}
                    position={cPos}
                    icon={createCCMSIcon(ccms)}
                  >
                    <Popup>
                      <div style={{ minWidth: 210, padding: 4 }}>
                        <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--text-primary)' }}>{ccms.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 8 }}>{ccms.uid} · CCMS Feeder Panel</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11, background: 'var(--bg-secondary)', padding: 8, borderRadius: 6, marginBottom: 10 }}>
                          <div>Status: <strong style={{ color: isOnline ? '#22c55e' : '#ef4444' }}>{isOnline ? 'Online' : 'Offline'}</strong></div>
                          <div>Mode: <strong>{(ccms.schedule_mode || 'manual').toUpperCase()}</strong></div>
                          <div>Capacity: <strong>{ccms.panel_capacity_kva || '—'} kVA</strong></div>
                          <div>Devices: <strong>{ccms.device_count ?? 0}</strong></div>
                        </div>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => navigate(`/ccms/${ccms.id}`)}
                          style={{ width: '100%', justifyContent: 'center', fontSize: 11 }}
                        >
                          Open CCMS Dashboard
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

            {/* Markers */}
            {filteredDevices.map(device => {
              const markerColor = getMarkerColor(device);
              const isSelected = String(device.id) === String(selectedDeviceId);
              const latLng = [parseFloat(device.latitude), parseFloat(device.longitude)];

              if (markerStyle === 'pins') {
                return (
                  <Marker
                    key={device.id}
                    position={latLng}
                    icon={createPinIcon(device, isSelected)}
                  >
                    {renderDevicePopup(device)}
                  </Marker>
                );
              }

              return (
                <CircleMarker
                  key={device.id}
                  center={latLng}
                  radius={isSelected ? 11 : 7}
                  pathOptions={{
                    fillColor: markerColor,
                    color: isSelected ? '#ffffff' : markerColor,
                    fillOpacity: 0.95,
                    weight: isSelected ? 3 : 2,
                    opacity: 1,
                  }}
                >
                  {renderDevicePopup(device)}
                </CircleMarker>
              );
            })}
          </MapContainer>

          {/* ── Top-Left In-Map Controls: Title + Filter Icon + List Select Icon ── */}
          <div
            style={{
              position: 'absolute',
              top: 12,
              left: 54,
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              maxWidth: 'calc(100% - 460px)',
            }}
          >
            <div style={{ ...overlayCardStyle, padding: '7px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontWeight: 800, fontSize: 13 }}>GIS Monitoring &amp; Eye&apos;s View</span>
              <span style={{ fontSize: 11, color: '#22c55e', fontWeight: 700 }}>{stats.online}/{stats.total} Online</span>
              <span style={{ fontSize: 11, color: '#fbbf24', fontWeight: 700 }}>{stats.totalPowerKw} kW</span>
            </div>

            <button
              type="button"
              onClick={() => setActiveOverlay((v) => (v === 'filter' ? null : 'filter'))}
              title="Filter Hierarchy & Status"
              style={{
                ...overlayCardStyle,
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 700,
                background: activeOverlay === 'filter' ? '#2563eb' : overlayCardStyle.background,
              }}
            >
              <Filter size={14} /> Filter
              {activeFilterCount > 0 && (
                <span style={{ background: '#ef4444', color: '#fff', borderRadius: 99, padding: '1px 6px', fontSize: 10.5 }}>
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveOverlay((v) => (v === 'list' ? null : 'list'))}
              title="Select Device or CCMS from List"
              style={{
                ...overlayCardStyle,
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 700,
                background: activeOverlay === 'list' ? '#2563eb' : overlayCardStyle.background,
              }}
            >
              <List size={14} /> List ({filteredDevices.length})
            </button>
          </div>

          {/* ── Top-Right In-Map Controls: Map Mode, Markers, Live Sync, Reset, Fullscreen ── */}
          <div
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            <div style={{ ...overlayCardStyle, padding: 4, display: 'flex', gap: 4 }}>
              {TILE_PROVIDERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTileLayer(t.id)}
                  style={{
                    border: 'none',
                    borderRadius: 8,
                    padding: '5px 10px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: tileLayer === t.id ? '#2563eb' : 'transparent',
                    color: '#f8fafc',
                  }}
                >
                  {t.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setMarkerStyle(markerStyle === 'pins' ? 'dots' : 'pins')}
              title="Toggle Pin / Dot Markers"
              style={{ ...overlayCardStyle, padding: '7px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600 }}
            >
              <MapPin size={13} /> {markerStyle === 'pins' ? 'Pins' : 'Dots'}
            </button>

            <button
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
              title="Toggle Live Auto-Refresh (5s)"
              style={{ ...overlayCardStyle, padding: '7px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600 }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: autoRefresh ? '#22c55e' : '#64748b' }} />
              {autoRefresh ? 'Live' : 'Paused'}
            </button>

            <button
              type="button"
              onClick={() => { fetchDevices(false); fetchHierarchy(); }}
              title="Refresh Map Data"
              style={{ ...overlayCardStyle, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
            >
              <RefreshCw size={13} className={isSyncing ? 'spin' : ''} />
            </button>

            <button
              type="button"
              onClick={() => resetViewToBounds(filteredDevices)}
              title="Fit View to Filtered Devices"
              style={{ ...overlayCardStyle, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
            >
              <Compass size={13} />
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
              style={{ ...overlayCardStyle, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>

          {/* ── In-Map Floating Filter Drawer ── */}
          {activeOverlay === 'filter' && (
            <div
              style={{
                ...overlayCardStyle,
                position: 'absolute',
                top: 58,
                left: 54,
                width: 320,
                maxHeight: 'calc(100% - 120px)',
                overflowY: 'auto',
                zIndex: 1000,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(148,163,184,0.2)', paddingBottom: 8 }}>
                <span style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Filter size={14} color="#60a5fa" /> Filter Map Hierarchy
                </span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {activeFilterCount > 0 && (
                    <button type="button" onClick={clearAllFilters} style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                      Clear All
                    </button>
                  )}
                  <button type="button" onClick={() => setActiveOverlay(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 2 }}>
                    <X size={15} />
                  </button>
                </div>
              </div>

              <div>
                <label className="form-label" style={{ color: '#cbd5e1', fontSize: 11 }}><Globe size={11} /> City</label>
                <select className="form-select" value={selectedCity} onChange={handleCityChange}>
                  <option value="">All Cities</option>
                  {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ color: '#cbd5e1', fontSize: 11 }}><Building2 size={11} /> Zone</label>
                <select className="form-select" value={selectedZone} onChange={handleZoneChange}>
                  <option value="">All Zones</option>
                  {filteredZones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ color: '#cbd5e1', fontSize: 11 }}><MapPin size={11} /> Ward</label>
                <select className="form-select" value={selectedWard} onChange={handleWardChange}>
                  <option value="">All Wards</option>
                  {filteredWards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ color: '#cbd5e1', fontSize: 11 }}><Route size={11} /> Street</label>
                <select className="form-select" value={selectedStreet} onChange={handleStreetChange}>
                  <option value="">All Streets</option>
                  {filteredStreets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ color: '#cbd5e1', fontSize: 11 }}><Server size={11} /> CCMS</label>
                <select className="form-select" value={selectedCCMS} onChange={handleCCMSChange}>
                  <option value="">All CCMS</option>
                  {availableCCMSOptions.map(c => (
                    <option key={c.id} value={c.id}>{c.uid ? `${c.uid} - ${c.name}` : c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ color: '#cbd5e1', fontSize: 11 }}>Status Filter</label>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {FILTER_OPTIONS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`btn btn-sm ${statusFilter === f ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setStatusFilter(f)}
                      style={{ fontSize: 11, padding: '3px 8px' }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── In-Map Floating List Select Drawer ── */}
          {activeOverlay === 'list' && (
            <div
              style={{
                ...overlayCardStyle,
                position: 'absolute',
                top: 58,
                left: 54,
                width: 330,
                maxHeight: 'calc(100% - 120px)',
                zIndex: 1000,
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <List size={14} color="#60a5fa" /> Select on Map
                </span>
                <button type="button" onClick={() => setActiveOverlay(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 2 }}>
                  <X size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${listTab === 'devices' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setListTab('devices')}
                  style={{ flex: 1, fontSize: 11.5 }}
                >
                  Devices ({listDevices.length})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${listTab === 'ccms' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setListTab('ccms')}
                  style={{ flex: 1, fontSize: 11.5 }}
                >
                  CCMS ({listCcms.length})
                </button>
              </div>

              <div style={{ position: 'relative' }}>
                <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder={listTab === 'devices' ? 'Search device UID or name...' : 'Search CCMS UID or name...'}
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  style={{ paddingLeft: 28, fontSize: 12 }}
                />
              </div>

              <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 360 }}>
                {listTab === 'devices' ? (
                  listDevices.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: 16 }}>No matching devices</div>
                  ) : (
                    listDevices.map((d) => {
                      const active = String(selectedDeviceId) === String(d.id);
                      return (
                        <div
                          key={d.id}
                          onClick={() => flyToDevice(d)}
                          style={{
                            padding: '7px 9px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            background: active ? 'rgba(37,99,235,0.35)' : 'rgba(255,255,255,0.05)',
                            border: active ? '1px solid #60a5fa' : '1px solid transparent',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.uid}</div>
                            <div style={{ fontSize: 10.5, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {d.name} {d.street?.name ? `· ${d.street.name}` : ''}
                            </div>
                          </div>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: getMarkerColor(d), flexShrink: 0 }} />
                        </div>
                      );
                    })
                  )
                ) : listCcms.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: 16 }}>No matching CCMS</div>
                ) : (
                  listCcms.map((c) => {
                    const active = String(selectedCCMS) === String(c.id);
                    return (
                      <div
                        key={c.id}
                        onClick={() => flyToCcms(c)}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 8,
                          cursor: 'pointer',
                          background: active ? 'rgba(37,99,235,0.35)' : 'rgba(255,255,255,0.05)',
                          border: active ? '1px solid #60a5fa' : '1px solid transparent',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 700 }}>{c.uid}</div>
                          <div style={{ fontSize: 10.5, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                        </div>
                        <span style={{ fontSize: 10.5, color: c.connectivity_status === 'online' ? '#22c55e' : '#94a3b8', fontWeight: 700 }}>
                          {c.device_count ?? 0} dev
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ── Bottom-Left Compact Legend ── */}
          <div
            style={{
              ...overlayCardStyle,
              position: 'absolute',
              bottom: 16,
              left: 14,
              zIndex: 1000,
              padding: '6px 12px',
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 11,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} /> Light ON ({stats.on})
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#64748b' }} /> Light OFF
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444' }} /> Fault / Offline ({stats.fault})
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 9, height: 9, borderRadius: 2, background: '#2563eb' }} /> CCMS ({visibleCCMSList.length})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
