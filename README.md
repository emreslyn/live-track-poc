# Canlı Takip PoC (Cesium + MQTT + WebSocket + TimescaleDB)

```
simulator ──MQTT──► mosquitto ──► backend ──► TimescaleDB/PostGIS
                                     └──WS──► frontend (Cesium)
                                     ◄─REST /history─┘
```

## Çalıştırma
```bash
docker compose up -d                       # mosquitto + timescaledb

cd backend   && npm install && npm start   # :3000  (REST /history, WS /live)
cd simulator && npm install && npm start   # 100 araç, 1 sn aralıkla
cd frontend  && npm install && npm run dev # :5173
```

## Ortam değişkenleri
- simulator: `MQTT_URL`, `VEHICLES` (100), `TICK_MS` (1000)
- backend: `PORT`, `MQTT_URL`, `MQTT_TOPIC`, `DATABASE_URL`, `FLUSH_MS`
- frontend: `VITE_API_URL`, `VITE_WS_URL` (.env.example)

## Notlar
- Canlı modda `PointPrimitiveCollection`, geçmiş modda `SampledPositionProperty` + Cesium Clock/Timeline kullanılır.
- Geçmiş sorgusu `time_bucket` ile downsample edilir (`step` saniye).
- Geçmişte veri olması için simülatörü önce birkaç dakika çalıştırın.
