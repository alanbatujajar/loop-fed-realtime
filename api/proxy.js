const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FRED_IDS = { DFII10: true, T10YIE: true };
const CNBC_URL = 'https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=US10YTIP&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1';

function send(res, status, contentType, body) {
  res.status(status);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'no-store');
  res.send(body);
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
        body
      });
      return send(res, upstream.status, 'application/json; charset=utf-8', await upstream.text());
    }
    if (type === 'fred') {
      const id = String(req.query.id || '');
      if (!FRED_IDS[id]) return send(res, 400, 'application/json', JSON.stringify({ error: 'id tidak didukung' }));
      const upstream = await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id, { headers: { 'User-Agent': UA } });
      return send(res, upstream.status, 'text/csv; charset=utf-8', await upstream.text());
    }
    if (type === 'cnbc') {
      const upstream = await fetch(CNBC_URL, { headers: { 'User-Agent': UA, Referer: 'https://www.cnbc.com/' } });
      return send(res, upstream.status, 'application/json; charset=utf-8', await upstream.text());
    }
    return send(res, 400, 'application/json', JSON.stringify({ error: 'type tidak dikenal' }));
  } catch (e) {
    return send(res, 502, 'application/json', JSON.stringify({ error: 'Upstream gagal: ' + (e && e.message ? e.message : String(e)) }));
  }
};
