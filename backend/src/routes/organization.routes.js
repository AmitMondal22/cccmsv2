import { Project, City, Zone, Ward, Street, Device, DeviceLatestState, CCMS, DCU, CcmsTelemetry, Telemetry, Alert, MaintenanceTicket } from '../models/index.js';
import { Op } from 'sequelize';

async function deleteStreetsByIds(streetIds) {
  if (!streetIds.length) return;
  await Device.update({ street_id: null }, { where: { street_id: streetIds } });
  await CCMS.update({ street_id: null }, { where: { street_id: streetIds } });
  await Street.destroy({ where: { id: streetIds } });
}

async function deleteWardsByIds(wardIds) {
  if (!wardIds.length) return;
  const streets = await Street.findAll({ where: { ward_id: wardIds }, attributes: ['id'] });
  await deleteStreetsByIds(streets.map((s) => s.id));

  const ccmsList = await CCMS.findAll({ where: { ward_id: wardIds }, attributes: ['id'] });
  if (ccmsList.length > 0) {
    const ccmsIds = ccmsList.map((c) => c.id);
    await Device.update({ ccms_id: null }, { where: { ccms_id: ccmsIds } });
    const dcus = await DCU.findAll({ where: { ccms_id: ccmsIds }, attributes: ['id'] });
    if (dcus.length > 0) {
      await Device.update({ dcu_id: null }, { where: { dcu_id: dcus.map((d) => d.id) } });
      await DCU.destroy({ where: { ccms_id: ccmsIds } });
    }
    await CcmsTelemetry.destroy({ where: { ccms_id: ccmsIds } });
    await CCMS.destroy({ where: { id: ccmsIds } });
  }
  await Ward.destroy({ where: { id: wardIds } });
}

async function deleteZonesByIds(zoneIds) {
  if (!zoneIds.length) return;
  const wards = await Ward.findAll({ where: { zone_id: zoneIds }, attributes: ['id'] });
  await deleteWardsByIds(wards.map((w) => w.id));
  await Zone.destroy({ where: { id: zoneIds } });
}

async function deleteCitiesByIds(cityIds) {
  if (!cityIds.length) return;
  const zones = await Zone.findAll({ where: { city_id: cityIds }, attributes: ['id'] });
  await deleteZonesByIds(zones.map((z) => z.id));
  await City.destroy({ where: { id: cityIds } });
}

export default async function organizationRoutes(fastify, opts) {
  // ── Projects ───────────────────────────────────────────────────
  fastify.get('/projects', { preHandler: [fastify.authenticate] }, async () =>
    Project.findAll({ order: [['name', 'ASC']] }));

  fastify.post('/projects', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const p = await Project.create(req.body);
    return reply.status(201).send(p);
  });

  fastify.put('/projects/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const p = await Project.findByPk(req.params.id);
    if (!p) return reply.status(404).send({ error: 'Not found' });
    await p.update(req.body); return p;
  });

  fastify.delete('/projects/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const p = await Project.findByPk(req.params.id);
    if (!p) return reply.status(404).send({ error: 'Not found' });
    const cities = await City.findAll({ where: { project_id: p.id }, attributes: ['id'] });
    await deleteCitiesByIds(cities.map((c) => c.id));
    await p.destroy();
    return { success: true };
  });

  // Shared include tree & aggregator for Project and City Command-Center dashboards
  const ZONE_TREE_INCLUDE = {
    model: Zone,
    as: 'zones',
    include: [
      {
        model: Ward,
        as: 'wards',
        include: [
          {
            model: Street,
            as: 'streets',
            include: [
              {
                model: Device,
                as: 'devices',
                include: [{ model: DeviceLatestState, as: 'latestState' }],
              },
            ],
          },
          { model: CCMS, as: 'ccmsUnits' },
        ],
      },
    ],
  };

  async function buildHierarchyDashboard({ cities = [], zones, from, to }) {
    const wards = zones.flatMap(z => z.wards || []);
    const streets = wards.flatMap(w => w.streets || []);
    const allDevices = streets.flatMap(s => s.devices || []).filter(d => d.status === 'active');
    const deviceIds = allDevices.map(d => d.id);
    const rawCcms = wards.flatMap(w => w.ccmsUnits || []);

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const fromStr = from || todayStr;
    const toStr = to || todayStr;
    const fromDate = new Date(fromStr.includes('T') ? fromStr : `${fromStr}T00:00:00+05:30`);
    const toDate = new Date(toStr.includes('T') ? toStr : `${toStr}T23:59:59.999+05:30`);
    const singleDay = fromStr.slice(0, 10) === toStr.slice(0, 10);

    let ccmsEnergyPeriod = 0;
    let ilmEnergyPeriod = 0;
    let ccmsActiveLoadKw = 0;
    let ccmsPeakKw = 0;
    let ccmsRunHours = 0;

    // Fetch all ILM Telemetry in range for project devices once
    const allIlmRows = deviceIds.length > 0
      ? await Telemetry.findAll({
          where: {
            device_id: deviceIds,
            server_timestamp: { [Op.between]: [fromDate, toDate] },
          },
          attributes: ['device_id', 'kwh', 'server_timestamp'],
          order: [['server_timestamp', 'ASC']],
          raw: true,
        })
      : [];

    const ilmRowsByDevice = new Map();
    for (const r of allIlmRows) {
      const key = String(r.device_id);
      if (!ilmRowsByDevice.has(key)) ilmRowsByDevice.set(key, []);
      ilmRowsByDevice.get(key).push(r);
    }

    const calcDeltaKwh = (rows, field) => {
      if (!rows || rows.length === 0) return 0;
      const vals = rows.map(r => Number(r[field])).filter(v => Number.isFinite(v));
      if (vals.length === 0) return 0;
      if (vals.length === 1) return +vals[0].toFixed(2);
      return Math.max(0, +(vals[vals.length - 1] - vals[0]).toFixed(2));
    };

    const seriesBuckets = new Map();
    const bucketKeyOf = (dt) => {
      const d = new Date(dt);
      if (singleDay) {
        const hh = d.toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false });
        return `${hh.padStart(2, '0')}:00`;
      }
      return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    };

    const ccmsList = await Promise.all(
      rawCcms.map(async (c) => {
        const [latestTel, rangeRows] = await Promise.all([
          CcmsTelemetry.findOne({
            where: { ccms_id: c.id },
            order: [['timestamp', 'DESC']],
          }),
          CcmsTelemetry.findAll({
            where: {
              ccms_id: c.id,
              timestamp: { [Op.between]: [fromDate, toDate] },
            },
            attributes: ['timestamp', 'energy_kwh', 'active_power_kw', 'run_hours'],
            order: [['timestamp', 'ASC']],
            raw: true,
          }),
        ]);

        const kwhPeriod = calcDeltaKwh(rangeRows, 'energy_kwh');
        const maxRangeKw = rangeRows.reduce((mx, r) => Math.max(mx, Number(r.active_power_kw || 0)), 0);
        const activeKw = Number(latestTel?.active_power_kw || 0);

        const ccmsDevs = allDevices.filter(d => String(d.ccms_id) === String(c.id));
        const ilmKwh = +ccmsDevs
          .reduce((sum, d) => sum + calcDeltaKwh(ilmRowsByDevice.get(String(d.id)), 'kwh'), 0)
          .toFixed(2);

        // Populate energy series buckets from CCMS telemetry
        if (rangeRows.length > 0) {
          const byBucket = new Map();
          for (const r of rangeRows) {
            const bk = bucketKeyOf(r.timestamp);
            if (!byBucket.has(bk)) byBucket.set(bk, []);
            byBucket.get(bk).push(r);
          }
          for (const [bk, rows] of byBucket.entries()) {
            if (!seriesBuckets.has(bk)) seriesBuckets.set(bk, { label: bk, ccmsKwh: 0, ilmKwh: 0 });
            seriesBuckets.get(bk).ccmsKwh += calcDeltaKwh(rows, 'energy_kwh');
          }
        }

        ccmsEnergyPeriod += kwhPeriod;
        ccmsActiveLoadKw += activeKw;
        ccmsPeakKw += maxRangeKw > 0 ? maxRangeKw : activeKw;
        ccmsRunHours += Number(latestTel?.run_hours ?? c.burn_hours ?? 0);

        return {
          ...c.toJSON(),
          kwh_today: +kwhPeriod.toFixed(2),
          ilm_kwh: ilmKwh,
          variance_kwh: +(kwhPeriod - ilmKwh).toFixed(2),
          active_power_kw: +activeKw.toFixed(2),
          latest_meter_kwh: Number(latestTel?.energy_kwh || 0),
          latest_telemetry: latestTel,
          device_count: ccmsDevs.length,
        };
      })
    );

    const zoneToCityMap = new Map();
    for (const c of cities) {
      for (const z of (c.zones || [])) {
        zoneToCityMap.set(String(z.id), {
          city_id: c.id || null,
          city_name: c.name || null,
        });
      }
    }

    const deviceLocMap = new Map();
    for (const z of zones) {
      const cityInfo = zoneToCityMap.get(String(z.id)) || {};
      for (const w of (z.wards || [])) {
        for (const s of (w.streets || [])) {
          for (const d of (s.devices || [])) {
            deviceLocMap.set(String(d.id), {
              city_id: cityInfo.city_id || null,
              city_name: cityInfo.city_name || null,
              zone_id: z.id || null,
              zone_name: z.name || null,
              ward_id: w.id || null,
              ward_name: w.name || null,
              street_id: s.id || null,
              street_name: s.name || null,
            });
          }
        }
      }
    }

    // Total ILM kWh across all devices in the project + populate ILM series buckets
    const deviceSummary = [];
    for (const d of allDevices) {
      const dRows = ilmRowsByDevice.get(String(d.id)) || [];
      const devKwh = calcDeltaKwh(dRows, 'kwh');
      ilmEnergyPeriod += devKwh;
      const loc = deviceLocMap.get(String(d.id)) || {};
      deviceSummary.push({
        id: d.id,
        uid: d.uid,
        name: d.name,
        ccms_id: d.ccms_id || null,
        phase: d.phase || 'R',
        city_id: loc.city_id || null,
        city_name: loc.city_name || null,
        zone_id: loc.zone_id,
        zone_name: loc.zone_name,
        ward_id: loc.ward_id,
        ward_name: loc.ward_name,
        street_id: loc.street_id,
        street_name: loc.street_name,
        latitude: d.latitude != null ? Number(d.latitude) : null,
        longitude: d.longitude != null ? Number(d.longitude) : null,
        voltage: Number(d.latestState?.voltage || 0),
        real_power: Number(d.latestState?.real_power || 0),
        connectivity_status: d.connectivity_status,
        light_status: d.light_status,
        health_status: d.health_status,
        kwh: devKwh,
      });
      if (dRows.length > 0) {
        const byBucket = new Map();
        for (const r of dRows) {
          const bk = bucketKeyOf(r.server_timestamp);
          if (!byBucket.has(bk)) byBucket.set(bk, []);
          byBucket.get(bk).push(r);
        }
        for (const [bk, rows] of byBucket.entries()) {
          if (!seriesBuckets.has(bk)) seriesBuckets.set(bk, { label: bk, ccmsKwh: 0, ilmKwh: 0 });
          seriesBuckets.get(bk).ilmKwh += calcDeltaKwh(rows, 'kwh');
        }
      }
    }

    const energySeries = Array.from(seriesBuckets.values())
      .sort((a, b) => a.label.localeCompare(b.label))
      .map(b => ({
        label: b.label,
        ccmsKwh: +b.ccmsKwh.toFixed(2),
        ilmKwh: +b.ilmKwh.toFixed(2),
      }));

    const ccmsComparison = ccmsList.map(c => ({
      id: c.id,
      uid: c.uid,
      name: c.name,
      ccmsKwh: c.kwh_today,
      ilmKwh: c.ilm_kwh,
      varianceKwh: c.variance_kwh,
      deviceCount: c.device_count,
    }));

    const deviceRunHours = allDevices.reduce((sum, d) => sum + Number(d.latestState?.run_hours || 0), 0);
    const deviceActiveKw = allDevices
      .filter(d => d.light_status === 'on')
      .reduce((sum, d) => sum + Number(d.latestState?.real_power || 0), 0) / 1000;

    let activeFaults = 0;
    let openMaintenance = 0;
    let allFaults = [];
    if (deviceIds.length > 0) {
      [activeFaults, openMaintenance, allFaults] = await Promise.all([
        Alert.count({ where: { device_id: deviceIds, status: { [Op.in]: ['open', 'acknowledged', 'assigned', 'in_progress'] } } }),
        MaintenanceTicket.count({ where: { device_id: deviceIds, status: { [Op.in]: ['open', 'assigned', 'in_progress', 'pending'] } } }),
        Alert.findAll({
          where: { device_id: deviceIds },
          include: [{ model: Device, as: 'device', attributes: ['id', 'uid', 'name'] }],
          order: [['detected_at', 'DESC']],
          limit: 500,
        }),
      ]);
    }
    const recentAlerts = allFaults.filter(a => a.status === 'open').slice(0, 6);

    const energyToday = ccmsEnergyPeriod > 0 ? ccmsEnergyPeriod : ilmEnergyPeriod;
    const runningHours = ccmsRunHours > 0 ? ccmsRunHours : deviceRunHours;
    const currentActiveDemandKw = ccmsActiveLoadKw > 0 ? ccmsActiveLoadKw : deviceActiveKw;

    const summarizeDevices = (devs) => ({
      totalDevices: devs.length,
      online: devs.filter(d => d.connectivity_status === 'online').length,
      offline: devs.filter(d => d.connectivity_status === 'offline').length,
      warning: devs.filter(d => d.connectivity_status === 'warning').length,
      lightsOn: devs.filter(d => d.light_status === 'on').length,
      lightsOff: devs.filter(d => d.light_status === 'off').length,
      faults: devs.filter(d => d.health_status === 'fault').length,
    });

    const zoneSummary = zones.map((zone) => {
      const zDevices = (zone.wards || []).flatMap(w => (w.streets || []).flatMap(s => s.devices || [])).filter(d => d.status === 'active');
      return { id: zone.id, name: zone.name, code: zone.code, ...summarizeDevices(zDevices) };
    });

    const wardSummary = wards.map((ward) => {
      const wDevices = (ward.streets || []).flatMap(s => s.devices || []).filter(d => d.status === 'active');
      return { id: ward.id, name: ward.name, code: ward.code, ...summarizeDevices(wDevices) };
    });

    const streetSummary = streets.map((street) => {
      const sDevices = (street.devices || []).filter(d => d.status === 'active');
      return { id: street.id, name: street.name, code: street.code, ...summarizeDevices(sDevices) };
    });

    const mapZones = (zoneList) => (zoneList || []).map((zone) => ({
      id: zone.id || null,
      name: zone.name || 'Zone',
      wards: (zone.wards || []).map((ward) => ({
        id: ward.id || null,
        name: ward.name || 'Ward',
        ccmsUnits: (ward.ccmsUnits || []).map((c) => ({
          id: c.id,
          uid: c.uid,
          name: c.name,
          street_id: c.street_id || null,
          connectivity_status: c.connectivity_status,
        })),
        streets: (ward.streets || []).map((street) => ({
          id: street.id,
          name: street.name,
          devices: (street.devices || [])
            .filter(d => d.status === 'active')
            .map((d) => ({
              id: d.id,
              uid: d.uid,
              name: d.name,
              ccms_id: d.ccms_id,
              phase: d.phase,
              connectivity_status: d.connectivity_status,
              light_status: d.light_status,
              health_status: d.health_status,
            })),
        })),
      })),
    }));

    const hierarchyTree = mapZones(zones);
    const cityTree = (cities || []).map((city) => ({
      id: city.id || null,
      name: city.name || 'City',
      zones: mapZones(city.zones || []),
    }));

    return {
      counts: {
        zonesCount: zones.length,
        wardsCount: wards.length,
        streetsCount: streets.length,
      },
      kpis: {
        totalCcms: ccmsList.length,
        onlineCcms: ccmsList.filter(c => c.connectivity_status === 'online').length,
        totalDevices: allDevices.length,
        lightsOn: allDevices.filter(d => d.light_status === 'on').length,
        lightsOff: allDevices.filter(d => d.light_status === 'off').length,
        online: allDevices.filter(d => d.connectivity_status === 'online').length,
        offline: allDevices.filter(d => d.connectivity_status === 'offline').length,
        warning: allDevices.filter(d => d.connectivity_status === 'warning').length,
        activeFaults,
        openMaintenance,
        energyToday: parseFloat(energyToday || 0).toFixed(2),
        ccmsKwh: parseFloat(ccmsEnergyPeriod || 0).toFixed(2),
        ilmKwh: parseFloat(ilmEnergyPeriod || 0).toFixed(2),
        runningHours: parseFloat(runningHours || 0).toFixed(0),
      },
      range: { from: fromStr.slice(0, 10), to: toStr.slice(0, 10) },
      zones: zoneSummary,
      wards: wardSummary,
      streets: streetSummary,
      devices: deviceSummary,
      cityTree,
      hierarchyTree,
      ccmsList,
      ccmsComparison,
      energySeries,
      recentAlerts,
      faults: allFaults,
      energySummary: {
        currentActiveDemandKw: +currentActiveDemandKw.toFixed(2),
        peakDemandKw: +(ccmsPeakKw > 0 ? ccmsPeakKw : currentActiveDemandKw).toFixed(2),
      },
    };
  }

  // ── Project Command-Center Dashboard ───────────────────────────
  fastify.get('/projects/:id/dashboard', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const project = await Project.findByPk(req.params.id, {
      include: [{ model: City, as: 'cities', include: [ZONE_TREE_INCLUDE] }],
    });
    if (!project) return reply.status(404).send({ error: 'Project not found' });

    const cities = project.cities || [];
    const zones = cities.flatMap(c => c.zones || []);
    const dash = await buildHierarchyDashboard({ cities, zones, from: req.query.from, to: req.query.to });

    return {
      project: {
        id: project.id,
        name: project.name,
        code: project.code,
        client: project.client,
        status: project.status,
        start_date: project.start_date,
        end_date: project.end_date,
        citiesCount: cities.length,
        ...dash.counts,
      },
      ...dash,
    };
  });

  // ── City Command-Center Dashboard ──────────────────────────────
  fastify.get('/cities/:id/dashboard', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const city = await City.findByPk(req.params.id, {
      include: [{ model: Project, as: 'project' }, ZONE_TREE_INCLUDE],
    });
    if (!city) return reply.status(404).send({ error: 'City not found' });

    const zones = city.zones || [];
    const dash = await buildHierarchyDashboard({ zones, from: req.query.from, to: req.query.to });

    return {
      city: {
        id: city.id,
        name: city.name,
        code: city.state || city.country || '',
        client: city.project?.name ? `Project: ${city.project.name}` : (city.country || ''),
        state: city.state,
        country: city.country,
        timezone: city.timezone,
        status: city.status || 'active',
        ...dash.counts,
      },
      ...dash,
    };
  });

  // ── Zone Command-Center Dashboard ──────────────────────────────
  fastify.get('/zones/:id/dashboard', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const zone = await Zone.findByPk(req.params.id, {
      include: [{ model: City, as: 'city' }, ...ZONE_TREE_INCLUDE.include],
    });
    if (!zone) return reply.status(404).send({ error: 'Zone not found' });

    const dash = await buildHierarchyDashboard({ zones: [zone], from: req.query.from, to: req.query.to });

    return {
      zone: {
        id: zone.id,
        name: zone.name,
        code: zone.code,
        client: zone.city?.name ? `City: ${zone.city.name}` : '',
        description: zone.description,
        status: zone.status || 'active',
        ...dash.counts,
      },
      ...dash,
    };
  });

  // ── Ward Command-Center Dashboard ──────────────────────────────
  fastify.get('/wards/:id/dashboard', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const ward = await Ward.findByPk(req.params.id, {
      include: [{ model: Zone, as: 'zone' }, ...ZONE_TREE_INCLUDE.include[0].include],
    });
    if (!ward) return reply.status(404).send({ error: 'Ward not found' });

    const dash = await buildHierarchyDashboard({ zones: [{ wards: [ward] }], from: req.query.from, to: req.query.to });

    return {
      ward: {
        id: ward.id,
        name: ward.name,
        code: ward.number || ward.code || '',
        client: ward.zone?.name ? `Zone: ${ward.zone.name}` : '',
        description: ward.description,
        status: ward.status || 'active',
        ...dash.counts,
      },
      ...dash,
    };
  });

  // ── Street Command-Center Dashboard ────────────────────────────
  fastify.get('/streets/:id/dashboard', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const street = await Street.findByPk(req.params.id, {
      include: [
        { model: Ward, as: 'ward', include: [{ model: CCMS, as: 'ccmsUnits' }] },
        { model: Device, as: 'devices', include: [{ model: DeviceLatestState, as: 'latestState' }] },
      ],
    });
    if (!street) return reply.status(404).send({ error: 'Street not found' });

    const streetDeviceCcmsIds = new Set((street.devices || []).map(d => String(d.ccms_id)).filter(Boolean));
    const streetCcms = (street.ward?.ccmsUnits || []).filter(
      c => streetDeviceCcmsIds.size === 0 || streetDeviceCcmsIds.has(String(c.id))
    );

    const dash = await buildHierarchyDashboard({
      zones: [{ wards: [{ streets: [street], ccmsUnits: streetCcms }] }],
      from: req.query.from,
      to: req.query.to,
    });

    return {
      street: {
        id: street.id,
        name: street.name,
        code: street.code || '',
        client: street.ward?.name ? `Ward: ${street.ward.name}` : '',
        description: street.description,
        status: street.status || 'active',
        ...dash.counts,
      },
      ...dash,
    };
  });

  // ── Cities ─────────────────────────────────────────────────────
  fastify.get('/cities', { preHandler: [fastify.authenticate] }, async (req) => {
    const where = {};
    if (req.query.project_id) where.project_id = req.query.project_id;
    return City.findAll({ where, include: [{ model: Project, as: 'project' }], order: [['name', 'ASC']] });
  });

  fastify.post('/cities', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const c = await City.create(req.body);
    return reply.status(201).send(c);
  });

  fastify.put('/cities/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const c = await City.findByPk(req.params.id);
    if (!c) return reply.status(404).send({ error: 'Not found' });
    await c.update(req.body); return c;
  });

  fastify.delete('/cities/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const c = await City.findByPk(req.params.id);
    if (!c) return reply.status(404).send({ error: 'Not found' });
    await deleteCitiesByIds([c.id]);
    return { success: true };
  });

  // ── Zones ──────────────────────────────────────────────────────
  fastify.get('/zones', { preHandler: [fastify.authenticate] }, async (req) => {
    const where = {};
    if (req.query.city_id) where.city_id = req.query.city_id;
    return Zone.findAll({ where, include: [{ model: City, as: 'city' }], order: [['name', 'ASC']] });
  });

  fastify.post('/zones', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const z = await Zone.create(req.body);
    return reply.status(201).send(z);
  });

  fastify.put('/zones/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const z = await Zone.findByPk(req.params.id);
    if (!z) return reply.status(404).send({ error: 'Not found' });
    await z.update(req.body); return z;
  });

  fastify.delete('/zones/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const z = await Zone.findByPk(req.params.id);
    if (!z) return reply.status(404).send({ error: 'Not found' });
    await deleteZonesByIds([z.id]);
    return { success: true };
  });

  // ── Wards ──────────────────────────────────────────────────────
  fastify.get('/wards', { preHandler: [fastify.authenticate] }, async (req) => {
    const where = {};
    if (req.query.zone_id) where.zone_id = req.query.zone_id;
    return Ward.findAll({ where, include: [{ model: Zone, as: 'zone' }], order: [['name', 'ASC']] });
  });

  fastify.post('/wards', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const w = await Ward.create(req.body);
    return reply.status(201).send(w);
  });

  fastify.put('/wards/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const w = await Ward.findByPk(req.params.id);
    if (!w) return reply.status(404).send({ error: 'Not found' });
    await w.update(req.body); return w;
  });

  fastify.delete('/wards/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const w = await Ward.findByPk(req.params.id);
    if (!w) return reply.status(404).send({ error: 'Not found' });
    await deleteWardsByIds([w.id]);
    return { success: true };
  });

  // ── Streets ────────────────────────────────────────────────────
  fastify.get('/streets', { preHandler: [fastify.authenticate] }, async (req) => {
    const where = {};
    if (req.query.ward_id) where.ward_id = req.query.ward_id;
    return Street.findAll({ where, include: [{ model: Ward, as: 'ward' }], order: [['name', 'ASC']] });
  });

  fastify.post('/streets', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const s = await Street.create(req.body);
    return reply.status(201).send(s);
  });

  fastify.put('/streets/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const s = await Street.findByPk(req.params.id);
    if (!s) return reply.status(404).send({ error: 'Not found' });
    await s.update(req.body); return s;
  });

  fastify.delete('/streets/:id', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const s = await Street.findByPk(req.params.id);
    if (!s) return reply.status(404).send({ error: 'Not found' });
    await deleteStreetsByIds([s.id]);
    return { success: true };
  });

  // ── Shared Hierarchy History (CCMS + Device last 200 / From-To) ─
  fastify.get('/:scopeType/:id/history', { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { scopeType, id } = req.params;
    const { from, to, limit = 200 } = req.query;
    const rowLimit = Math.min(parseInt(limit, 10) || 200, 200);

    let zones = [];
    if (scopeType === 'projects') {
      const p = await Project.findByPk(id, { include: [{ model: City, as: 'cities', include: [ZONE_TREE_INCLUDE] }] });
      if (!p) return reply.status(404).send({ error: 'Project not found' });
      zones = (p.cities || []).flatMap(c => c.zones || []);
    } else if (scopeType === 'cities') {
      const c = await City.findByPk(id, { include: [ZONE_TREE_INCLUDE] });
      if (!c) return reply.status(404).send({ error: 'City not found' });
      zones = c.zones || [];
    } else if (scopeType === 'zones') {
      const z = await Zone.findByPk(id, { include: [...ZONE_TREE_INCLUDE.include] });
      if (!z) return reply.status(404).send({ error: 'Zone not found' });
      zones = [z];
    } else if (scopeType === 'wards') {
      const w = await Ward.findByPk(id, { include: [{ model: Zone, as: 'zone' }, ...ZONE_TREE_INCLUDE.include[0].include] });
      if (!w) return reply.status(404).send({ error: 'Ward not found' });
      zones = [{ id: w.zone?.id, name: w.zone?.name || '', wards: [w] }];
    } else if (scopeType === 'streets') {
      const st = await Street.findByPk(id, {
        include: [
          { model: Ward, as: 'ward', include: [{ model: Zone, as: 'zone' }, { model: CCMS, as: 'ccmsUnits' }] },
          { model: Device, as: 'devices' },
        ],
      });
      if (!st) return reply.status(404).send({ error: 'Street not found' });
      const stCcmsIds = new Set((st.devices || []).map(d => String(d.ccms_id)).filter(Boolean));
      const stCcms = (st.ward?.ccmsUnits || []).filter(c => stCcmsIds.size === 0 || stCcmsIds.has(String(c.id)));
      zones = [{
        id: st.ward?.zone?.id,
        name: st.ward?.zone?.name || '',
        wards: [{ id: st.ward?.id, name: st.ward?.name || '', ccmsUnits: stCcms, streets: [st] }],
      }];
    } else {
      return reply.status(400).send({ error: 'Invalid scopeType' });
    }

    const ccmsMeta = new Map();
    const devMeta = new Map();
    for (const z of zones) {
      for (const w of (z.wards || [])) {
        const wardLoc = [z.name, w.name].filter(Boolean).join(' › ');
        for (const c of (w.ccmsUnits || [])) {
          ccmsMeta.set(String(c.id), { uid: c.uid, name: c.name, location: wardLoc || '—' });
        }
        for (const s of (w.streets || [])) {
          const streetLoc = [z.name, w.name, s.name].filter(Boolean).join(' › ');
          for (const d of (s.devices || [])) {
            if (d.status === 'active') {
              devMeta.set(String(d.id), { uid: d.uid, name: d.name, location: streetLoc || '—' });
            }
          }
        }
      }
    }

    const ccmsIds = Array.from(ccmsMeta.keys()).map(Number);
    const deviceIds = Array.from(devMeta.keys()).map(Number);

    const fromDate = from ? new Date(from.includes('T') ? from : `${from}T00:00:00+05:30`) : null;
    const toDate = to ? new Date(to.includes('T') ? to : `${to}T23:59:59.999+05:30`) : null;

    const ccmsWhere = ccmsIds.length > 0 ? { ccms_id: ccmsIds } : null;
    if (ccmsWhere && (fromDate || toDate)) {
      ccmsWhere.timestamp = {};
      if (fromDate) ccmsWhere.timestamp[Op.gte] = fromDate;
      if (toDate) ccmsWhere.timestamp[Op.lte] = toDate;
    }

    const devWhere = deviceIds.length > 0 ? { device_id: deviceIds } : null;
    if (devWhere && (fromDate || toDate)) {
      devWhere.server_timestamp = {};
      if (fromDate) devWhere.server_timestamp[Op.gte] = fromDate;
      if (toDate) devWhere.server_timestamp[Op.lte] = toDate;
    }

    const [ccmsRows, devRows] = await Promise.all([
      ccmsWhere
        ? CcmsTelemetry.findAll({ where: ccmsWhere, order: [['timestamp', 'DESC']], limit: rowLimit, raw: true })
        : [],
      devWhere
        ? Telemetry.findAll({ where: devWhere, order: [['server_timestamp', 'DESC']], limit: rowLimit, raw: true })
        : [],
    ]);

    return {
      ccmsHistory: ccmsRows.map(r => {
        const meta = ccmsMeta.get(String(r.ccms_id)) || {};
        return { ...r, ccms_uid: meta.uid || `CCMS#${r.ccms_id}`, ccms_name: meta.name || '', location: meta.location || '—' };
      }),
      deviceHistory: devRows.map(r => {
        const meta = devMeta.get(String(r.device_id)) || {};
        return { ...r, device_uid: meta.uid || r.uid || `DEV#${r.device_id}`, device_name: meta.name || '', location: meta.location || '—' };
      }),
    };
  });
}
