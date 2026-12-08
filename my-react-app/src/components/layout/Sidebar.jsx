import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Map, FolderKanban, Building2, Globe,
  MapPin, Route, Cpu, Activity, Stethoscope, Bell, Zap,
  Clock, Wrench, ClipboardList, History, BarChart3,
  FileText, Users, Shield, ScrollText, Settings,
  ChevronDown, LogOut, Radio, Network, Server, Layers,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import magikLogo from '../../assets/MAGIK_LIGHTING_transparent.webp';

// Direct top-level navigation items (no accordion submenu)
const topNavItems = [
  { to: '/',    icon: LayoutDashboard, label: 'Command Center', permission: 'dashboard' },
  { to: '/gis', icon: Map,             label: 'GIS Monitoring', permission: 'gis' },
];

// Collapsible accordion menu sections
const accordionGroups = [
  {
    id: 'org',
    title: 'Location',
    icon: Building2,
    items: [
      { to: '/org/projects', icon: FolderKanban, label: 'Projects',        permission: 'location' },
      { to: '/org/cities',   icon: Globe,        label: 'Cities',          permission: 'location' },
      { to: '/org/zones',    icon: Building2,    label: 'Zones',           permission: 'location' },
      { to: '/org/wards',    icon: MapPin,       label: 'Wards',           permission: 'location' },
      { to: '/org/streets',  icon: Route,        label: 'Streets / Areas', permission: 'location' },
    ],
  },
  {
    id: 'ccms',
    title: 'CCMS Network',
    icon: Network,
    items: [
      { to: '/ccms', icon: Network, label: 'CCMS Stations', permission: 'ccms' },
    ],
  },
  {
    id: 'devices',
    title: 'Devices & Telemetry',
    icon: Cpu,
    items: [
      { to: '/devices',      icon: Cpu,         label: 'All Devices',        permission: 'devices' },
      { to: '/devices/live', icon: Activity,    label: 'Live Monitoring',    permission: 'devices' },
      { to: '/devices/diag', icon: Stethoscope, label: 'Device Diagnostics', permission: 'devices' },
      { to: '/fota',         icon: Radio,       label: 'FOTA & Firmware',    permission: 'devices' },
    ],
  },
  {
    id: 'alerts',
    title: 'Fault & Alerts',
    icon: Bell,
    badgeKey: 'alerts',
    items: [
      { to: '/alerts',      icon: AlertTriangle, label: 'Active Faults', badgeKey: 'alerts', permission: 'alerts' },
      { to: '/alert-rules', icon: Shield,        label: 'Alert Rules',   permission: 'alerts' },
    ],
  },
  {
    id: 'energy',
    title: 'Energy & Historical',
    icon: Zap,
    items: [
      { to: '/energy',    icon: Zap,   label: 'Energy Analytics', permission: 'energy' },
      { to: '/run-hours', icon: Clock, label: 'Running Hours',    permission: 'energy' },
    ],
  },
  {
    id: 'maintenance',
    title: 'Maintenance & Jobs',
    icon: Wrench,
    items: [
      { to: '/maintenance',         icon: Wrench,        label: 'Tickets',             permission: 'maintenance' },
      { to: '/maintenance/my-work', icon: ClipboardList, label: 'Technician Jobs',     permission: 'maintenance' },
      { to: '/maintenance/history', icon: History,       label: 'Maintenance History', permission: 'maintenance' },
    ],
  },
  {
    id: 'reports',
    title: 'Reports & Analytics',
    icon: BarChart3,
    items: [
      { to: '/reports/city',           icon: Globe,         label: 'City Reports',          permission: 'reports' },
      { to: '/reports/zone',           icon: Building2,     label: 'Zone Reports',          permission: 'reports' },
      { to: '/reports/ward',           icon: MapPin,        label: 'Ward Reports',          permission: 'reports' },
      { to: '/reports/ccms',           icon: Network,       label: 'CCMS Reports',          permission: 'reports' },
      { to: '/reports/device',         icon: FileText,      label: 'Device Reports',        permission: 'reports' },
      { to: '/reports/device-changes', icon: History,       label: 'Device Change Reports', permission: 'reports' },
      { to: '/reports/light-on-off',   icon: Clock,         label: 'Light ON/OFF Report',   permission: 'reports' },
      { to: '/reports/energy',         icon: Zap,           label: 'Energy Reports',        permission: 'reports' },
      { to: '/reports/fault',          icon: AlertTriangle, label: 'Fault Reports',         permission: 'reports' },
      { to: '/reports/maintenance',    icon: Wrench,        label: 'Maintenance Reports',   permission: 'reports' },
    ],
  },
  {
    id: 'admin',
    title: 'Administration',
    icon: Settings,
    items: [
      { to: '/admin/users',    icon: Users,      label: 'Users & Roles',   permission: 'users' },
      { to: '/admin/audit',    icon: ScrollText, label: 'Audit Logs',      permission: 'admin' },
      { to: '/admin/settings', icon: Settings,   label: 'System Settings', permission: 'admin' },
    ],
  },
];

// Flatten all navigable items once for single active detection
const allNavItems = [
  ...topNavItems,
  ...accordionGroups.flatMap(g => g.items),
];

/**
 * Accurately determines the SINGLE active item matching current URL.
 * Guarantees that only ONE menu item is highlighted active at a time.
 */
function getActiveItemTo(allItems, currentPath, currentSearch) {
  const currentFull = currentPath + (currentSearch || '');

  // 1. Exact full URL match (path + query parameters)
  for (const item of allItems) {
    if (item.to === currentFull) return item.to;
  }

  // 2. Query search matching: if URL has query params, find matching parameterized item
  if (currentSearch) {
    for (const item of allItems) {
      const [path, query] = item.to.split('?');
      if (path === currentPath && query && currentSearch.includes(query)) {
        return item.to;
      }
    }
  }

  // 3. Exact pathname match without query parameters
  for (const item of allItems) {
    const [path, query] = item.to.split('?');
    if (!query && path === currentPath) {
      return item.to;
    }
  }

  // 4. Detail page fallback (e.g. /devices/:id matches /devices, /ccms/:id matches /ccms)
  let bestMatch = null;
  let bestLength = 0;
  for (const item of allItems) {
    const [path] = item.to.split('?');
    if (path !== '/' && currentPath.startsWith(path + '/')) {
      if (path.length > bestLength) {
        bestLength = path.length;
        bestMatch = item.to;
      }
    }
  }

  return bestMatch;
}

export default function Sidebar({ collapsed, onExpand, alertCount = 0 }) {
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();

  const visibleTopNavItems = useMemo(
    () => topNavItems.filter(item => hasPermission(item.permission)),
    [hasPermission]
  );

  const visibleAccordionGroups = useMemo(
    () => accordionGroups
      .map(g => ({ ...g, items: g.items.filter(item => hasPermission(item.permission)) }))
      .filter(g => g.items.length > 0),
    [hasPermission]
  );

  const visibleAllItems = useMemo(
    () => [...visibleTopNavItems, ...visibleAccordionGroups.flatMap(g => g.items)],
    [visibleTopNavItems, visibleAccordionGroups]
  );

  // Find the single active item URL
  const activeTo = useMemo(() => {
    return getActiveItemTo(visibleAllItems, location.pathname, location.search);
  }, [visibleAllItems, location.pathname, location.search]);

  // Find which accordion section currently owns the active item
  const activeSectionId = useMemo(() => {
    for (const group of visibleAccordionGroups) {
      if (group.items.some(item => item.to === activeTo)) {
        return group.id;
      }
    }
    return null;
  }, [visibleAccordionGroups, activeTo]);

  // Accordion mode: ONLY ONE section is open and active at a time
  const [openSection, setOpenSection] = useState(activeSectionId);

  // Auto-sync open accordion when route changes (close accordion if top-level route)
  useEffect(() => {
    setOpenSection(activeSectionId || null);
  }, [activeSectionId]);

  // Handle section header click:
  // - If collapsed, expand the sidebar
  // - Accordion behavior: clicking a section opens it and closes all other sections
  const handleToggleSection = (sectionId) => {
    if (collapsed && onExpand) {
      onExpand();
    }
    setOpenSection(prev => (prev === sectionId ? null : sectionId));
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Brand Logo (Centered) */}
      <Link
        to="/"
        className="sidebar-logo"
        onClick={() => setOpenSection(null)}
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: collapsed ? '12px 6px' : '14px 16px',
        }}
      >
        <img
          src={magikLogo}
          alt="Magik Lighting"
          style={{
            height: collapsed ? 28 : 44,
            width: 'auto',
            maxWidth: collapsed ? 40 : 175,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </Link>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {/* Top Direct Items */}
        {visibleTopNavItems.map((item) => {
          const Icon = item.icon;
          const active = item.to === activeTo;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-item ${active ? 'active' : ''}`}
              title={collapsed ? item.label : undefined}
              onClick={() => setOpenSection(null)}
            >
              <span className="nav-item-icon">
                <Icon size={16} />
              </span>
              <span className="nav-item-label">{item.label}</span>
            </Link>
          );
        })}

        <div className="sidebar-divider" />

        {/* Collapsible Accordion Groups */}
        {visibleAccordionGroups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = openSection === group.id;
          const hasActiveItem = group.id === activeSectionId;
          const groupBadge = group.badgeKey === 'alerts' && alertCount > 0 ? alertCount : null;

          return (
            <div key={group.id} className="sidebar-group">
              {/* Accordion Section Header */}
              <button
                type="button"
                className={`sidebar-group-btn ${isOpen ? 'open' : ''} ${hasActiveItem ? 'has-active' : ''}`}
                onClick={() => handleToggleSection(group.id)}
                title={collapsed ? group.title : undefined}
              >
                <span className="sidebar-group-icon">
                  <GroupIcon size={16} />
                </span>
                <span className="sidebar-group-title">{group.title}</span>
                {groupBadge && (
                  <span className="nav-badge" style={{ marginRight: 6 }}>
                    {groupBadge > 99 ? '99+' : groupBadge}
                  </span>
                )}
                <span className={`sidebar-group-chevron ${isOpen ? 'expanded' : ''}`}>
                  <ChevronDown size={14} />
                </span>
              </button>

              {/* Submenu Items (Only expanded when this group is open) */}
              <div className={`sidebar-group-items ${isOpen ? 'expanded' : 'collapsed'}`}>
                {group.items.map((item) => {
                  const active = item.to === activeTo;
                  const badge = item.badgeKey === 'alerts' && alertCount > 0 ? alertCount : null;

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`nav-sub-item ${active ? 'active' : ''}`}
                      title={collapsed ? item.label : undefined}
                    >
                      <span className="nav-sub-dot" />
                      <span className="nav-item-label">{item.label}</span>
                      {badge && (
                        <span className="nav-badge">{badge > 99 ? '99+' : badge}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="sidebar-user-avatar" title={user?.name || 'User'}>
          {user?.name?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className="sidebar-user-info">
          <div className="sidebar-user-name">{user?.name || 'User'}</div>
          <div className="sidebar-user-role">{user?.role?.replace(/_/g, ' ') || 'Role'}</div>
        </div>
        <button
          className="sidebar-logout-btn"
          onClick={logout}
          title="Sign out / Logout"
          aria-label="Logout"
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
