const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FRED_IDS = { DFII10: true, T10YIE: true };
const CNBC_URL = 'https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=US10YTIP&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1';
const TREASURY_BASE = 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/';

function send(res, status, contentType, body) {
  res.status(status);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'no-store');
  res.send(body);
}

function errText(e) {
  if (!e) return 'unknown';
  let s = e.message ? e.message : String(e);
  if (e.cause) s += ' (' + (e.cause.code || e.cause.message || 'cause') + ')';
  return s;
}

async function fetchText(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept': '*/*' },
    signal: AbortSignal.timeout(9000)
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { q = !q; continue; }
    if (ch === ',' && !q) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

function parseTreasury(text, target) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return;
  const header = parseCsvLine(lines[0]).map(function (h) { return h.trim().toUpperCase(); });
  const iDate = header.findIndex(function (h) { return h === 'DATE'; });
  const i10 = header.findIndex(function (h) { return h === '10 YR' || h === '10 YR.'; });
  if (iDate < 0 || i10 < 0) return;
  for (let i = 1; i < lines.length; i++) {
    const c = parseCsvLine(lines[i]);
    const m = (c[iDate] || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const v = parseFloat(c[i10]);
    if (!m || !isFinite(v)) continue;
    const iso = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
    target[iso] = v;
  }
}

async function fredCsv(id) {
  const text = await fetchText('https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id);
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 25) throw new Error('FRED data kurang');
  return text.trim() + '\n';
}

async function treasuryCsv(id) {
  const year = new Date().getFullYear();
  const real = {};
  const nom = {};
  for (const y of [year, year - 1]) {
    const base = TREASURY_BASE + y + '/all?type=';
    const tail = '&field_tdr_date_value=' + y + '&page&_format=csv';
    const realText = await fetchText(base + 'daily_treasury_real_yield_curve' + tail);
    parseTreasury(realText, real);
    if (id === 'T10YIE') {
      const nomText = await fetchText(base + 'daily_treasury_yield_curve' + tail);
      parseTreasury(nomText, nom);
    }
  }
  const dates = Object.keys(real).sort();
  let out = 'observation_date,' + id + '\n';
  let count = 0;
  for (const iso of dates) {
    let v = real[iso];
    if (id === 'T10YIE') {
      if (!(iso in nom)) continue;
      v = nom[iso] - real[iso];
    }
    if (!isFinite(v)) continue;
    out += iso + ',' + v.toFixed(2) + '\n';
    count++;
  }
  if (count < 25) throw new Error('Treasury data kurang');
  return out;
}

module.exports = async function handler(req, res) {
  const type = String(req.query.type || '');
  try {
    if (type === 'tv') {
      if (req.method !== 'POST') return send(res, 405, 'application/json', JSON.stringify({ error: 'Method not allowed' }));
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      let parsed;
      try { parsed = JSON.parse(body || '{}'); } catch (e) { parsed = null; }
      if (!parsed || !parsed.symbols || !Array.isArray(parsed.symbols.tickers) || !Array.isArray(parsed.columns)) {
        return send(res, 400, 'application/json', JSON.stringify({ error: 'Body tidak valid' }));
      }
      const upstream = await fetch('https://scanner.tradingview.com/global/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
        body,
        signal: AbortSignal.timeout(9000)
      });
      return send(res, upstream.status, 'application/json; charset=utf-8', await upstream.text());
    }
    if (type === 'fred') {
      const id = String(req.query.id || '');
      if (!FRED_IDS[id]) return send(res, 400, 'application/json', JSON.stringify({ error: 'id tidak didukung' }));
      let csv = null;
      let fredErr = null;
      try { csv = await fredCsv(id); } catch (e) { fredErr = e; }
      if (!csv) {
        try { csv = await treasuryCsv(id); } catch (e2) {
          return send(res, 502, 'application/json', JSON.stringify({ error: 'Sumber data gagal: FRED ' + errText(fredErr) + ' | Treasury ' + errText(e2) }));
        }
      }
      return send(res, 200, 'text/csv; charset=utf-8', csv);
    }
    if (type === 'cnbc') {
      const upstream = await fetch(CNBC_URL, {
        headers: { 'User-Agent': UA, Referer: 'https://www.cnbc.com/' },
        signal: AbortSignal.timeout(9000)
      });
      return send(res, upstream.status, 'application/json; charset=utf-8', await upstream.text());
    }
    return send(res, 400, 'application/json', JSON.stringify({ error: 'type tidak dikenal' }));
  } catch (e) {
    return send(res, 502, 'application/json', JSON.stringify({ error: 'Upstream gagal: ' + errText(e) }));
  }
};
