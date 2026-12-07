import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { FilterProvider } from './context/FilterContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import Layout from './components/layout/Layout.jsx';
import Login from './pages/auth/Login.jsx';
import CommandCenter from './pages/dashboard/CommandCenter.jsx';
import GISMonitoring from './pages/gis/GISMonitoring.jsx';
import DeviceList from './pages/devices/DeviceList.jsx';
import DeviceDetail from './pages/devices/DeviceDetail.jsx';
import LiveMonitoring from './pages/devices/LiveMonitoring.jsx';
import DeviceDiagnostics from './pages/devices/DeviceDiagnostics.jsx';
import FotaManagement from './pages/fota/FotaManagement.jsx';
import ActiveAlerts from './pages/alerts/ActiveAlerts.jsx';
import AlertRules from './pages/alerts/AlertRules.jsx';
import EnergyConsumption from './pages/energy/EnergyConsumption.jsx';
import RunningHours from './pages/energy/RunningHours.jsx';
import Tickets from './pages/maintenance/Tickets.jsx';
import MyWork from './pages/maintenance/MyWork.jsx';
import MaintenanceHistory from './pages/maintenance/MaintenanceHistory.jsx';
import CityReportPage from './pages/reports/CityReportPage.jsx';
import ZoneReportPage from './pages/reports/ZoneReportPage.jsx';
import WardReportPage from './pages/reports/WardReportPage.jsx';
import CCMSReportPage from './pages/reports/CCMSReportPage.jsx';
import DeviceReportPage from './pages/reports/DeviceReportPage.jsx';
import DeviceChangeReportPage from './pages/reports/DeviceChangeReportPage.jsx';
import LightOnOffReportPage from './pages/reports/LightOnOffReportPage.jsx';
import EnergyReportPage from './pages/reports/EnergyReportPage.jsx';
import FaultReportPage from './pages/reports/FaultReportPage.jsx';
import MaintenanceReportPage from './pages/reports/MaintenanceReportPage.jsx';
import Users from './pages/admin/Users.jsx';
import AuditLogs from './pages/admin/AuditLogs.jsx';
import Settings from './pages/admin/Settings.jsx';
import Projects from './pages/organization/Projects.jsx';
import ProjectDashboard from './pages/organization/ProjectDashboard.jsx';
import Cities from './pages/organization/Cities.jsx';
import Zones from './pages/organization/Zones.jsx';
import Wards from './pages/organization/Wards.jsx';
import Streets from './pages/organization/Streets.jsx';
import CCMSList from './pages/ccms/CCMSList.jsx';
import CCMSDetail from './pages/ccms/CCMSDetail.jsx';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3, margin: '0 auto 12px' }} />
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Loading Techavo CCMS...</div>
        </div>
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function PermissionRoute({ permission, children }) {
  const { hasPermission } = useAuth();
  if (permission && !hasPermission(permission)) {
    return (
      <div className="card" style={{ padding: 36, textAlign: 'center', maxWidth: 520, margin: '40px auto' }}>
        <div style={{ fontSize: 18, fontWeight: 800, color: '#ef4444', marginBottom: 8 }}>Access Restricted</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          You do not have permission to access this module. Contact your administrator to request access.
        </div>
      </div>
    );
  }
  return children;
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <FilterProvider>
            <Routes>
              {/* Public */}
              <Route path="/login" element={<Login />} />

              {/* Protected */}
              <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                {/* Dashboard */}
                <Route index element={<PermissionRoute permission="dashboard"><CommandCenter /></PermissionRoute>} />

                {/* GIS */}
                <Route path="gis" element={<PermissionRoute permission="gis"><GISMonitoring /></PermissionRoute>} />

                {/* Organization */}
                <Route path="org/projects" element={<PermissionRoute permission="location"><Projects /></PermissionRoute>} />
                <Route path="org/projects/:id" element={<PermissionRoute permission="location"><ProjectDashboard mode="project" /></PermissionRoute>} />
                <Route path="projects/:id" element={<PermissionRoute permission="location"><ProjectDashboard mode="project" /></PermissionRoute>} />
                <Route path="org/cities"   element={<PermissionRoute permission="location"><Cities /></PermissionRoute>} />
                <Route path="org/cities/:id" element={<PermissionRoute permission="location"><ProjectDashboard mode="city" /></PermissionRoute>} />
                <Route path="cities/:id"   element={<PermissionRoute permission="location"><ProjectDashboard mode="city" /></PermissionRoute>} />
                <Route path="org/zones"    element={<PermissionRoute permission="location"><Zones /></PermissionRoute>} />
                <Route path="org/zones/:id" element={<PermissionRoute permission="location"><ProjectDashboard mode="zone" /></PermissionRoute>} />
                <Route path="zones/:id"    element={<PermissionRoute permission="location"><ProjectDashboard mode="zone" /></PermissionRoute>} />
                <Route path="org/wards"    element={<PermissionRoute permission="location"><Wards /></PermissionRoute>} />
                <Route path="org/wards/:id" element={<PermissionRoute permission="location"><ProjectDashboard mode="ward" /></PermissionRoute>} />
                <Route path="wards/:id"    element={<PermissionRoute permission="location"><ProjectDashboard mode="ward" /></PermissionRoute>} />
                <Route path="org/streets"  element={<PermissionRoute permission="location"><Streets /></PermissionRoute>} />
                <Route path="org/streets/:id" element={<PermissionRoute permission="location"><ProjectDashboard mode="street" /></PermissionRoute>} />
                <Route path="streets/:id"  element={<PermissionRoute permission="location"><ProjectDashboard mode="street" /></PermissionRoute>} />

                {/* CCMS Network */}
                <Route path="ccms"     element={<PermissionRoute permission="ccms"><CCMSList /></PermissionRoute>} />
                <Route path="ccms/:id" element={<PermissionRoute permission="ccms"><CCMSDetail /></PermissionRoute>} />

                {/* Devices */}
                <Route path="devices" element={<PermissionRoute permission="devices"><DeviceList /></PermissionRoute>} />
                <Route path="devices/live" element={<PermissionRoute permission="devices"><LiveMonitoring /></PermissionRoute>} />
                <Route path="devices/diag" element={<PermissionRoute permission="devices"><DeviceDiagnostics /></PermissionRoute>} />
                <Route path="devices/:id" element={<PermissionRoute permission="devices"><DeviceDetail /></PermissionRoute>} />
                <Route path="fota" element={<PermissionRoute permission="devices"><FotaManagement /></PermissionRoute>} />
                <Route path="devices/fota" element={<PermissionRoute permission="devices"><FotaManagement /></PermissionRoute>} />

                {/* Alerts */}
                <Route path="alerts" element={<PermissionRoute permission="alerts"><ActiveAlerts /></PermissionRoute>} />
                <Route path="alert-rules" element={<PermissionRoute permission="alerts"><AlertRules /></PermissionRoute>} />

                {/* Energy */}
                <Route path="energy" element={<PermissionRoute permission="energy"><EnergyConsumption /></PermissionRoute>} />
                <Route path="run-hours" element={<PermissionRoute permission="energy"><RunningHours /></PermissionRoute>} />

                {/* Maintenance */}
                <Route path="maintenance" element={<PermissionRoute permission="maintenance"><Tickets /></PermissionRoute>} />
                <Route path="maintenance/my-work" element={<PermissionRoute permission="maintenance"><MyWork /></PermissionRoute>} />
                <Route path="maintenance/history" element={<PermissionRoute permission="maintenance"><MaintenanceHistory /></PermissionRoute>} />

                {/* Reports */}
                <Route path="reports"                element={<PermissionRoute permission="reports"><DeviceReportPage /></PermissionRoute>} />
                <Route path="reports/city"           element={<PermissionRoute permission="reports"><CityReportPage /></PermissionRoute>} />
                <Route path="reports/zone"           element={<PermissionRoute permission="reports"><ZoneReportPage /></PermissionRoute>} />
                <Route path="reports/ward"           element={<PermissionRoute permission="reports"><WardReportPage /></PermissionRoute>} />
                <Route path="reports/ccms"           element={<PermissionRoute permission="reports"><CCMSReportPage /></PermissionRoute>} />
                <Route path="reports/device"         element={<PermissionRoute permission="reports"><DeviceReportPage /></PermissionRoute>} />
                <Route path="reports/device-changes" element={<PermissionRoute permission="reports"><DeviceChangeReportPage /></PermissionRoute>} />
                <Route path="reports/light-on-off"   element={<PermissionRoute permission="reports"><LightOnOffReportPage /></PermissionRoute>} />
                <Route path="reports/energy"         element={<PermissionRoute permission="reports"><EnergyReportPage /></PermissionRoute>} />
                <Route path="reports/fault"          element={<PermissionRoute permission="reports"><FaultReportPage /></PermissionRoute>} />
                <Route path="reports/maintenance"    element={<PermissionRoute permission="reports"><MaintenanceReportPage /></PermissionRoute>} />

                {/* Administration */}
                <Route path="admin/users"    element={<PermissionRoute permission="users"><Users /></PermissionRoute>} />
                <Route path="admin/audit"    element={<PermissionRoute permission="admin"><AuditLogs /></PermissionRoute>} />
                <Route path="admin/settings" element={<PermissionRoute permission="admin"><Settings /></PermissionRoute>} />
              </Route>

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </FilterProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
