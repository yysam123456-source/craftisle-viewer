// monetag.js — 广告加载器：开关一律读「广告开关中心」(craftisle-configs/configs/ads-config.json)
// 与主站 lib/config/ads.ts 同一套口径：raw → jsDelivr → 全关（fail-closed）
// v2：killSwitch / sites 精确·去www·通配（*.craftisle.com） / defaults；未命中走 defaults
// 本地调试：localStorage['ads_override'] = 'true' | 'false'，或 window.__toggleAds()
(function () {
  const OK_KEY = 'ads_override';
  const CACHE_KEY = 'ads_config_cache_v2';
  const CACHE_TTL = 2 * 60 * 1000;
  const REPO = 'yysam123456-source/craftisle-configs';
  const ENDPOINTS = [
    `https://raw.githubusercontent.com/${REPO}/main/configs/ads-config.json`,
    `https://cdn.jsdelivr.net/gh/${REPO}@main/configs/ads-config.json`,
  ];

  function matchSite(sites, host) {
    if (!sites) return null;
    const lower = host.toLowerCase();
    const bare = lower.replace(/^www\./, '');
    if (sites[lower]) return sites[lower];
    if (sites[bare]) return sites[bare];
    const parts = bare.split('.');
    for (let i = 1; i < parts.length; i++) {
      const w = '*.' + parts.slice(i).join('.');
      if (sites[w]) return sites[w];
    }
    return null;
  }

  function resolve(cfg, host) {
    const isV2 = typeof cfg.version === 'number' && cfg.version >= 2;
    const killed = cfg.killSwitch === true || (!isV2 && cfg.enabled === false);
    const defaults = isV2 ? (cfg.defaults || {}) : { monetag: cfg.monetag, adsense: cfg.adsense };
    const site = matchSite(cfg.sites, host) || {};
    const pick = (k) => (site[k] !== undefined ? site[k] : defaults[k]);
    return { monetag: killed ? false : Boolean(pick('monetag')), adsense: killed ? false : Boolean(pick('adsense')) };
  }

  async function fetchState() {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        const { value, at } = JSON.parse(cached);
        if (Date.now() - at < CACHE_TTL) return value;
      } catch {}
    }
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(`${url}?_t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(1800) });
        if (!res.ok) continue;
        const cfg = await res.json();
        if (!cfg || typeof cfg !== 'object') continue;
        const value = resolve(cfg, window.location.hostname);
        localStorage.setItem(CACHE_KEY, JSON.stringify({ value, at: Date.now() }));
        return value;
      } catch {}
    }
    // 全链路取不到 → 全关（fail-closed），不再回退到任何硬编码“开”
    return { monetag: false, adsense: false };
  }

  function loadAd() {
    const s = document.createElement('script');
    s.dataset.zone = '11117037';
    s.src = 'https://n6wxm.com/vignette.min.js';
    document.body.appendChild(s);
  }

  (async function () {
    let enabled;
    const ov = localStorage.getItem(OK_KEY);
    if (ov === 'true' || ov === 'false') {
      enabled = ov === 'true';
    } else {
      enabled = (await fetchState()).monetag;
    }
    if (!enabled) return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAd);
    else loadAd();
  })();

  window.__toggleAds = function () {
    const cur = localStorage.getItem(OK_KEY) === 'true';
    localStorage.setItem(OK_KEY, String(!cur));
    location.reload();
  };
})();
