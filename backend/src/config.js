export const config = {
  port: Number(process.env.PORT ?? 3000),
  mqttUrl: process.env.MQTT_URL ?? 'mqtt://localhost:1883',
  mqttTopic: process.env.MQTT_TOPIC ?? 'fleet/vehicle/+/position',
  pg: process.env.DATABASE_URL ?? 'postgres://poc:poc@localhost:5432/tracking',
  flushMs: Number(process.env.FLUSH_MS ?? 500),
};
