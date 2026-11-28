// RNF-06: carga de campañas con carga creciente. Umbral declarado antes: p95 < 2000 ms, errores < 1 %.
// Ejecutar solo contra Supabase local: k6 run -e BASE=http://127.0.0.1:54321 -e KEY=<anon local> campaigns-load.js
import http from "k6/http";
import { check } from "k6";

export const options = {
  stages: [{ duration: "30s", target: 10 }, { duration: "30s", target: 25 }, { duration: "30s", target: 50 }, { duration: "10s", target: 0 }],
  thresholds: { http_req_duration: ["p(95)<2000"], http_req_failed: ["rate<0.01"] },
};

const h = { headers: { apikey: __ENV.KEY, Authorization: `Bearer ${__ENV.KEY}` } };

export default function () {
  // Mismas consultas que fetchCampaigns() en src/mock/db.js
  const r = http.batch([
    ["GET", `${__ENV.BASE}/rest/v1/UserXCampaign?select=campaignid&userid=eq.1`, null, h],
    ["GET", `${__ENV.BASE}/rest/v1/Campaign?select=*`, null, h],
    ["GET", `${__ENV.BASE}/rest/v1/Note?select=campaignid&active=eq.true`, null, h],
  ]);
  r.forEach(x => check(x, { "200": res => res.status === 200 }));
}
