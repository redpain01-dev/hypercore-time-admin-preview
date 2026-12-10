// A local display-only document, shared by the offline browser and the native kiosk.
(() => {
  'use strict';
  const format = 'app.hyperdoctor.time.branch-brand';
  const maxFileBytes = 180 * 1024;
  const maxLogoBytes = 128 * 1024;
  const prefix = 'data:image/png;base64,';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const fields = ['accent', 'format', 'logoPng', 'schemaVersion', 'scope'];
  const invalid = () => new Error('관리자 웹에서 내보낸 병원 표시 파일을 선택해 주세요.');

  // Decode identically on Hermes, Node and browsers without relying on a global atob.
  function imageBytes(url) {
    if (typeof url !== 'string' || !url.startsWith(prefix) ||
        url.length > prefix.length + 4 * Math.ceil(maxLogoBytes / 3)) throw invalid();
    const input = url.slice(prefix.length);
    if (!input.length || input.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(input)) throw invalid();
    const padding = input.endsWith('==') ? 2 : Number(input.endsWith('='));
    const bytes = new Uint8Array(input.length / 4 * 3 - padding);
    if (bytes.length > maxLogoBytes) throw invalid();
    for (let i = 0, pos = 0; i < input.length; i += 4) {
      const bits = (alphabet.indexOf(input[i]) << 18) | (alphabet.indexOf(input[i + 1]) << 12) |
        (Math.max(0, alphabet.indexOf(input[i + 2])) << 6) | Math.max(0, alphabet.indexOf(input[i + 3]));
      bytes[pos++] = bits >>> 16;
      if (pos < bytes.length) bytes[pos++] = bits >>> 8;
      if (pos < bytes.length) bytes[pos++] = bits;
    }
    return bytes;
  }

  function checksum(bytes, start, end) {
    let crc = 0xffffffff;
    for (let i = start; i < end; i++) {
      crc ^= bytes[i];
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function validateLogo(url) {
    const bytes = imageBytes(url);
    const signature = [137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82];
    if (bytes.length < 57 || signature.some((v, i) => bytes[i] !== v)) throw invalid();
    const view = new DataView(bytes.buffer);
    const width = view.getUint32(16), height = view.getUint32(20);
    if (!width || width > 512 || !height || height > 512) throw invalid();
    // The browser exports a newly drawn still image. Exclude text/attachment and animation chunks.
    const allowed = ['IHDR','IDAT','IEND','PLTE','tRNS','sRGB','gAMA','cHRM','pHYs','sBIT','cICP'];
    let hasData = false;
    for (let pos = 8; pos + 12 <= bytes.length;) {
      const size = view.getUint32(pos);
      const tag = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
      if (!allowed.includes(tag) || (tag === 'IHDR' && pos !== 8)) throw invalid();
      const end = pos + 8 + size;
      if (end + 4 > bytes.length || view.getUint32(end) !== checksum(bytes, pos + 4, end)) throw invalid();
      pos = end + 4;
      if (tag === 'IDAT' && size > 0) hasData = true;
      if (tag === 'IEND') {
        if (size !== 0 || pos !== bytes.length || !hasData) throw invalid();
        return;
      }
    }
    throw invalid();
  }

  function readBrandFile(text, expectedScope) {
    if (typeof text !== 'string' || text.length > maxFileBytes) throw invalid();
    let file;
    try { file = JSON.parse(text); } catch { throw invalid(); }
    if (!file || Array.isArray(file) || typeof file !== 'object' ||
        Object.keys(file).sort().join('|') !== fields.join('|') ||
        file.format !== format || file.schemaVersion !== 1 ||
        typeof file.accent !== 'string' || !/^#[0-9a-f]{6}$/i.test(file.accent)) throw invalid();
    if (typeof expectedScope !== 'string' || !/^[\w-]+\/[\w-]+\/[\w-]+$/.test(expectedScope) ||
        file.scope !== expectedScope) throw new Error('이 태블릿에 연결된 지점과 파일의 지점이 다릅니다.');
    if (file.logoPng !== null) validateLogo(file.logoPng);
    return { accent: file.accent, logoPng: file.logoPng };
  }

  function writeBrandFile(scope, brand) {
    const file = JSON.stringify({format, schemaVersion:1, scope, accent:brand.accent, logoPng:brand.logoPng});
    readBrandFile(file, scope);
    return file;
  }

  const api = Object.freeze({maxFileBytes, readBrandFile, writeBrandFile});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.HypercoreBrandFile = api;
})();
