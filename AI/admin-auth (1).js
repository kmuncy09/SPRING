/* Auto-translate fallback for dynamic UI content the curated dictionary doesn't cover.
   Uses Google Translate's public "gtx" endpoint (no API key required, but it is an
   UNOFFICIAL endpoint with no SLA/rate-limit guarantee — fine for a prototype, NOT a
   substitute for the official paid Google Cloud Translation API in production). */

const cache = new Map(); // key: `${target}::${text}` -> translated string

async function translateOne(text, target, source = 'fa') {
  const key = `${target}::${text}`;
  if (cache.has(key)) return cache.get(key);
  if (!text || !text.trim()) return text;

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${source}&tl=${target}&dt=t&q=${encodeURIComponent(text)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Translate HTTP ${r.status}`);
  const data = await r.json();
  // Response shape: [[["translated","original",null,null,...], ...], ...]
  const translated = (data?.[0] || []).map(chunk => chunk?.[0] || '').join('');
  if (!translated) throw new Error('Empty translation');
  cache.set(key, translated);
  return translated;
}

async function translateBatch(texts, target, source = 'fa') {
  const unique = [...new Set((texts || []).filter(t => typeof t === 'string' && t.trim()))];
  const results = {};
  // Small concurrency to stay polite to the unofficial endpoint.
  const BATCH = 5;
  for (let i = 0; i < unique.length; i += BATCH) {
    const slice = unique.slice(i, i + BATCH);
    const settled = await Promise.allSettled(slice.map(t => translateOne(t, target, source)));
    slice.forEach((t, idx) => {
      results[t] = settled[idx].status === 'fulfilled' ? settled[idx].value : t; // fall back to original text
    });
  }
  return results;
}

module.exports = { translateBatch };
