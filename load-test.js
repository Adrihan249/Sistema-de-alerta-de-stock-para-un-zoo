import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '30s', target: 30 },
    { duration: '10s', target: 60 },
    { duration: '10s', target: 0  },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    error_rate:        ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const HEADERS  = { 'Content-Type': 'application/json' };

const PAYLOADS = [
  { alimento: 'Carne de res',   stockActual: 5,   stockMinimo: 20,  unidad: 'kg'     },
  { alimento: 'Bambu',          stockActual: 150, stockMinimo: 50,  unidad: 'tallos' },
  { alimento: 'Pellets',        stockActual: 80,  stockMinimo: 100, unidad: 'kg'     },
  { alimento: 'Manzanas',       stockActual: 0,   stockMinimo: 30,  unidad: 'kg'     },
  { alimento: 'Ratones vivos',  stockActual: 50,  stockMinimo: 10,  unidad: 'unid'   },
];

export default function () {
  const payload = PAYLOADS[Math.floor(Math.random() * PAYLOADS.length)];
  const res = http.post(`${BASE_URL}/api/stock`, JSON.stringify(payload), { headers: HEADERS });
  const ok = check(res, {
    'status 201':         (r) => r.status === 201,
    'tiene nivelAlerta':  (r) => ['CRITICO','ADVERTENCIA','OK'].includes(JSON.parse(r.body).nivelAlerta),
    'tiempo < 400ms':     (r) => r.timings.duration < 400,
  });
  errorRate.add(!ok);
  sleep(0.3);
}
