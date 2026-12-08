import mqtt from 'mqtt';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { CCMS, CcmsTelemetry, Ward } from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

let mqttClient = null;

function parsePacketTime(dtime) {
  if (!dtime) return new Date();
  const normalized = String(dtime).trim().replace(' ', 'T');
  const parsed = new Date(normalized.includes('+') || normalized.endsWith('Z') ? normalized : `${normalized}+05:30`);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function toNum(val, fallback = null) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseDigitalOutput(val) {
  if (typeof val === 'boolean') return val;
  if (val === undefined || val === null) return null;
  const s = String(val).trim().toUpperCase();
  if (s === 'ON' || s === '1' || s === 'TRUE') return true;
  if (s === 'OFF' || s === '0' || s === 'FALSE') return false;
  return null;
}

async function handleCCMSMessage(topic, rawPayload) {
  const payloadStr = rawPayload.toString('utf8').trim();
  if (!payloadStr) return;

  let data;
  try {
    data = JSON.parse(payloadStr);
  } catch (err) {
    console.warn(`⚠️ [MQTT] Non-JSON packet on ${topic}: ${payloadStr}`);
    return;
  }

  const deviceUid = data.id ? String(data.id).trim() : null;
  if (!deviceUid) {
    console.warn(`⚠️ [MQTT] Packet missing "id" on ${topic}`);
    return;
  }

  let ccms = await CCMS.findOne({ where: { uid: deviceUid } });
  if (!ccms) {
    const defaultWard = await Ward.findOne({ order: [['id', 'ASC']] });
    if (!defaultWard) {
      console.error(`❌ [MQTT] Cannot auto-create CCMS ${deviceUid}: no Ward exists in DB`);
      return;
    }
    ccms = await CCMS.create({
      uid: deviceUid,
      name: deviceUid,
      ward_id: defaultWard.id,
      imei: data.imei ? String(data.imei) : null,
      status: 'active',
      connectivity_status: 'online',
      last_seen: new Date(),
    });
    console.log(`🆕 [MQTT] Auto-registered CCMS station ${deviceUid} (id=${ccms.id})`);
  }

  const ts = parsePacketTime(data.dtime);
  const do0Bool = parseDigitalOutput(data.DO0);
  const do1Bool = parseDigitalOutput(data.DO1);
  const runHours = toNum(data.RUNHR, null);

  const ccmsUpdates = {
    connectivity_status: 'online',
    last_seen: new Date(),
  };
  if (data.imei) ccmsUpdates.imei = String(data.imei);
  if (runHours !== null) ccmsUpdates.burn_hours = runHours;
  if (do0Bool !== null) {
    ccmsUpdates.do0_state = do0Bool;
    ccmsUpdates.phase_r_state = do0Bool;
    ccmsUpdates.phase_y_state = do0Bool;
    ccmsUpdates.phase_b_state = do0Bool;
  }
  if (do1Bool !== null) ccmsUpdates.do1_state = do1Bool;

  await ccms.update(ccmsUpdates);

  await CcmsTelemetry.create({
    ccms_id: ccms.id,
    timestamp: ts,
    imei: data.imei ? String(data.imei) : ccms.imei,
    voltage_r: toNum(data.VR),
    voltage_y: toNum(data.VY),
    voltage_b: toNum(data.VB),
    voltage_avg_ln: toNum(data.AVLN),
    voltage_ry: toNum(data.VRY),
    voltage_yb: toNum(data.VYB),
    voltage_rb: toNum(data.VRB),
    voltage_avg_ll: toNum(data.AVLL),
    current_r: toNum(data.IR),
    current_y: toNum(data.IY),
    current_b: toNum(data.IB),
    current_avg: toNum(data.AVGI),
    kw_r: toNum(data.kW1),
    kw_y: toNum(data.kW2),
    kw_b: toNum(data.kW3),
    active_power_kw: toNum(data.TOTKW),
    pf_r: toNum(data.PF1),
    pf_y: toNum(data.PF2),
    pf_b: toNum(data.PF3),
    power_factor: toNum(data.AVGPF),
    freq_r: toNum(data.FREQ1),
    freq_y: toNum(data.FREQ2),
    freq_b: toNum(data.FREQ3),
    frequency_hz: toNum(data.FREQ1 ?? data.FREQ2 ?? data.FREQ3),
    kwh_r: toNum(data.kWh1),
    kwh_y: toNum(data.kWh2),
    kwh_b: toNum(data.kWh3),
    energy_kwh: toNum(data.TOTKWH),
    run_hours: runHours,
    do0: data.DO0 != null ? String(data.DO0) : null,
    do1: data.DO1 != null ? String(data.DO1) : null,
    source: 'mqtt',
  });

  console.log(
    `📥 [MQTT] Stored telemetry for CCMS id=${ccms.id} uid=${deviceUid} from ${topic} | ` +
    `VR=${data.VR} VY=${data.VY} VB=${data.VB} | IR=${data.IR} IY=${data.IY} IB=${data.IB} | ` +
    `TOTKW=${data.TOTKW} TOTKWH=${data.TOTKWH} DO0=${data.DO0} DO1=${data.DO1}`
  );
}

export function startMQTTClient() {
  const brokerUrl = process.env.MQTT_BROKER_URL?.trim();
  const pubTopic = process.env.MQTT_PUB_TOPIC?.trim() || '/ccmsRTUpub/1/#';
  const username = process.env.MQTT_USERNAME?.trim();
  const password = process.env.MQTT_PASSWORD?.trim();

  if (!brokerUrl) {
    console.error('❌ [MQTT] MQTT_BROKER_URL is not set in .env; skipping MQTT connection.');
    return null;
  }

  console.log(`🔌 [MQTT] Connecting via .env: broker=${brokerUrl}, topic=${pubTopic}, user=${username || '(none)'}`);

  const connectOptions = {
    clientId: `techavo-ccms-${process.pid}-${Math.random().toString(16).slice(2, 6)}`,
    reconnectPeriod: 5000,
    connectTimeout: 10000,
  };
  if (username) connectOptions.username = username;
  if (password) connectOptions.password = password;

  mqttClient = mqtt.connect(brokerUrl, connectOptions);

  mqttClient.on('connect', () => {
    console.log(`✅ [MQTT] Connected to broker ${brokerUrl}`);
    mqttClient.subscribe(pubTopic, { qos: 1 }, (err) => {
      if (err) {
        console.error(`❌ [MQTT] Failed to subscribe to ${pubTopic}:`, err.message);
      } else {
        console.log(`📡 [MQTT] Subscribed to ${pubTopic}`);
      }
    });
  });

  mqttClient.on('message', (topic, message) => {
    const raw = message.toString('utf8').trim();
    console.log(`📨 [MQTT] Received on ${topic}: ${raw}`);
    handleCCMSMessage(topic, message).catch((err) => {
      console.error(`❌ [MQTT] Error processing message on ${topic}:`, err.message);
    });
  });

  mqttClient.on('reconnect', () => {
    console.log(`🔄 [MQTT] Reconnecting to broker ${brokerUrl}...`);
  });

  mqttClient.on('offline', () => {
    console.warn(`⚠️ [MQTT] Client offline`);
  });

  mqttClient.on('error', (err) => {
    console.error(`❌ [MQTT] Connection error:`, err.message);
  });

  return mqttClient;
}

export function publishCCMSCommand(deviceId, isOn) {
  const cleanId = String(deviceId).trim();
  const topic = `/ccmsRTUsub/${cleanId}`;
  const state = isOn ? 'ON' : 'OFF';
  const payload = `*RELAY,${cleanId},1,${state}#`;

  if (!mqttClient || !mqttClient.connected) {
    console.warn(`⚠️ [MQTT] Client not connected; cannot publish ${payload} to ${topic}`);
    return { topic, payload, published: false };
  }

  mqttClient.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) {
      console.error(`❌ [MQTT] Publish failed on ${topic}:`, err.message);
    } else {
      console.log(`📤 [MQTT] Published to ${topic}: ${payload}`);
    }
  });

  return { topic, payload, published: true };
}

