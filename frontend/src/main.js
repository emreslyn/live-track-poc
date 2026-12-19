import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const WS_URL = import.meta.env.VITE_WS_URL ?? 'ws://localhost:3000/live';

// Ion token gerektirmeyen OSM zemin
const viewer = new Cesium.Viewer('cesiumContainer', {
  baseLayer: new Cesium.ImageryLayer(
    new Cesium.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }),
  ),
  baseLayerPicker: true,
  geocoder: false,
  requestRenderMode: true,
});

viewer.camera.setView({
  destination: Cesium.Cartesian3.fromDegrees(32.85, 39.93, 40000),
});

const statusEl = document.getElementById('status');
const btnLive = document.getElementById('btnLive');
const btnReplay = document.getElementById('btnReplay');
const rangeEl = document.getElementById('range');

let mode = null;

// ---------- LIVE ----------
const points = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection());
const livePoints = new Map(); // id -> PointPrimitive
const pending = new Map();    // id -> son mesaj (batch için)
let ws;

function connectWs() {
  ws = new WebSocket(WS_URL);
  ws.onopen = () => mode === 'live' && (statusEl.textContent = 'canlı');
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    pending.set(m.id, m);
  };
  ws.onclose = () => {
    if (mode === 'live') statusEl.textContent = 'yeniden bağlanıyor…';
    setTimeout(connectWs, 2000);
  };
}

// Her mesajda render etmek yerine 200 ms'lik tamponla güncelle
setInterval(() => {
  if (mode !== 'live'){
    return pending.clear();
  }
  for (const m of pending.values()) {
    const pos = Cesium.Cartesian3.fromDegrees(m.lon, m.lat);
    const p = livePoints.get(m.id);
    if (p) {
      p.position = pos;
    } else {
      livePoints.set(m.id, points.add({
        position: pos, pixelSize: 8, color: Cesium.Color.fromCssColorString('#effb08ff'),
      }));
    }
  }
  pending.clear();
  viewer.scene.requestRender();
}, 200);

function enterLive() {
  mode = 'live';
  viewer.entities.removeAll();
  points.show = true;
  const c = viewer.clock;
  c.clockRange = Cesium.ClockRange.UNBOUNDED;
  c.multiplier = 1;
  c.currentTime = Cesium.JulianDate.now();
  c.shouldAnimate = true;
  statusEl.textContent = ws?.readyState === 1 ? 'canlı' : 'bağlanıyor…';
}

// ---------- REPLAY ----------
async function enterReplay() {
  mode = 'replay';
  points.show = false;
  statusEl.textContent = 'yükleniyor…';

  const minutes = Number(rangeEl.value);
  const to = new Date();
  const from = new Date(to.getTime() - minutes * 60_000);
  const step = Math.max(1, Math.round((minutes * 60) / 300)); // ~300 örnek/araç

  const res = await fetch(
    `${API}/history?from=${from.toISOString()}&to=${to.toISOString()}&step=${step}`,
  );
  const rows = await res.json();
  if (mode !== 'replay') return; // kullanıcı bu arada moddan çıktı

  viewer.entities.removeAll();
  const props = new Map();
  for (const r of rows) {
    let prop = props.get(r.id);
    if (!prop) {
      prop = new Cesium.SampledPositionProperty();
      prop.setInterpolationOptions({
        interpolationDegree: 1,
        interpolationAlgorithm: Cesium.LinearApproximation,
      });
      props.set(r.id, prop);
    }
    prop.addSample(
      Cesium.JulianDate.fromIso8601(r.t),
      Cesium.Cartesian3.fromDegrees(r.lon, r.lat),
    );
  }
  for (const [id, position] of props) {
    viewer.entities.add({
      id,
      position,
      point: { pixelSize: 8, color: Cesium.Color.fromCssColorString('#e03030ff') },
      path: {
        leadTime: 0, trailTime: 60, width: 2,
        material: Cesium.Color.fromCssColorString('#5030e0ff').withAlpha(0.6),
      },
    });
  }

  const start = Cesium.JulianDate.fromDate(from);
  const stop = Cesium.JulianDate.fromDate(to);
  const c = viewer.clock;
  c.startTime = start.clone();
  c.stopTime = stop.clone();
  c.currentTime = start.clone();
  c.clockRange = Cesium.ClockRange.LOOP_STOP;
  c.multiplier = 10;
  c.shouldAnimate = true;
  viewer.timeline.zoomTo(start, stop);
  statusEl.textContent = `${props.size} araç, ${rows.length} örnek`;
}

// ---------- UI ----------
function setActive(btn) {
  btnLive.classList.toggle('active', btn === btnLive);
  btnReplay.classList.toggle('active', btn === btnReplay);
}
btnLive.onclick = () => { setActive(btnLive); enterLive(); };
btnReplay.onclick = () => { setActive(btnReplay); enterReplay().catch(() => (statusEl.textContent = 'hata')); };
rangeEl.onchange = () => mode === 'replay' && enterReplay();

connectWs();
enterLive();
