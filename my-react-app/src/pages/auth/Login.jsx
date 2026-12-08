import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { Eye, EyeOff, Mail, Lock, LogIn, CheckCircle2 } from 'lucide-react';
import colormagicLogo from '../../assets/colormagic_logo.webp';
import twilightBg from '../../assets/TwilightRoadtotheCity.webp';
import skylineImg from '../../assets/BlueLine-ArtIndianLandmarkSkyline.webp';
import './Login.css';

const HIGHLIGHTS = [
  'Live 3-Phase CCMS Feeder Telemetry & Load Balance',
  'Automated Astronomical, Scheduled & Manual Relay Control',
  'Interactive Full-Page GIS Map & Location Hierarchy',
  'Instant Fault Alerts, Energy Analytics & Daily Reports',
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
        {/* Left Side Hero Content */}
        <div className="magik-left-hero">
          <div className="magik-hero-eyebrow">
            COLORMAGIC · CENTRAL CONTROL &amp; MONITORING
          </div>
          <h2 className="magik-hero-heading">
            Powering Smarter <span>City Streets</span>
          </h2>
          <p className="magik-hero-desc">
            Unified command center for automated street lighting, three-phase feeder panels, real-time telemetry, and city-wide energy optimization.
          </p>
          <div className="magik-hero-list">
            {HIGHLIGHTS.map((text) => (
              <div key={text} className="magik-hero-list-item">
                <CheckCircle2 size={17} color="#38bdf8" style={{ flexShrink: 0 }} />
                <span>{text}</span>
              </div>
            ))}
          </div>
          <div className="magik-hero-chips">
            <span>MQTT Live Sync</span>
            <span>GIS Street View</span>
            <span>3-Phase Analytics</span>
          </div>
        </div>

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
      </div>
    </div>
  );
}
