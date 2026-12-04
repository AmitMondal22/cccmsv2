import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const CcmsTelemetry = sequelize.define('CcmsTelemetry', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  ccms_id: { type: DataTypes.INTEGER, allowNull: false },
  timestamp: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },

  // Three-phase voltages (V)
  voltage_r: { type: DataTypes.DECIMAL(8, 2) },
  voltage_y: { type: DataTypes.DECIMAL(8, 2) },
  voltage_b: { type: DataTypes.DECIMAL(8, 2) },
  voltage_avg_ln: { type: DataTypes.DECIMAL(8, 2) },
  voltage_ry: { type: DataTypes.DECIMAL(8, 2) },
  voltage_yb: { type: DataTypes.DECIMAL(8, 2) },
  voltage_rb: { type: DataTypes.DECIMAL(8, 2) },
  voltage_avg_ll: { type: DataTypes.DECIMAL(8, 2) },

  // Three-phase currents (A)
  current_r: { type: DataTypes.DECIMAL(8, 3) },
  current_y: { type: DataTypes.DECIMAL(8, 3) },
  current_b: { type: DataTypes.DECIMAL(8, 3) },
  current_avg: { type: DataTypes.DECIMAL(8, 3) },

  // Power measurements
  kw_r: { type: DataTypes.DECIMAL(10, 3) },
  kw_y: { type: DataTypes.DECIMAL(10, 3) },
  kw_b: { type: DataTypes.DECIMAL(10, 3) },
  active_power_kw: { type: DataTypes.DECIMAL(10, 3) },
  reactive_power_kvar: { type: DataTypes.DECIMAL(10, 3) },
  apparent_power_kva: { type: DataTypes.DECIMAL(10, 3) },
  pf_r: { type: DataTypes.DECIMAL(5, 3) },
  pf_y: { type: DataTypes.DECIMAL(5, 3) },
  pf_b: { type: DataTypes.DECIMAL(5, 3) },
  power_factor: { type: DataTypes.DECIMAL(5, 3) },

  // Frequency
  freq_r: { type: DataTypes.DECIMAL(5, 2) },
  freq_y: { type: DataTypes.DECIMAL(5, 2) },
  freq_b: { type: DataTypes.DECIMAL(5, 2) },
  frequency_hz: { type: DataTypes.DECIMAL(5, 2) },

  // Cumulative energy (kWh) — meter reading at this timestamp
  kwh_r: { type: DataTypes.DECIMAL(12, 3) },
  kwh_y: { type: DataTypes.DECIMAL(12, 3) },
  kwh_b: { type: DataTypes.DECIMAL(12, 3) },
  energy_kwh: { type: DataTypes.DECIMAL(12, 3) },

  // Burn / Run hours & Digital Outputs
  run_hours: { type: DataTypes.DECIMAL(10, 2) },
  do0: { type: DataTypes.STRING(10) },
  do1: { type: DataTypes.STRING(10) },
  imei: { type: DataTypes.STRING(30) },

  // Neutral current (A)
  current_neutral: { type: DataTypes.DECIMAL(8, 3) },

  // Raw CCMS source (e.g. 'udp', 'modbus', 'manual')
  source: { type: DataTypes.STRING(20), defaultValue: 'udp' },
}, {
  tableName: 'ccms_telemetry',
  indexes: [
    { fields: ['ccms_id', 'timestamp'] },
  ],
});

export default CcmsTelemetry;
