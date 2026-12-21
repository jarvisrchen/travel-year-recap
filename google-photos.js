// Read-only helpers for photos.google.com. Paste the whole file into the page, then call one of them.
// Every page load clears them, so paste again after each navigation.
window.tr = (() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const boxes = () => [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 300 && getComputedStyle(e).overflowY !== 'visible');
  const label = (a) => a.getAttribute('aria-label') || '';
  const thumb = (a) => [...a.querySelectorAll('*')].map((e) => getComputedStyle(e).backgroundImage).find((b) => b.includes('url'));
  // Google Photos only keeps the rows on screen, so collect while scrolling. Stops at the end of the list.
  async function scroll(step, seen, max) {
    const sc = boxes(); sc.forEach((e) => (e.scrollTop = 0)); await wait(400);
    for (let i = 0, still = 0; i < max && still < 4; i++) {
      if (seen()) return;
      const before = sc.map((e) => e.scrollTop).join();
      sc.forEach((e) => (e.scrollTop += step)); await wait(300);
      still = sc.map((e) => e.scrollTop).join() === before ? still + 1 : 0;
    }
  }
  return {
    // On /albums. Prints names only and keeps the links in this tab, because shared albums carry a share key.
    async albums(re) {
      const H = JSON.parse(sessionStorage.albs || '{}');
      await scroll(700, () => { document.querySelectorAll('a[href*="/album/"],a[href*="/share/"]').forEach((a) => { const n = a.innerText.split('\n').filter(Boolean)[0]; if (n) H[n] = a.href; }); }, 80);
      sessionStorage.albs = JSON.stringify(H);
      return Object.keys(H).filter((n) => re.test(n)).join('\n');
    },
    // From any Google Photos page. Name must match exactly one saved album.
    go(name) {
      const H = JSON.parse(sessionStorage.albs), k = Object.keys(H).filter((n) => n === name);
      if (k.length !== 1) return `no album called ${name}`;
      location.href = H[k[0]]; return 'opening';
    },
    // Numbered grid of the photos whose label matches, drawn over the page. Take a screenshot of it.
    async sheet(re, cols = 10, h = 200) {
      const M = new Map();
      await scroll(600, () => { document.querySelectorAll('a[href*="/photo/"]').forEach((a) => { const l = label(a), b = thumb(a); if (l.startsWith('Photo') && re.test(l) && b) M.set(a.pathname, { l, b }); }); }, 60);
      document.getElementById('ov')?.remove();
      const o = document.createElement('div'); o.id = 'ov';
      o.style.cssText = `position:fixed;inset:0;z-index:99999;background:#111;display:grid;grid-template-columns:repeat(${cols},1fr);gap:3px;padding:3px;overflow:auto;align-content:start`;
      [...M.values()].forEach(({ l, b }, i) => { const d = document.createElement('div'); d.style.cssText = `height:${h}px;background:${b} center/contain no-repeat #000;color:#fff;font:bold 11px sans-serif;text-shadow:0 0 4px #000,0 0 4px #000`; d.textContent = `${i} ${l.replace(/.* - /, '')}`; o.append(d); });
      document.body.append(o);
      return `${M.size} photos`;
    },
    // Opens the one photo whose label matches, for a full-size look or for Shift+D.
    async open(re) {
      document.getElementById('ov')?.remove();
      let a; await scroll(500, () => (a = [...document.querySelectorAll('a[href*="/photo/"]')].find((x) => re.test(label(x)))), 80);
      if (!a) return 'not found';
      a.click(); return label(a);
    },
  };
})();
