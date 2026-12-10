(() => {
  'use strict';

  const statuses = Object.freeze({
    WORKING: '근무 중', ON_BREAK: '휴게 중', CLOCKED_OUT: '퇴근',
    NO_RECORD: '기록 없음', REVIEW: '검토 필요'
  });
  const kinds = Object.freeze({
    CLOCK_IN: '출근', CLOCK_OUT: '퇴근', BREAK_START: '휴게 시작', BREAK_END: '휴게 종료'
  });
  const sortedEvents = events => [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const isHex = color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
  const maxLogoBytes = 128 * 1024;
  const isText = value => typeof value === 'string' && value.trim().length > 0;

  function validateSnapshot(data) {
    const date = data?.day;
    if (data?.synthetic !== true || data?.schemaVersion !== 1 ||
        !isText(data.organizationName) || !isText(data.branchName) ||
        data.timezone !== 'Asia/Seoul' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date ||
        !isText(data.brandScope) || data.brandScope.length > 200 || !Array.isArray(data.employees)) {
      throw new Error('가상 근태 자료 형식을 확인해 주세요.');
    }
    validateBrand(data.brand);
    const ids = new Set();
    const localDate = new Intl.DateTimeFormat('sv-SE', {
      timeZone: data.timezone, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    for (const employee of data.employees) {
      if (!isText(employee.id) || ids.has(employee.id) || !isText(employee.name) ||
          (employee.department !== null && !isText(employee.department)) ||
          !Object.hasOwn(statuses, employee.status) || !Array.isArray(employee.events)) {
        throw new Error('직원 자료의 필드 또는 중복 식별자를 확인해 주세요.');
      }
      ids.add(employee.id);
      for (const event of employee.events) {
        if (!Object.hasOwn(kinds, event.kind) || typeof event.review !== 'boolean' ||
            typeof event.at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(event.at) ||
            !Number.isFinite(Date.parse(event.at)) || localDate.format(new Date(event.at)) !== date) {
          throw new Error('근태 기록의 유형, 시각 또는 조회 기준일을 확인해 주세요.');
        }
      }
    }
    return data;
  }

  function validateBrand(brand) {
    if (!isHex(brand?.accent)) throw new Error('강조색 형식을 확인해 주세요.');
    if (brand.logoPng !== null) parseLogo(brand.logoPng);
    return { accent: brand.accent, logoPng: brand.logoPng };
  }

  function parseLogo(url) {
    const prefix = 'data:image/png;base64,';
    if (typeof url !== 'string' || !url.startsWith(prefix) ||
        url.length > prefix.length + 4 * Math.ceil(maxLogoBytes / 3)) {
      throw new Error('128 KB 이하의 PNG 파일을 선택해 주세요.');
    }
    const bytes = Uint8Array.from(atob(url.slice(prefix.length)), ch => ch.charCodeAt(0));
    const signature = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];
    if (bytes.length < 33 || bytes.length > maxLogoBytes || signature.some((b, i) => bytes[i] !== b)) {
      throw new Error('PNG 형식을 확인해 주세요.');
    }
    const header = new DataView(bytes.buffer);
    const width = header.getUint32(16), height = header.getUint32(20);
    if (width < 1 || height < 1 || width > 512 || height > 512) {
      throw new Error('가로와 세로가 각각 512 px 이하인 로고를 선택해 주세요.');
    }
    return url;
  }

  function inspectUpload(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    function dimensions(width, height, mime) {
      if (!width || width > 4096 || !height || height > 4096) throw new Error('로고 크기를 확인해 주세요.');
      return mime;
    }
    if (bytes.length >= 33 && [137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((v,i) => bytes[i]===v)) {
      return dimensions(view.getUint32(16), view.getUint32(20), 'image/png');
    }
    if (bytes[0] === 255 && bytes[1] === 216) {
      for (let pos = 2; pos + 3 < bytes.length;) {
        if (bytes[pos++] !== 255) break;
        while (bytes[pos] === 255) pos++;
        const marker = bytes[pos++];
        if (marker === 0xda || marker === 0xd9 || pos + 2 > bytes.length) break;
        const size = view.getUint16(pos);
        if (size < 2 || pos + size > bytes.length) break;
        if ([0xc0,0xc1,0xc2].includes(marker) && size >= 8) {
          return dimensions(view.getUint16(pos + 5), view.getUint16(pos + 3), 'image/jpeg');
        }
        pos += size;
      }
    }
    throw new Error('PNG 또는 JPG 형식을 확인해 주세요.');
  }

  function onAccent(hex) {
    if (!isHex(hex)) throw new Error('6자리 색상값이 필요합니다.');
    const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
      const c = parseInt(pair, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000000' : '#ffffff';
  }

  function activityCounts(events,timezone) {
    const byKind = Object.fromEntries(Object.keys(kinds).map(kind => [kind,0]));
    const bins = Array(12).fill(0);
    const hours = new Intl.DateTimeFormat('en-GB',{
      timeZone:timezone,hour:'2-digit',hourCycle:'h23'
    });
    for (const event of events) {
      const hour = Number(hours.format(new Date(event.at)));
      bins[Math.floor(hour / 2)] += 1;
      byKind[event.kind] += 1;
    }
    return {bins,byKind};
  }

  function filterEmployees(employees, query, status) {
    const needle = query.normalize('NFC').trim().toLocaleLowerCase('ko');
    return employees.filter(employee =>
      (status === 'ALL' || employee.status === status) &&
      [employee.name, employee.department ?? '', employee.id].some(value =>
        value.normalize('NFC').toLocaleLowerCase('ko').includes(needle)));
  }

  const model = Object.freeze({ statuses, kinds, sortedEvents, maxLogoBytes, validateSnapshot, validateBrand, parseLogo, inspectUpload, onAccent, filterEmployees, activityCounts });
  globalThis.HypercoreAdminModel = model;
  if (typeof module !== 'undefined') module.exports = model;
})();
