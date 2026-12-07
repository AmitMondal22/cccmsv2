import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const DeviceChangeLog = sequelize.define('DeviceChangeLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  device_id: { type: DataTypes.INTEGER, allowNull: false },
  device_uid: { type: DataTypes.STRING(80), allowNull: false },
  device_name: { type: DataTypes.STRING(200) },
  ccms_id: { type: DataTypes.INTEGER },
  change_type: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'light_replaced' },
  problem: { type: DataTypes.STRING(255), allowNull: false },
  remarks: { type: DataTypes.TEXT },
  old_details: { type: DataTypes.STRING(255) },
  new_details: { type: DataTypes.STRING(255) },
  changed_by_id: { type: DataTypes.INTEGER },
  changed_by_name: { type: DataTypes.STRING(150) },
  changed_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: 'device_change_logs',
  timestamps: false,
  indexes: [
    { fields: ['device_id'] },
    { fields: ['changed_at'] },
    { fields: ['change_type'] },
  ],
});

export default DeviceChangeLog;

