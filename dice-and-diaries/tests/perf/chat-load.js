// RNF-05: envío y lectura de mensajes con carga creciente. Umbral declarado antes: p95 < 1000 ms, errores < 1 %.
// Mide el round-trip REST de insertar y leer (Realtime no se mide aquí). Solo contra Supabase local.
import http from "k6/http";
import { check } from "k6";

export const options = {
  stages: [{ duration: "30s", target: 5 }, { duration: "30s", target: 10 }, { duration: "30s", target: 20 }, { duration: "10s", target: 0 }],
  thresholds: { http_req_duration: ["p(95)<1000"], http_req_failed: ["rate<0.01"] },
};

const h = { headers: { apikey: __ENV.KEY, Authorization: `Bearer ${__ENV.KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" } };
const CHAT = __ENV.CHAT || 1;

export default function () {
  const w = http.post(`${__ENV.BASE}/rest/v1/Message`, JSON.stringify({ chatid: Number(CHAT), senderid: 1, senderusername: "k6", content: `k6 ${__VU}-${__ITER}`, type: "text" }), h);
  check(w, { "insert 201": r => r.status === 201 });
  const r = http.get(`${__ENV.BASE}/rest/v1/Message?chatid=eq.${CHAT}&order=id.desc&limit=50`, h);
  check(r, { "read 200": x => x.status === 200 });
}
