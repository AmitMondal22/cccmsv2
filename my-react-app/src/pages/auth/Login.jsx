import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  Eye, EyeOff, Mail, Lock, LogIn,
  Activity, SlidersHorizontal, Bell, BarChart3
} from 'lucide-react';
import colormagicLogo from '../../assets/colormagic_logo.png';
import twilightBg from '../../assets/TwilightRoadtotheCity.png';
import skylineImg from '../../assets/BlueLine-ArtIndianLandmarkSkyline.png';
import './Login.css';

const FEATURES = [
  { icon: Activity,          label: 'Real-time\nMonitoring' },
  { icon: SlidersHorizontal, label: 'Remote\nControl' },
  { icon: Bell,              label: 'Smart\nAlerts' },
  { icon: BarChart3,         label: 'Reports &\nAnalytics' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="magik-login-page"
      style={{ backgroundImage: `url(${twilightBg})` }}
    >
      {/* Gradient Overlay */}
      <div className="magik-login-overlay" />

      {/* Main Content Grid */}
      <div className="magik-login-container">
        {/* Login Card */}
        <div className="magik-login-card">
          <img
            src={colormagicLogo}
            alt="Magik LED Lighting Solutions"
            className="magik-login-logo"
          />

          <h1 className="magik-login-title">
            Welcome <span>Back</span>
          </h1>
          <p className="magik-login-sub">
            Sign in to your Smart Street Light Monitoring Account
          </p>

          {error && <div className="magik-login-error">{error}</div>}

          <form onSubmit={handleSubmit} className="magik-login-form">
            <div>
              <label className="magik-field-label" htmlFor="login-email">
                <Mail size={14} color="#2563eb" /> Email Address
              </label>
              <div className="magik-input-wrap">
                <input
                  id="login-email"
                  type="email"
                  className="magik-input"
                  value={form.email}
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  placeholder="Enter your email"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label className="magik-field-label" htmlFor="login-password">
                <Lock size={14} color="#2563eb" /> Password
              </label>
              <div className="magik-input-wrap">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  className="magik-input"
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  className="magik-eye-btn"
                  onClick={() => setShowPwd(p => !p)}
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              id="login-submit-btn"
              type="submit"
              className="magik-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Signing in...</>
              ) : (
                <><LogIn size={17} /> Sign In</>
              )}
            </button>
          </form>

          {/* Indian Landmark & Streetlight Skyline */}
          <img
            src={skylineImg}
            alt="Indian Landmark Skyline"
            className="magik-card-skyline"
          />
        </div>

        {/* Right Feature List */}
        <div className="magik-features-col">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <div key={idx} className="magik-feature-item">
                <div className="magik-feature-icon">
                  <Icon size={24} strokeWidth={1.8} />
                </div>
                <div className="magik-feature-label" style={{ whiteSpace: 'pre-line' }}>
                  {f.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
