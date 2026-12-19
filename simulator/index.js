import mqtt from 'mqtt';

const BROKER = process.env.MQTT_URL ?? 'mqtt://localhost:1883';
const COUNT = Number(process.env.VEHICLES ?? 100);
const TICK_MS = Number(process.env.TICK_MS ?? 1000);
const CENTER = { lon: 32.85, lat: 39.93 }; // Ankara

const client = mqtt.connect(BROKER);

const vehicles = Array.from({ length: COUNT }, (_, i) => ({
  id: `veh-${String(i + 1).padStart(3, '0')}`,
  lon: CENTER.lon + (Math.random() - 0.5) * 0.2,
  lat: CENTER.lat + (Math.random() - 0.5) * 0.2,
  heading: Math.random() * 360,
  speed: 5 + Math.random() * 15, // m/s
}));

function step(v, dt) {
  v.heading = (v.heading + (Math.random() - 0.5) * 30 + 360) % 360;
  v.speed = Math.min(25, Math.max(3, v.speed + (Math.random() - 0.5) * 2));
  const d = v.speed * dt;
  const rad = (v.heading * Math.PI) / 180;
  v.lat += (d * Math.cos(rad)) / 111_320;
  v.lon += (d * Math.sin(rad)) / (111_320 * Math.cos((v.lat * Math.PI) / 180));
}

client.on('connect', () => {
  console.log(`connected to ${BROKER}, simulating ${COUNT} vehicles`);
  setInterval(() => {
    for (const v of vehicles) {
      step(v, TICK_MS / 1000);
      const msg = {
        id: v.id,
        ts: new Date().toISOString(),
        lon: +v.lon.toFixed(6),
        lat: +v.lat.toFixed(6),
        heading: +v.heading.toFixed(1),
        speed: +v.speed.toFixed(1),
      };
      client.publish(`fleet/vehicle/${v.id}/position`, JSON.stringify(msg), { qos: 0 });
    }
  }, TICK_MS);
});

client.on('error', (e) => console.error('mqtt error', e.message));
