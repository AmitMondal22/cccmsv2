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
                <Route index element={<CommandCenter />} />

                {/* GIS */}
                <Route path="gis" element={<GISMonitoring />} />

                {/* Organization */}
                <Route path="org/projects" element={<Projects />} />
                <Route path="org/projects/:id" element={<ProjectDashboard mode="project" />} />
                <Route path="projects/:id" element={<ProjectDashboard mode="project" />} />
                <Route path="org/cities"   element={<Cities />} />
                <Route path="org/cities/:id" element={<ProjectDashboard mode="city" />} />
                <Route path="cities/:id"   element={<ProjectDashboard mode="city" />} />
                <Route path="org/zones"    element={<Zones />} />
                <Route path="org/zones/:id" element={<ProjectDashboard mode="zone" />} />
                <Route path="zones/:id"    element={<ProjectDashboard mode="zone" />} />
                <Route path="org/wards"    element={<Wards />} />
                <Route path="org/wards/:id" element={<ProjectDashboard mode="ward" />} />
                <Route path="wards/:id"    element={<ProjectDashboard mode="ward" />} />
                <Route path="org/streets"  element={<Streets />} />
                <Route path="org/streets/:id" element={<ProjectDashboard mode="street" />} />
                <Route path="streets/:id"  element={<ProjectDashboard mode="street" />} />

                {/* CCMS Network */}
                <Route path="ccms"     element={<CCMSList />} />
                <Route path="ccms/:id" element={<CCMSDetail />} />

                {/* Devices */}
                <Route path="devices" element={<DeviceList />} />
                <Route path="devices/live" element={<LiveMonitoring />} />
                <Route path="devices/diag" element={<DeviceDiagnostics />} />
                <Route path="devices/:id" element={<DeviceDetail />} />
                <Route path="fota" element={<FotaManagement />} />
                <Route path="devices/fota" element={<FotaManagement />} />

                {/* Alerts */}
                <Route path="alerts" element={<ActiveAlerts />} />
                <Route path="alert-rules" element={<AlertRules />} />

                {/* Energy */}
                <Route path="energy" element={<EnergyConsumption />} />
                <Route path="run-hours" element={<RunningHours />} />

                {/* Maintenance */}
                <Route path="maintenance" element={<Tickets />} />
                <Route path="maintenance/my-work" element={<MyWork />} />
                <Route path="maintenance/history" element={<MaintenanceHistory />} />

                {/* Reports */}
                <Route path="reports"             element={<DeviceReportPage />} />
                <Route path="reports/city"        element={<CityReportPage />} />
                <Route path="reports/zone"        element={<ZoneReportPage />} />
                <Route path="reports/ward"        element={<WardReportPage />} />
                <Route path="reports/ccms"        element={<CCMSReportPage />} />
                <Route path="reports/device"      element={<DeviceReportPage />} />
                <Route path="reports/energy"      element={<EnergyReportPage />} />
                <Route path="reports/fault"       element={<FaultReportPage />} />
                <Route path="reports/maintenance" element={<MaintenanceReportPage />} />

                {/* Administration */}
                <Route path="admin/users"    element={<Users />} />
                <Route path="admin/audit"    element={<AuditLogs />} />
                <Route path="admin/settings" element={<Settings />} />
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
