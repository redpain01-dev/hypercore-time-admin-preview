(() => {
  'use strict';
  const model = globalThis.HypercoreAdminModel;
  const $ = id => document.getElementById(id);
  const make = (tag, text, cssClass) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cssClass) el.className = cssClass;
    return el;
  };

  let data;
  try {
    data = model.validateSnapshot(globalThis.HYPERCORE_DEMO);
  } catch (error) {
    $('error').textContent = '가상 병원 자료를 열 수 없습니다. 프로젝트의 데모 스냅샷을 다시 생성해 주세요.';
    $('error').hidden = false;
    return;
  }

  const timeFormat = new Intl.DateTimeFormat('ko-KR', {
    timeZone: data.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const dateText = new Intl.DateTimeFormat('ko-KR', {
    timeZone: data.timezone, year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
  }).format(new Date(data.day + 'T12:00:00+09:00')) + ' · 한국 시간';
  const allEvents = model.sortedEvents(data.employees.flatMap(employee =>
    employee.events.map(event => ({...event, employee}))));
  const pages = {overview:'근태 현황',ledger:'기록 이력',branding:'병원 브랜딩'};
  const summary = {ALL:'재직 직원',WORKING:'근무 중',ON_BREAK:'휴게 중',REVIEW:'검토 필요'};
  const metricButtons = new Map();
  const tableRow = (body, cells) => {
    const row = body.insertRow();
    for (const content of cells) {
      const cell = row.insertCell();
      cell.append(content);
    }
    return row;
  };
  const clock = event => {
    const time = make('time', timeFormat.format(new Date(event.at)));
    time.dateTime = event.at;
    return time;
  };
  const statusTag = status => make('span', model.statuses[status], 'status ' + status.toLowerCase());
  $('clinic-name').textContent = data.organizationName;
  $('branch-name').textContent = data.branchName;
  $('preview-name').textContent = data.organizationName;
  $('preview-branch').textContent = data.branchName;
  for (const [status,label] of Object.entries({ALL:'전체',...model.statuses})) {
    $('status').add(new Option(label,status));
  }
  for (const [status,label] of Object.entries(summary)) {
    const total = status === 'ALL' ? data.employees.length :
      data.employees.filter(employee => employee.status === status).length;
    const button = make('button',undefined,'metric');
    button.type = 'button';
    button.dataset.state = status;
    const number = make('span', String(total),'number');
    number.append(make('span','명','unit'));
    button.append(make('span',label,'label'),number);
    button.addEventListener('click', () => {
      $('status').value = status;
      renderEmployees();
    });
    metricButtons.set(status,button);
    $('metrics').append(button);
  }

  function showDetails(employee) {
    $('detail-title').textContent = employee.name;
    $('detail-meta').textContent = [employee.department,employee.id,model.statuses[employee.status]].filter(Boolean).join(' · ');
    $('detail-date').textContent = dateText;
    const list = $('detail-events');
    list.replaceChildren();
    const events = model.sortedEvents(employee.events);
    if (events.length === 0) list.append(make('li','이 날의 기록이 없습니다.'));
    for (const event of events) {
      const item = make('li');
      item.append(clock(event),make('span',model.kinds[event.kind]));
      if (event.review) item.append(statusTag('REVIEW'));
      list.append(item);
    }
    $('employee-detail').showModal();
  }

  function nameButton(employee) {
    const button = make('button', employee.name, 'name-link');
    button.type = 'button';
    button.setAttribute('aria-label',employee.name + '의 기록 보기');
    button.addEventListener('click',()=>showDetails(employee));
    return button;
  }

  function staffButton(employee) {
    const button = nameButton(employee);
    const tone = employee.id.codePointAt(employee.id.length - 1) % 4;
    const avatar = make('span', [...employee.name][0], 'avatar tone-' + tone);
    avatar.setAttribute('aria-hidden','true');
    const name = make('span',employee.name,'staff-name');
    name.append(make('small',employee.id));
    button.replaceChildren(avatar,name);
    return button;
  }

  function renderActivity() {
    const latest = allEvents[0];
    if (latest) {
      $('hero-time').replaceChildren(clock(latest));
      $('hero-event').textContent = latest.employee.name + ' · ' + model.kinds[latest.kind];
      if (latest.employee.department) $('hero-event').append(make('small','  /  ' + latest.employee.department));
    } else {
      $('hero-time').textContent = '—';
      $('hero-event').textContent = '기준일에 기록된 근태가 없습니다.';
    }
    $('activity-total').textContent = allEvents.length;
    const counts = model.activityCounts(allEvents,data.timezone);
    const peak = Math.max(1,...counts.bins);
    counts.bins.forEach((count,index) => {
      const label = (index * 2) + '시 이상 ' + (index * 2 + 2) + '시 미만 ' + count + '건';
      const bar = make('li');
      bar.append(make('span',label,'visually-hidden'));
      bar.title = label;
      bar.style.setProperty('--level',(100 * count / peak) + '%');
      $('activity-bars').append(bar);
    });
    for (const [kind,label] of Object.entries(model.kinds)) {
      const item = make('div');
      item.append(make('dt',label),make('dd',counts.byKind[kind]));
      $('activity-legend').append(item);
    }
  }

  function renderEmployees() {
    const status = $('status').value;
    const employees = model.filterEmployees(data.employees,$('search').value,status);
    for (const [key,button] of metricButtons) button.setAttribute('aria-pressed',String(key === status));
    const body = $('employee-rows');
    body.replaceChildren();
    for (const employee of employees) {
      const latest = model.sortedEvents(employee.events)[0];
      const stamp = make('span');
      if (latest) stamp.append(clock(latest), make('small',model.kinds[latest.kind]));
      else stamp.textContent = '—';
      const row = tableRow(body,[staffButton(employee),employee.department ?? '—', statusTag(employee.status), stamp]);
      row.cells[1].className = 'department';
    }
    $('result-count').textContent = employees.length + '명 / 전체 ' + data.employees.length + '명';
    $('empty').hidden = employees.length > 0;
  }

  function renderLedger() {
    for (const event of allEvents) tableRow($('event-rows'),[
      clock(event),nameButton(event.employee),model.kinds[event.kind],
      event.review ? statusTag('REVIEW') : '—'
    ]);
    $('event-count').textContent = '총 ' + allEvents.length + '건';
    $('empty-ledger').hidden = allEvents.length !== 0;
  }

  function route() {
    const target = location.hash.slice(1);
    const page = Object.hasOwn(pages,target) ? target : 'overview';
    for (const key of Object.keys(pages)) $(key).hidden = key !== page;
    for (const a of document.querySelectorAll('nav a')) {
      if (a.hash === '#' + page) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    $('title').textContent = pages[page];
    $('context-mode').textContent = page === 'branding' ? '지점 설정' : '읽기 전용';
    $('date-line').textContent = page === 'branding' ? data.organizationName + ' · ' + data.branchName : dateText;
    document.title = pages[page] + ' · Hypercore Time';
  }

  function applyColor(color) {
    const onAccent = model.onAccent(color);
    document.documentElement.style.setProperty('--accent',color);
    document.documentElement.style.setProperty('--on-accent',onAccent);
    $('accent').value = color;
    $('color-value').textContent = color.toUpperCase();
  }

  const brandKey = 'hypercore-time:demo-brand:v1:' + data.brandScope;
  const feedback = message => { $('brand-feedback').textContent = message; };
  let logoVersion = 0;

  function defaultMark() {
    const mark = $('clinic-mark');
    mark.textContent = [...data.organizationName.replace(/^가상\s*/, '')][0] || 'H';
    $('preview-mark').textContent = mark.textContent;
  }

  async function applyLogo(url, version) {
    if (url === null) {
      defaultMark();
      return;
    }
    const img = new Image();
    img.alt = '';
    img.src = model.parseLogo(url);
    await img.decode();
    if (img.naturalWidth > 512 || img.naturalHeight > 512) throw new Error();

    if (version === logoVersion) {
      $('clinic-mark').replaceChildren(img);
      $('preview-mark').replaceChildren(img.cloneNode());
    }
  }

  async function displayBrand(brand, message) {
    const version = ++logoVersion;
    setBrandBusy(true);
    $('logo').value = '';
    applyColor(brand.accent);
    defaultMark();
    try {
      await applyLogo(brand.logoPng,version);
      if (version === logoVersion) feedback(message);
    } catch {
      if (version === logoVersion) feedback('로고를 열 수 없어 병원 이름의 첫 글자를 표시합니다.');
    } finally {
      if (version === logoVersion) setBrandBusy(false);
    }
  }

  function loadBrand() {
    let saved;
    try {
      saved = localStorage.getItem(brandKey);
    } catch {
      return displayBrand(data.brand,'브라우저 저장소를 열 수 없습니다. 이 창에서 미리볼 수 있습니다.');
    }
    if (saved === null) return displayBrand(data.brand,'');
    try {
      const brand = model.validateBrand(JSON.parse(saved));
      return displayBrand(brand,'이 브라우저에 저장한 지점 설정을 적용했습니다.');
    } catch {
      return displayBrand(data.brand,'저장된 설정을 읽을 수 없어 병원 기본 설정을 적용했습니다.');
    }
  }

  function setBrandBusy(value) {
    $('save-brand').disabled = value;
    $('export-brand').disabled = value;
  }

  async function readUpload(file) {
    if (!file || file.size > 4 * 1024 * 1024) throw new Error();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = model.inspectUpload(bytes);
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(new Blob([bytes], {type:mime}));
    });
    const img = new Image();
    img.src = url;
    await img.decode();
    // Normalize the actual decoded pixels to a bounded still PNG and drop source metadata.
    let scale = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    while (true) {
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      if (png.length <= 22 + 4 * Math.ceil(model.maxLogoBytes / 3)) return model.parseLogo(png);
      scale *= 0.75;
    }
  }

  async function previewUpload(file) {
    if (!file) return;
    const version = ++logoVersion;
    setBrandBusy(true);
    try {
      await applyLogo(await readUpload(file), version);
      if (version === logoVersion) feedback('로고를 미리보기에 적용했습니다. 유지하려면 설정을 저장하세요.');
    } catch {
      if (version === logoVersion) feedback('로고를 열 수 없습니다. 4 MB 이하, 가로·세로 각 4096 px 이하인 PNG 또는 JPG를 선택하세요.');
    } finally {
      if (version === logoVersion) { $('logo').value = ''; setBrandBusy(false); }
    }
  }
  $('choose-logo').addEventListener('click', () => $('logo').click());
  $('logo').addEventListener('change', () => previewUpload($('logo').files[0]));
  const drop = $('logo-drop');
  drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('drag-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
  drop.addEventListener('drop', event => {
    event.preventDefault();
    drop.classList.remove('drag-over');
    previewUpload(event.dataTransfer.files[0]);
  });

  function selectedBrand() {
    return model.validateBrand({accent:$('accent').value, logoPng:$('clinic-mark').querySelector('img')?.src ?? null});
  }
  $('export-brand').addEventListener('click', () => {
    try {
      const text = globalThis.HypercoreBrandFile.writeBrandFile(data.brandScope, selectedBrand());
      const url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'hypercore-time-' + data.brandScope.split('/').pop() + '-brand.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      feedback('표시 파일을 내보냈습니다. 해당 지점의 공용 태블릿에서 가져오세요.');
    } catch {
      feedback('표시 파일을 만들 수 없습니다. 지점과 선택한 로고를 확인하세요.');
    }
  });
  $('accent').addEventListener('input',() => {
    applyColor($('accent').value);
    feedback('강조색을 미리보기에 적용했습니다. 유지하려면 설정을 저장하세요.');
  });
  $('save-brand').addEventListener('click',() => {
    try {
      const brand = selectedBrand();
      localStorage.setItem(brandKey,JSON.stringify(brand));
      feedback('이 브라우저에 지점 설정을 저장했습니다.');
    } catch {
      feedback('저장할 수 없습니다. 브라우저의 저장 권한과 남은 공간을 확인하세요. 미리보기는 유지됩니다.');
    }
  });
  $('reset-brand').addEventListener('click',() => {
    let message = '저장된 지점 설정을 지우고 병원 기본 설정을 복원했습니다.';
    try {
      localStorage.removeItem(brandKey);
    } catch {
      message = '이 창에 기본 설정을 적용했습니다. 브라우저의 저장 설정은 지울 수 없습니다.';
    }
    displayBrand(data.brand,message);
  });
  $('search').addEventListener('input',renderEmployees);
  $('status').addEventListener('change',renderEmployees);
  $('reset-filter').addEventListener('click',()=>{
    $('search').value = ''; $('status').value = 'ALL'; renderEmployees(); $('search').focus();
  });
  $('close-detail').addEventListener('click',()=>$('employee-detail').close());
  window.addEventListener('hashchange',route);
  // Keep skip navigation within the active page, including on a direct file open.
  document.querySelector('.skip-link').addEventListener('click',event=>{
    event.preventDefault(); $('main').focus();
  });

  loadBrand();
  renderEmployees();
  renderActivity();
  renderLedger();
  route();
})();
