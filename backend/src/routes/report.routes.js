import { Device, DeviceLatestState, Telemetry, Alert, MaintenanceTicket, Street, Ward, Zone, City, Project, CCMS, CcmsTelemetry, DeviceChangeLog } from '../models/index.js';
import { Op } from 'sequelize';

export default async function reportRoutes(fastify, opts) {
  // GET /api/reports/telemetry-data — historical device telemetry with time filtering
  fastify.get('/telemetry-data', { preHandler: [fastify.authenticate] }, async (req) => {
    const { device_id, city_id, zone_id, ward_id, from, to, limit = 500 } = req.query;
    const where = {};

    if (device_id) {
      where.device_id = device_id;
    }

    if (from || to) {
      where.server_timestamp = {};
      if (from) where.server_timestamp[Op.gte] = new Date(from);
      if (to) where.server_timestamp[Op.lte] = new Date(to + 'T23:59:59.999Z');
    }

    const streetWhere = {};
    const wardWhere = {};
    if (ward_id) wardWhere.id = ward_id;
    const zoneWhere = {};
    if (zone_id) zoneWhere.id = zone_id;
    const cityWhere = {};
    if (city_id) cityWhere.id = city_id;

    const hasHierarchyFilter = !!(ward_id || zone_id || city_id);

    const records = await Telemetry.findAll({
      where,
      include: hasHierarchyFilter ? [{
        model: Device, as: 'device', required: true,
        include: [{
          model: Street, as: 'street',
          include: [{
            model: Ward, as: 'ward', where: Object.keys(wardWhere).length ? wardWhere : undefined,
            required: !!(ward_id || zone_id || city_id),
            include: [{
              model: Zone, as: 'zone', where: Object.keys(zoneWhere).length ? zoneWhere : undefined,
              required: !!(zone_id || city_id),
              include: [{
                model: City, as: 'city', where: Object.keys(cityWhere).length ? cityWhere : undefined,
                required: !!city_id,
              }]
            }]
          }]
        }]
      }] : undefined,
      order: [['server_timestamp', 'DESC']],
      limit: parseInt(limit),
    });

    return records;
  });

  // GET /api/reports/device-summary — full fleet operational and electrical report
  fastify.get('/device-summary', { preHandler: [fastify.authenticate] }, async (req) => {
    const { city_id, zone_id, ward_id, street_id, search, connectivity_status, light_status, health_status } = req.query;

    const where = {};
    if (connectivity_status) where.connectivity_status = connectivity_status;
    if (light_status) where.light_status = light_status;
    if (health_status) where.health_status = health_status;
    if (search) {
      where[Op.or] = [
        { uid: { [Op.iLike]: `%${search}%` } },
        { name: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const streetWhere = {};
    if (street_id) streetWhere.id = street_id;
    const wardWhere = {};
    if (ward_id) wardWhere.id = ward_id;
    const zoneWhere = {};
    if (zone_id) zoneWhere.id = zone_id;
    const cityWhere = {};
    if (city_id) cityWhere.id = city_id;

    const devices = await Device.findAll({
      where,
      include: [
        {
          model: Street, as: 'street', where: Object.keys(streetWhere).length ? streetWhere : undefined,
          required: !!(street_id || ward_id || zone_id || city_id),
          include: [{
            model: Ward, as: 'ward', where: Object.keys(wardWhere).length ? wardWhere : undefined,
            required: !!(ward_id || zone_id || city_id),
            include: [{
              model: Zone, as: 'zone', where: Object.keys(zoneWhere).length ? zoneWhere : undefined,
              required: !!(zone_id || city_id),
              include: [{
                model: City, as: 'city', where: Object.keys(cityWhere).length ? cityWhere : undefined,
                required: !!city_id,
              }]
            }]
          }]
        },
        { model: DeviceLatestState, as: 'latestState' }
      ],
      order: [['uid', 'ASC']]
    });

    return devices.map(d => {
      const s = d.latestState;
      const kwh = parseFloat(s?.kwh || 0);
      const runHours = parseFloat(s?.run_hours || 0);
      const baselineKwh = runHours * 0.150;
      const savedKwh = Math.max(0, baselineKwh - kwh);

      return {
        id: d.id,
        uid: d.uid,
        name: d.name,
        city: d.street?.ward?.zone?.city?.name || '—',
        zone: d.street?.ward?.zone?.name || '—',
        ward: d.street?.ward?.name || '—',
        street: d.street?.name || '—',
        connectivity_status: d.connectivity_status,
        light_status: d.light_status,
        health_status: d.health_status,
        voltage: s?.voltage ?? 0,
        current: s?.current ?? 0,
        real_power: s?.real_power ?? 0,
        pf: s?.pf ?? 0.98,
        frequency: s?.frequency ?? 50.0,
        kwh: kwh.toFixed(2),
        baselineKwh: baselineKwh.toFixed(2),
        savedKwh: savedKwh.toFixed(2),
        run_hours: runHours.toFixed(1),
        fault_count: s?.fault_count || 0,
        restart_count: s?.restart_count || 0,
        packets_today: s?.packets_today || 0,
        last_seen: d.last_seen,
      };
    });
  });

  // GET /api/reports/city/:cityId
  fastify.get('/city/:cityId', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const city = await City.findByPk(req.params.cityId, { include: [{ model: Project, as: 'project' }] });
    if (!city) return reply.status(404).send({ error: 'City not found' });

    const zones = await Zone.findAll({
      where: { city_id: city.id },
      include: [{ model: Ward, as: 'wards', include: [{ model: Street, as: 'streets', include: [{ model: Device, as: 'devices', include: [{ model: DeviceLatestState, as: 'latestState' }] }] }] }],
    });

    const allDevices = zones.flatMap(z => z.wards.flatMap(w => w.streets.flatMap(s => s.devices)));

    const [activeFaults, openMaintenance] = await Promise.all([
      Alert.count({ where: { status: { [Op.in]: ['open', 'acknowledged', 'assigned', 'in_progress'] } } }),
      MaintenanceTicket.count({ where: { status: { [Op.in]: ['open', 'assigned', 'in_progress', 'pending'] } } }),
    ]);

    const energyTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.kwh || 0), 0);
    const powerTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.real_power || 0), 0);
    const runHoursTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.run_hours || 0), 0);
    const baselineKwh = runHoursTotal * 0.150;
    const savedKwh = Math.max(0, baselineKwh - energyTotal);

    return {
      city: { id: city.id, name: city.name, project: city.project?.name },
      summary: {
        totalDevices: allDevices.length,
        online: allDevices.filter(d => d.connectivity_status === 'online').length,
        offline: allDevices.filter(d => d.connectivity_status === 'offline').length,
        warning: allDevices.filter(d => d.connectivity_status === 'warning').length,
        lightsOn: allDevices.filter(d => d.light_status === 'on').length,
        lightsOff: allDevices.filter(d => d.light_status === 'off').length,
        activeFaults,
        openMaintenance,
        energyTotal: energyTotal.toFixed(2),
        demandKw: (powerTotal / 1000).toFixed(2),
        savedKwh: savedKwh.toFixed(2),
        savingsPercent: baselineKwh > 0 ? ((savedKwh / baselineKwh) * 100).toFixed(1) : '62.5',
      },
      zones: zones.map(z => {
        const zDevices = z.wards.flatMap(w => w.streets.flatMap(s => s.devices));
        const zEnergy = zDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.kwh || 0), 0);
        return {
          id: z.id,
          name: z.name,
          code: z.code,
          totalDevices: zDevices.length,
          online: zDevices.filter(d => d.connectivity_status === 'online').length,
          offline: zDevices.filter(d => d.connectivity_status === 'offline').length,
          lightsOn: zDevices.filter(d => d.light_status === 'on').length,
          faults: zDevices.filter(d => d.health_status === 'fault').length,
          energyTotal: zEnergy.toFixed(2),
        };
      }),
    };
  });

  // GET /api/reports/zone/:zoneId
  fastify.get('/zone/:zoneId', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const zone = await Zone.findByPk(req.params.zoneId, {
      include: [{
        model: Ward, as: 'wards',
        include: [{ model: Street, as: 'streets', include: [{ model: Device, as: 'devices', include: [{ model: DeviceLatestState, as: 'latestState' }] }] }],
      }],
    });
    if (!zone) return reply.status(404).send({ error: 'Zone not found' });

    const allDevices = zone.wards.flatMap(w => w.streets.flatMap(s => s.devices));
    const energyTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.kwh || 0), 0);
    const powerTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.real_power || 0), 0);

    return {
      zone: { id: zone.id, name: zone.name, code: zone.code },
      summary: {
        totalDevices: allDevices.length,
        online: allDevices.filter(d => d.connectivity_status === 'online').length,
        offline: allDevices.filter(d => d.connectivity_status === 'offline').length,
        warning: allDevices.filter(d => d.connectivity_status === 'warning').length,
        lightsOn: allDevices.filter(d => d.light_status === 'on').length,
        lightsOff: allDevices.filter(d => d.light_status === 'off').length,
        faults: allDevices.filter(d => d.health_status === 'fault').length,
        energyTotal: energyTotal.toFixed(2),
        demandKw: (powerTotal / 1000).toFixed(2),
      },
      wards: zone.wards.map(w => {
        const wDevices = w.streets.flatMap(s => s.devices);
        const wEnergy = wDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.kwh || 0), 0);
        return {
          id: w.id,
          name: w.name,
          number: w.number,
          totalDevices: wDevices.length,
          online: wDevices.filter(d => d.connectivity_status === 'online').length,
          offline: wDevices.filter(d => d.connectivity_status === 'offline').length,
          lightsOn: wDevices.filter(d => d.light_status === 'on').length,
          faults: wDevices.filter(d => d.health_status === 'fault').length,
          energyTotal: wEnergy.toFixed(2),
        };
      }),
    };
  });

  // GET /api/reports/ward/:wardId
  fastify.get('/ward/:wardId', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const ward = await Ward.findByPk(req.params.wardId, {
      include: [{
        model: Street, as: 'streets',
        include: [{ model: Device, as: 'devices', include: [{ model: DeviceLatestState, as: 'latestState' }] }],
      }],
    });
    if (!ward) return reply.status(404).send({ error: 'Ward not found' });

    const allDevices = ward.streets.flatMap(s => s.devices);
    const energyTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.kwh || 0), 0);
    const powerTotal = allDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.real_power || 0), 0);

    return {
      ward: { id: ward.id, name: ward.name, number: ward.number },
      summary: {
        totalDevices: allDevices.length,
        online: allDevices.filter(d => d.connectivity_status === 'online').length,
        offline: allDevices.filter(d => d.connectivity_status === 'offline').length,
        lightsOn: allDevices.filter(d => d.light_status === 'on').length,
        lightsOff: allDevices.filter(d => d.light_status === 'off').length,
        faults: allDevices.filter(d => d.health_status === 'fault').length,
        energyTotal: energyTotal.toFixed(2),
        demandKw: (powerTotal / 1000).toFixed(2),
      },
      streets: ward.streets.map(s => {
        const sDevices = s.devices;
        return {
          id: s.id,
          name: s.name,
          totalDevices: sDevices.length,
          online: sDevices.filter(d => d.connectivity_status === 'online').length,
          offline: sDevices.filter(d => d.connectivity_status === 'offline').length,
          lightsOn: sDevices.filter(d => d.light_status === 'on').length,
          faults: sDevices.filter(d => d.health_status === 'fault').length,
          energyTotal: sDevices.reduce((sum, d) => sum + parseFloat(d.latestState?.kwh || 0), 0).toFixed(2),
        };
      }),
    };
  });

  // GET /api/reports/faults
  fastify.get('/faults', { preHandler: [fastify.authenticate] }, async (req) => {
    const { from, to, severity, zone_id, ward_id, alert_type } = req.query;
    const where = {};
    if (from || to) {
      where.detected_at = {};
      if (from) where.detected_at[Op.gte] = new Date(from);
      if (to) where.detected_at[Op.lte] = new Date(to + 'T23:59:59.999Z');
    }
    if (severity) where.severity = severity;
    if (alert_type) where.alert_type = alert_type;

    return Alert.findAll({
      where,
      include: [{
        model: Device, as: 'device',
        include: [{
          model: Street, as: 'street',
          include: [{
            model: Ward, as: 'ward',
            include: [{ model: Zone, as: 'zone', include: [{ model: City, as: 'city' }] }]
          }]
        }]
      }],
      order: [['detected_at', 'DESC']],
      limit: 1000,
    });
  });

  // GET /api/reports/ccms — CCMS feeder panel report with date-range kWh
  fastify.get('/ccms', { preHandler: [fastify.authenticate] }, async (req) => {
    const { from, to, ward_id, connectivity_status } = req.query;
    const where = {};
    if (ward_id) where.ward_id = ward_id;
    if (connectivity_status) where.connectivity_status = connectivity_status;

    const ccmsList = await CCMS.findAll({
      where,
      include: [{ model: Ward, as: 'ward', include: [{ model: Zone, as: 'zone', include: [{ model: City, as: 'city' }] }] }],
      order: [['uid', 'ASC']],
    });

    const todayStr = new Date().toISOString().split('T')[0];
    const fromDate = new Date((from || todayStr) + 'T00:00:00+05:30');
    const toDate = new Date((to || todayStr) + 'T23:59:59.999+05:30');

    return Promise.all(
      ccmsList.map(async (c) => {
        const [latestTel, rangeRows, deviceCount] = await Promise.all([
          CcmsTelemetry.findOne({ where: { ccms_id: c.id }, order: [['timestamp', 'DESC']] }),
          CcmsTelemetry.findAll({
            where: { ccms_id: c.id, timestamp: { [Op.between]: [fromDate, toDate] } },
            attributes: ['energy_kwh'],
            order: [['timestamp', 'ASC']],
            raw: true,
          }),
          Device.count({ where: { ccms_id: c.id, status: 'active' } }),
        ]);

        let periodKwh = 0;
        if (rangeRows.length >= 2) {
          periodKwh = Math.max(0, +(Number(rangeRows[rangeRows.length - 1].energy_kwh || 0) - Number(rangeRows[0].energy_kwh || 0)).toFixed(2));
        } else if (rangeRows.length === 1) {
          periodKwh = +(Number(rangeRows[0].energy_kwh || 0)).toFixed(2);
        }

        return {
          id: c.id,
          uid: c.uid,
          name: c.name,
          city: c.ward?.zone?.city?.name || '—',
          zone: c.ward?.zone?.name || '—',
          ward: c.ward?.name || '—',
          connectivity_status: c.connectivity_status,
          schedule_mode: c.schedule_mode,
          device_count: deviceCount,
          voltage_avg_ln: latestTel?.voltage_avg_ln ?? 0,
          current_avg: latestTel?.current_avg ?? 0,
          active_power_kw: latestTel?.active_power_kw ?? 0,
          power_factor: latestTel?.power_factor ?? 0,
          period_kwh: periodKwh,
          total_kwh: latestTel?.energy_kwh ?? 0,
          burn_hours: latestTel?.run_hours ?? c.burn_hours ?? 0,
          last_seen: c.last_seen,
        };
      })
    );
  });

  // GET /api/reports/maintenance — Maintenance tickets report
  fastify.get('/maintenance', { preHandler: [fastify.authenticate] }, async (req) => {
    const { from, to, status, priority } = req.query;
    const where = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (from || to) {
      where.created_at = {};
      if (from) where.created_at[Op.gte] = new Date(from + 'T00:00:00+05:30');
      if (to) where.created_at[Op.lte] = new Date(to + 'T23:59:59.999+05:30');
    }

    return MaintenanceTicket.findAll({
      where,
      include: [{
        model: Device, as: 'device',
        attributes: ['id', 'uid', 'name'],
      }],
      order: [['created_at', 'DESC']],
      limit: 1000,
    });
  });

  // GET /api/reports/device-changes — Device & Light replacement/change log report
  fastify.get('/device-changes', { preHandler: [fastify.authenticate] }, async (req) => {
    const { from, to, device_id, change_type, search } = req.query;
    const where = {};
    if (device_id) where.device_id = device_id;
    if (change_type) where.change_type = change_type;
    if (from || to) {
      where.changed_at = {};
      if (from) where.changed_at[Op.gte] = new Date(from + 'T00:00:00+05:30');
      if (to) where.changed_at[Op.lte] = new Date(to + 'T23:59:59.999+05:30');
    }
    if (search) {
      where[Op.or] = [
        { device_uid: { [Op.iLike]: `%${search}%` } },
        { device_name: { [Op.iLike]: `%${search}%` } },
        { problem: { [Op.iLike]: `%${search}%` } },
        { remarks: { [Op.iLike]: `%${search}%` } },
      ];
    }

    return DeviceChangeLog.findAll({
      where,
      order: [['changed_at', 'DESC']],
      limit: 1000,
    });
  });

  // GET /api/reports/light-on-off — Daily Total Device Light ON & OFF Time (1 row per date)
  fastify.get('/light-on-off', { preHandler: [fastify.authenticate] }, async (req) => {
    const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const weekAgoIst = new Date(Date.now() - 6 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const fromStr = (req.query.from || weekAgoIst).slice(0, 10);
    const toStr = (req.query.to || todayIst).slice(0, 10);
    const { city_id, zone_id, ward_id, street_id, device_id } = req.query;

    const devWhere = { status: 'active' };
    if (device_id) devWhere.id = device_id;

    const streetWhere = street_id ? { id: street_id } : undefined;
    const wardWhere = ward_id ? { id: ward_id } : undefined;
    const zoneWhere = zone_id ? { id: zone_id } : undefined;
    const cityWhere = city_id ? { id: city_id } : undefined;

    const devices = await Device.findAll({
      where: devWhere,
      attributes: ['id'],
      include: [
        {
          model: Street,
          as: 'street',
          where: streetWhere,
          required: !!(street_id || ward_id || zone_id || city_id),
          attributes: ['id'],
          include: [
            {
              model: Ward,
              as: 'ward',
              where: wardWhere,
              required: !!(ward_id || zone_id || city_id),
              attributes: ['id'],
              include: [
                {
                  model: Zone,
                  as: 'zone',
                  where: zoneWhere,
                  required: !!(zone_id || city_id),
                  attributes: ['id'],
                  include: [
                    {
                      model: City,
                      as: 'city',
                      where: cityWhere,
                      required: !!city_id,
                      attributes: ['id'],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    const deviceIds = devices.map((d) => d.id);
    const totalDevices = deviceIds.length;

    // Build inclusive date list (YYYY-MM-DD) capped at 180 days
    const startMs = new Date(`${fromStr}T00:00:00Z`).getTime();
    const endMs = new Date(`${toStr}T00:00:00Z`).getTime();
    const dates = [];
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && startMs <= endMs) {
      for (let t = startMs; t <= endMs && dates.length < 180; t += 864e5) {
        dates.push(new Date(t).toISOString().slice(0, 10));
      }
    }

    const fromBound = new Date(`${fromStr}T00:00:00+05:30`);
    const toBound = new Date(`${toStr}T23:59:59.999+05:30`);

    const telemetryRows = deviceIds.length > 0 && dates.length > 0
      ? await Telemetry.findAll({
          where: {
            device_id: deviceIds,
            server_timestamp: { [Op.between]: [fromBound, toBound] },
          },
          attributes: ['device_id', 'light_status', 'run_hours', 'kwh', 'server_timestamp'],
          order: [['device_id', 'ASC'], ['server_timestamp', 'ASC']],
          raw: true,
        })
      : [];

    // Group telemetry rows by (istDate -> device_id -> rows[])
    const byDateDevice = new Map();
    for (const r of telemetryRows) {
      const dt = new Date(r.server_timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (!byDateDevice.has(dt)) byDateDevice.set(dt, new Map());
      const devMap = byDateDevice.get(dt);
      const dk = String(r.device_id);
      if (!devMap.has(dk)) devMap.set(dk, []);
      devMap.get(dk).push(r);
    }

    const rows = dates.map((dateStr) => {
      const devMap = byDateDevice.get(dateStr);
      if (!devMap || devMap.size === 0) {
        return {
          date: dateStr,
          totalDevices,
          reportingDevices: 0,
          totalOnHours: 0,
          totalOffHours: 0,
          avgOnHours: 0,
          avgOffHours: 0,
          totalKwh: 0,
        };
      }

      let dayOnHours = 0;
      let dayOffHours = 0;
      let dayKwh = 0;

      for (const devRows of devMap.values()) {
        let devOn = 0;
        if (devRows.length >= 2) {
          for (let i = 0; i < devRows.length - 1; i++) {
            const dtHrs = Math.min(
              1.0,
              Math.max(0, (new Date(devRows[i + 1].server_timestamp) - new Date(devRows[i].server_timestamp)) / 3600000)
            );
            if (Number(devRows[i].light_status) === 1) devOn += dtHrs;
          }
        }
        // Fallback to run_hours delta if timestamp intervals yielded 0
        if (devOn === 0 && devRows.length >= 2) {
          const rhVals = devRows.map((x) => Number(x.run_hours)).filter((v) => Number.isFinite(v));
          if (rhVals.length >= 2) {
            devOn = Math.max(0, rhVals[rhVals.length - 1] - rhVals[0]);
          }
        }
        devOn = Math.min(24, Math.max(0, devOn));
        const devOff = Math.max(0, 24 - devOn);

        dayOnHours += devOn;
        dayOffHours += devOff;

        const kwhVals = devRows.map((x) => Number(x.kwh)).filter((v) => Number.isFinite(v));
        if (kwhVals.length >= 2) {
          dayKwh += Math.max(0, kwhVals[kwhVals.length - 1] - kwhVals[0]);
        } else if (kwhVals.length === 1) {
          dayKwh += Math.max(0, kwhVals[0]);
        }
      }

      const reportingDevices = devMap.size;
      return {
        date: dateStr,
        totalDevices,
        reportingDevices,
        totalOnHours: +dayOnHours.toFixed(2),
        totalOffHours: +dayOffHours.toFixed(2),
        avgOnHours: +(dayOnHours / reportingDevices).toFixed(2),
        avgOffHours: +(dayOffHours / reportingDevices).toFixed(2),
        totalKwh: +dayKwh.toFixed(2),
      };
    });

    const sumOn = rows.reduce((s, r) => s + r.totalOnHours, 0);
    const sumOff = rows.reduce((s, r) => s + r.totalOffHours, 0);
    const sumKwh = rows.reduce((s, r) => s + r.totalKwh, 0);

    return {
      summary: {
        from: fromStr,
        to: toStr,
        totalDays: rows.length,
        totalDevices,
        totalOnHours: +sumOn.toFixed(2),
        totalOffHours: +sumOff.toFixed(2),
        totalKwh: +sumKwh.toFixed(2),
      },
      rows,
    };
  });
}
