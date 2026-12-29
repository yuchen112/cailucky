'use strict';

(() => {
  const feed = 'https://raw.githubusercontent.com/yuchen112/cailucky/rift-summon-updates/manifest.json';
  const root = 'https://github.com/yuchen112/cailucky/releases/download/v';
  const ids = [['windows','Windows','exe'], ['android','Android','apk']];
  const status = document.getElementById('status');
  const refresh = document.getElementById('refresh');
  const files = document.getElementById('files');
  const checksums = document.getElementById('checksums');
  const cap = 65536;

  // Mirror Channel.cs. Never use a URL supplied by the manifest as a link.
  function release(row, platform, extension) {
    if (!row || typeof row.version !== 'string' ||
        !/^(0|[1-9]\d{0,9})\.(0|[1-9]\d{0,9})\.(0|[1-9]\d{0,9})$/.test(row.version)) return null;
    const parts = row.version.split('.').map(Number);
    if (parts.some(n => n > 2147483647)) return null;
    if (parts[0] === 0 && parts[1] < 40) return 'pending';
    const name = 'CxQ-RiftSummon-' + platform + '-' + row.version + '.' + extension;
    const url = root + row.version + '/' + name;
    if (row.url !== url || !Number.isInteger(row.bytes) || row.bytes < 1 || row.bytes > 2147483647 ||
        typeof row.sha256 !== 'string' || !/^[0-9a-fA-F]{64}$/.test(row.sha256)) return null;
    return {version:row.version, name, url, bytes:row.bytes, sha256:row.sha256.toLowerCase()};
  }

  async function load(signal) {
    const res = await fetch(feed + '?t=' + Math.floor(Date.now() / 120000),
      {cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer', signal});
    if (res.status !== 200 || !res.body || Number(res.headers.get('Content-Length')) > cap) throw new Error('manifest');
    const reader = res.body.getReader();
    const bytes = new Uint8Array(cap);
    let offset = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (offset + value.byteLength > cap) throw new Error('size');
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0, offset)));
  }

  function render(data) {
    let ready = 0;
    let pending = 0;
    for (const [id, platform, extension] of ids) {
      const link = document.getElementById(id);
      const label = link.querySelector('.version');
      const result = release(data && data[id], platform, extension);
      if (!result) {
        label.textContent = '無法確認';
      } else if (result === 'pending') {
        label.textContent = '即將開放';
        pending++;
      } else {
        ready++;
        label.textContent = '下載 v' + result.version + ' ↓';
        link.href = result.url;
        link.removeAttribute('aria-disabled');
        const name = document.createElement('dt');
        const digest = document.createElement('dd');
        name.textContent = result.name + ' · ' + result.bytes.toLocaleString('zh-TW') + ' 位元組';
        digest.textContent = result.sha256;
        checksums.append(name, digest);
      }
    }
    files.hidden = ready === 0;
    if (ready === 2) status.textContent = '請選擇裝置，下載對應的最新版本。';
    else if (pending === 2) status.textContent = '新版即將開放，舊版玩家請先保留遊戲與資料。';
    else if (ready && pending) status.textContent = '另一個平台即將開放，請稍後重新檢查。';
    else if (ready) status.textContent = '僅顯示已確認的下載連結。另一個平台請稍後重試。';
    else status.textContent = '暫時無法確認最新版本，請檢查網路後再試。';
  }

  let checking = false;
  async function check() {
    if (checking) return;
    checking = true;
    refresh.disabled = true;
    files.hidden = true;
    files.open = false;
    checksums.replaceChildren();
    status.textContent = '正在確認最新版本…';
    for (const [id] of ids) {
      const link = document.getElementById(id);
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.querySelector('.version').textContent = '檢查中';
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      render(await load(controller.signal));
    } catch {
      render(null);
    } finally {
      clearTimeout(timer);
      controller.abort();
      checking = false;
      refresh.disabled = false;
    }
  }
  refresh.addEventListener('click', check);
  window.addEventListener('pageshow', event => { if (event.persisted) check(); });
  check();
})();
