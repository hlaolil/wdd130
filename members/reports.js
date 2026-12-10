// Quarterly reports, shared by report.html (a church sends its report)
// and district-report.html (the district adds them all up into one report
// to the General Executive, laid out like the printed form, ready to sign,
// stamp and save as PDF).

const REPORT_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyVsEc6dDrrqkdCg95BF1iMBCstVi781gknr45Zfrp7hp7s0NVzp1kajd70qCr7er1d/exec';

const R = {};

R.ORGS = {
  aglbb: { short: 'AGL BB', name: 'Assemblies of God Lesotho', district: 'Butha-Buthe' },
};

// ---------- What the form asks ----------
R.EVANG_ROWS = [
  ['open', "Open Air (Ts'ebeletso ea Seterateng)"],
  ['tent', 'Tent Crusade (Tsoseletso ea tente)'],
  ['revival', 'Church Revival (Tsoseletso ka kerekeng)'],
  ['personal', 'Personal Evangelism (Polelo ea Evangeli motho ka mong)'],
  ['other', 'Other ways (Mekhoa e meng)'],
];
R.EVANG_COLS = [
  ['att', 'Kakaretso ea ba bileng teng', 'Total attended'],
  ['saved', 'Ba pholositsoeng', 'Saved'],
  ['healed', 'Ba folisitsoeng kapa ba lokolotsoeng', 'Healed / delivered'],
  ['spirit', 'Ba kolobelitsoeng ka Moea', 'Baptised in the Spirit'],
];
R.IN_ROWS = [
  ['in_new', 'Ba pholositsoeng bocha', 'Newly saved'],
  ['in_dist', 'Ba tsoang literekeng tse ling ka mabaka a mang', 'From other districts'],
  ['in_out', 'Ba tsoang kantle ho AGL ba seng ba pholositsoe', 'From outside AGL, already saved'],
];
R.OUT_ROWS = [
  ['out_fell', 'Ba oeleng mohaung', 'Backslidden'],
  ['out_church', 'Ba ileng likerekeng tse ling', 'Went to other churches'],
  ['out_other', 'Ba tsoileng ka mabaka a mang', 'Left for other reasons'],
];
R.GEN_ROWS = [
  // The fourth item marks figures only the district fills in.
  ['g_elders', 'Balisa: Baholo', 'Elders', true],
  ['g_ministers', 'Balisa: Baruti', 'Ministers', true],
  ['g_exhort', 'Balisa: Bakhothatsi', 'Exhorters', true],
  ['g_meet', 'Liphutheo', 'Assemblies', true],
  ['g_branch', 'Makala a likereke tsa mahae', 'Branch churches'],
  ['g_cells', 'Likereke tsa matlong', 'Home cells'],
];
// The pastor's credential: the district counts of elders, ministers and
// exhorters are worked out from these.
R.CREDENTIALS = [
  ['g_elders', 'Moholo', 'Elder'],
  ['g_ministers', 'Moruti', 'Minister'],
  ['g_exhort', 'Mokhothatsi', 'Exhorter'],
  ['none', 'Ha a na eona', 'No credential yet'],
];
R.credLabel = k => { const c = R.CREDENTIALS.find(x => x[0] === k); return c ? `${c[1]} · ${c[2]}` : ''; };
R.PLANT_COLS = [
  ['place', 'Sebaka', 'Place'], ['pastor', 'Molisa', 'Pastor'],
  ['men', 'Bo ntate', 'Men'], ['women', "Bo 'm'e", 'Women'],
  ['youth', 'Bacha', 'Youth'], ['children', 'Bana', 'Children'],
];
R.PLANTS = 5;
// Local churches send only these two to the district…
R.CHURCH_MONEY = [
  ['f_tot', 'Boshome ba boshome', 'Tithe of tithes'],
  ['f_pastor', 'Boshome ba molisa / kabelo ho setereke', "Pastor's tithe or contribution to the district"],
];
// …and the district fills in its own figures for the rest.
R.DIST_MONEY = [
  ['f_income', 'Chelete e keneng ho tsoa mehloling e meng', 'Income from other sources'],
  ['f_spent', 'Chelete e tsoileng', 'Expenditure'],
  ['f_bank', 'E bankeng', 'In the bank'],
  ['f_mpesa', 'M-Pesa', 'M-Pesa'],
  ['f_ecocash', 'EcoCash', 'EcoCash'],
  ['f_cash', 'Matsohong', 'Cash in hand'],
];
R.MONEY = [...R.CHURCH_MONEY, ...R.DIST_MONEY];
R.TEXTS = [
  ['t_past', "Meralo ea kotara e fetileng, le e atlehileng", 'Last quarter’s plans and which succeeded'],
  ['t_next', 'Meralo ea kotara e tlang', 'Plans for the coming quarter'],
  ['t_problems', 'Liqholotso le mathata a kotara e fetileng', 'Challenges and problems last quarter'],
  ['t_other', 'Litaba tse ling tseo lekhotla le lokelang ho li tseba', 'Anything else the executive should know'],
];

// Every field that is a number, so it can be added up across churches.
R.NUMBERS = [
  ...R.EVANG_ROWS.flatMap(([r]) => R.EVANG_COLS.map(([c]) => `ev_${r}_${c}`)),
  ...R.IN_ROWS.map(r => r[0]), ...R.OUT_ROWS.map(r => r[0]),
  ...R.GEN_ROWS.map(r => r[0]), ...R.MONEY.map(r => r[0]),
];

// ---------- Helpers ----------
R.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
R.num = v => { const n = Number(String(v ?? '').replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; };
R.money = v => 'M ' + R.num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
R.count = v => (v === '' || v == null ? '' : String(R.num(v)));
// Quarters: Q1 Feb–Apr, Q2 May–Jul, Q3 Aug–Oct, Q4 Nov–Jan.
// "year" is the year of Q1, so Q4 2026 runs Nov 2026 – Jan 2027.
R.QUARTERS = ['February – April', 'May – July', 'August – October', 'November – January'];
R.yearLabel = y => String(y);
R.quarterDates = (year, q) => {
  const start = new Date(Number(year), 1 + (Number(q) - 1) * 3, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 3, 0);
  const f = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  return [f(start), f(end)];
};
// Months since Q1 began: Feb = 0 … Jan = 11 (January belongs to last year's Q4).
R.quarterOf = date => {
  const m = (date.getMonth() - 1 + 12) % 12;
  return { year: date.getFullYear() - (date.getMonth() < 1 ? 1 : 0), quarter: Math.floor(m / 3) + 1 };
};
R.currentQuarter = () => {
  // A report is usually written just after the quarter ends: default to the last complete one.
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 3);
  return R.quarterOf(d);
};
// Fill a <select> with years: the last few and the next one.
R.fillYears = (select, chosen) => {
  const now = R.quarterOf(new Date()).year;
  const years = [];
  for (let y = now + 1; y >= Math.min(now - 3, Number(chosen) || now); y--) years.push(y);
  select.innerHTML = years.map(y => `<option value="${y}">${R.yearLabel(y)}</option>`).join('');
  if (chosen) select.value = chosen;
};
R.quarterOptions = () => R.QUARTERS.map((m, i) => `<option value="${i + 1}">${i + 1}: ${m}</option>`).join('');

// Add up the reports of many churches into one district report.
// The district's own activities are saved as one more report, under this name.
R.DISTRICT_OWN = 'Setereke';
// The district's edited copy of the whole district report is saved under this name.
R.DISTRICT_FINAL = 'Setereke: tlaleho e lokisitsoeng';
// The parts of the district report the district can correct by hand
// ("Edit the district report"). Only the boxes it actually changes are kept
// (as overrides), so later church reports still add up everywhere else.
R.FINAL_KEYS = [...R.EVANG_ROWS.flatMap(([r]) => R.EVANG_COLS.map(([c]) => `ev_${r}_${c}`)), ...R.IN_ROWS.map(r => r[0]),
  ...R.OUT_ROWS.map(r => r[0]), ...R.GEN_ROWS.filter(r => !r[3]).map(r => r[0]), 'ev_other_desc', 'plants', ...R.TEXTS.map(r => r[0])];
const plantsSig = ps => JSON.stringify((ps || []).filter(p => p.place).map(p => R.PLANT_COLS.map(([k]) => String(p[k] ?? '').trim())));
// The boxes in d (the edited report) that differ from base (the report as added up).
R.finalDiff = (d, base) => {
  const out = {};
  R.FINAL_KEYS.forEach(k => {
    if (k === 'plants') { if (plantsSig(d.plants) !== plantsSig(base.plants)) out.plants = d.plants; return; }
    const a = String(d[k] ?? '').trim(), b = String(base[k] ?? '').trim();
    if (R.NUMBERS.includes(k) ? (a === '' ? '' : R.num(a)) !== (b === '' ? '' : R.num(b)) : a !== b) out[k] = d[k] ?? '';
  });
  return out;
};

// A pastor without a congregation reports only a credential and a tithe.
// The name only tells the reports apart; it is saved under this key.
R.pastorKey = name => `Molisa: ${String(name || '').trim()}`;

R.consolidate = reports => {
  // The district's own activities first, so its plans read before the churches'.
  reports = [...reports.filter(r => r.districtOwn), ...reports.filter(r => !r.districtOwn)];
  const churches = reports.filter(r => !r.districtOwn && !r.pastorOnly && !r.districtFinal);
  const out = {};
  R.NUMBERS.forEach(k => {
    const any = reports.some(r => r[k] !== '' && r[k] != null);
    out[k] = any ? reports.reduce((s, r) => s + R.num(r[k]), 0) : '';
  });
  out.plants = reports.flatMap(r => (r.plants || []).filter(p => p.place).map(p => ({ ...p, church: r.church })));
  const join = k => reports.filter(r => String(r[k] || '').trim()).map(r => ({ church: r.church, text: r[k] }));
  out.ev_other_desc = join('ev_other_desc');
  R.TEXTS.forEach(([k]) => (out[k] = join(k)));
  out.churches = churches.map(r => r.church);
  // Count the pastors by credential (older reports without one are left out).
  if (reports.some(r => r.credential)) R.CREDENTIALS.filter(c => c[0] !== 'none').forEach(([k]) => (out[k] = reports.filter(r => r.credential === k).length));
  return out;
};

// ---------- The printable report ----------
// d: one church's report, or the result of consolidate().
// meta: { kind: 'church'|'district', place, leader, year, quarter, date }
R.render = (d, meta) => {
  const e = R.esc, district = meta.kind === 'district';
  const [from, to] = R.quarterDates(meta.year, meta.quarter);
  // Every number box shows a figure: an empty answer prints as 0.
  const cell = v => `<td class="n">${R.num(v)}</td>`;
  // Text from one church is a string; from the district it is a list of {church, text}.
  const text = v => {
    if (Array.isArray(v)) return v.length ? v.map(x => `<p><b>${e(x.church)}:</b> ${e(x.text)}</p>`).join('') : '<p class="blank"></p>';
    return String(v || '').trim() ? `<p>${e(v)}</p>` : '<p class="blank"></p>';
  };
  const plants = d.plants || [];
  const gen = district ? R.GEN_ROWS : R.GEN_ROWS.filter(r => !r[3]);
  const plantRows = (plants.length ? plants : [{}, {}, {}]).map((p, i) => {
    const total = ['men', 'women', 'youth', 'children'].reduce((s, k) => s + R.num(p[k]), 0);
    const place = p.place ? p.place + (district && p.church ? ` (${p.church})` : '') : '';
    // Blank lines (no church planted) stay blank, ready to write on.
    const pc = v => (p.place ? cell(v) : '<td class="n"></td>');
    return `<tr><td>${i + 1}. ${e(place)}</td><td>${e(p.pastor || '')}</td>${pc(p.men)}${pc(p.women)}${pc(p.youth)}${pc(p.children)}<td class="n">${p.place ? total : ''}</td></tr>`;
  }).join('');
  const pair = rows => rows.map(([k, s, en]) => `<td>${e(s)}<small>${e(en)}</small></td>${cell(d[k])}`);
  const inC = pair(R.IN_ROWS), outC = pair(R.OUT_ROWS);

  return `
  <img class="lh-img" src="agl-header.png" alt="Assemblies of God – Lesotho. P.O. Box 130, Maseru 100, Lesotho. (00266) 22320685">
  <h2 class="sh-title">${district ? 'TLALEO EA SETEREKE EA KOTARA' : 'TLALEO EA KEREKE EA KOTARA'}</h2>
  <p class="sh-sub">${district ? 'Report to the General Executive by the District' : 'Quarterly report by the local church to the District'}</p>
  <table class="meta">
    <tr><th>${district ? 'Setereke' : 'Kereke'}</th><td>${e(meta.place)}</td>${district ? `<th>Molula setulo</th><td>${e(meta.leader)}</td>` : `<th>Boemo ba molisa</th><td>${e(R.credLabel(d.credential))}</td>`}</tr>
    <tr><th>Letsatsi</th><td>${e(meta.date)}</td><th>Tlaleo ke ea</th><td>ho tloha ${from} ho isa ${to} (Kotara ${e(meta.quarter)}, ${R.yearLabel(meta.year)})</td></tr>
  </table>

  <h3>A. Mats'olo a khapo ea meea <small>Evangelism</small></h3>
  <table class="grid">
    <thead><tr><th>Sebaka / nako</th>${R.EVANG_COLS.map(([, s, en]) => `<th>${e(s)}<small>${e(en)}</small></th>`).join('')}</tr></thead>
    <tbody>${R.EVANG_ROWS.map(([r, label]) => `<tr><td>${e(label)}${r === 'other' ? text(d.ev_other_desc) : ''}</td>${R.EVANG_COLS.map(([c]) => cell(d[`ev_${r}_${c}`])).join('')}</tr>`).join('')}</tbody>
  </table>

  <h3>B. Manane a batho kahar'a nako ena <small>Membership movement</small></h3>
  <table class="grid">
    <thead><tr><th>Ba keneng <small>Came in</small></th><th>Lenane</th><th>Ba tsoileng <small>Went out</small></th><th>Lenane</th></tr></thead>
    <tbody>${inC.map((c, i) => `<tr>${c}${outC[i]}</tr>`).join('')}</tbody>
  </table>

  <h3>C. Manane a akaretsang <small>General figures</small></h3>
  <table class="grid">
    <thead><tr>${gen.map(([, s, en]) => `<th>${e(s)}<small>${e(en)}</small></th>`).join('')}</tr></thead>
    <tbody><tr>${gen.map(([k]) => cell(d[k])).join('')}</tr></tbody>
  </table>

  <h3>E. Ho hlongoa ha likereke <small>Churches planted this quarter</small></h3>
  <table class="grid">
    <thead><tr>${R.PLANT_COLS.map(([, s]) => `<th>${e(s)}</th>`).join('')}<th>Kakaretso</th></tr></thead>
    <tbody>${plantRows}</tbody>
  </table>

  <h3>F. Lichelete <small>Finances</small></h3>
  ${district ? `<table class="grid money">
    <tbody>
      <tr><td>1. Boshome <small>Tithes from the churches and pastors</small></td><td class="n">${R.money(R.num(d.f_tot) + R.num(d.f_pastor))}<small>Boshome ba boshome ${R.money(d.f_tot)}<br>Ba balisa ${R.money(d.f_pastor)}</small></td><td>Mehloli e meng <small>Other income</small></td><td class="n">${R.money(d.f_income)}</td><td>E tsoileng <small>Spent</small></td><td class="n">${R.money(d.f_spent)}</td></tr>
      <tr><td>2. E setseng <small>Balance</small></td><td class="n"><b>${R.money(R.num(d.f_bank) + R.num(d.f_mpesa) + R.num(d.f_ecocash) + R.num(d.f_cash))}</b></td><td>Bankeng <small>Bank</small></td><td class="n">${R.money(d.f_bank)}</td><td>M-Pesa / EcoCash / Matsohong</td><td class="n">${R.money(d.f_mpesa)}<br>${R.money(d.f_ecocash)}<br>${R.money(d.f_cash)}</td></tr>
    </tbody>
  </table>
` : `<table class="grid money">
    <tbody>
      ${R.CHURCH_MONEY.map(([k, s, en]) => `<tr><td>${e(s)}<small>${e(en)}</small></td><td class="n">${R.money(d[k])}</td></tr>`).join('')}
      <tr class="tot"><td>Kakaretso e romeloang setereke <small>Total sent to the district</small></td><td class="n">${R.money(R.num(d.f_tot) + R.num(d.f_pastor))}</td></tr>
    </tbody>
  </table>`}

  <h3>3. Meralo <small>Plans and other matters</small></h3>
  ${R.TEXTS.map(([k, s, en], i) => `<div class="tx"><h4>${i + 1}. ${e(s)} <small>${e(en)}</small></h4>${text(d[k])}</div>`).join('')}

  <div class="signs">
    <div class="sig-lines">
      <h3>Motekeno / Signatures</h3>
      <div class="sig"><span>${district ? 'Molula setulo oa setereke' : 'Molisa / Molula setulo oa kereke'}</span><div class="line"><img data-sig="chair" alt=""></div><em>${e(meta.leader || '')}</em></div>
      <div class="sig"><span>Mongoli <small>Secretary</small></span><div class="line"><img data-sig="secretary" alt=""></div><em data-name="secretary">${e(meta.secretary || '')}</em></div>
    </div>
    <div class="stamp"><span>DATE STAMP</span><img data-sig="stamp" alt=""></div>
  </div>`;
};

// The short report of a pastor without a congregation.
R.renderPastor = (d, meta) => {
  const e = R.esc;
  const [from, to] = R.quarterDates(meta.year, meta.quarter);
  return `
  <img class="lh-img" src="agl-header.png" alt="Assemblies of God – Lesotho. P.O. Box 130, Maseru 100, Lesotho. (00266) 22320685">
  <h2 class="sh-title">TLALEO EA MOLISA EA KOTARA</h2>
  <p class="sh-sub">Quarterly report by a pastor without a congregation to the District</p>
  <table class="meta">
    <tr><th>Molisa</th><td>${e(d.pastorName)}</td><th>Boemo ba molisa</th><td>${e(R.credLabel(d.credential))}</td></tr>
    <tr><th>Letsatsi</th><td>${e(meta.date)}</td><th>Tlaleo ke ea</th><td>ho tloha ${from} ho isa ${to} (Kotara ${e(meta.quarter)}, ${R.yearLabel(meta.year)})</td></tr>
  </table>
  <h3>Lichelete <small>Finances</small></h3>
  <table class="grid money"><tbody>
    <tr><td>Boshome ba molisa / kabelo ho setereke <small>Pastor's tithe or contribution to the district</small></td><td class="n">${R.money(d.f_pastor)}</td></tr>
  </tbody></table>
  <div class="signs">
    <div class="sig-lines">
      <h3>Motekeno / Signature</h3>
      <div class="sig"><span>Molisa</span><div class="line"><img data-sig="chair" alt=""></div><em>${e(d.pastorName)}</em></div>
    </div>
    <div class="stamp"><span>DATE STAMP</span><img data-sig="stamp" alt=""></div>
  </div>`;
};

// ---------- Signing and stamping ----------
// Builds two signature pads and a stamp upload in `panel`, and copies
// them into the report in `sheet` as they change. Nothing is saved:
// the signed copy is the PDF the person downloads.
R.signPanel = (panel, sheet, labels) => {
  panel.innerHTML = `
    <p class="hint">Sign with a finger, mouse or stylus. Leave a box empty to sign or stamp by hand after printing. “Download signed PDF” opens the print window: choose <b>Save as PDF</b> as the printer.</p>
    <div class="pads">
      ${['chair', 'secretary'].filter(k => labels[k]).map(k => `
      <div class="pad">
        <span class="label">${R.esc(labels[k])}</span>
        <canvas data-pad="${k}" width="600" height="200"></canvas>
        <button type="button" class="link" data-clear="${k}">Clear</button>
      </div>`).join('')}
    </div>
    <label>Stamp image <span class="hint">A photo or scan of the stamp (PNG with a clear background looks best)</span>
      <input type="file" accept="image/*" data-stamp></label>
    <button type="button" class="link" data-clear="stamp">Remove stamp</button>`;

  const state = {};
  const apply = () => Object.keys(state).forEach(k => {
    const img = sheet.querySelector(`img[data-sig="${k}"]`);
    if (!img) return;
    if (state[k]) img.src = state[k]; else img.removeAttribute('src');
  });
  const set = (k, url) => { state[k] = url; apply(); };

  panel.querySelectorAll('canvas').forEach(cv => {
    const ctx = cv.getContext('2d');
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b2a6b';
    let drawing = false, used = false;
    const pos = ev => { const b = cv.getBoundingClientRect(); return [(ev.clientX - b.left) * cv.width / b.width, (ev.clientY - b.top) * cv.height / b.height]; };
    cv.addEventListener('pointerdown', ev => { drawing = true; used = true; cv.setPointerCapture(ev.pointerId); ctx.beginPath(); ctx.moveTo(...pos(ev)); ev.preventDefault(); });
    cv.addEventListener('pointermove', ev => { if (!drawing) return; ctx.lineTo(...pos(ev)); ctx.stroke(); });
    const end = () => { if (drawing && used) set(cv.dataset.pad, cv.toDataURL('image/png')); drawing = false; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.clear = () => { ctx.clearRect(0, 0, cv.width, cv.height); used = false; set(cv.dataset.pad, ''); };
  });
  panel.querySelector('[data-stamp]').addEventListener('change', ev => {
    const f = ev.target.files[0]; if (!f) return;
    const rd = new FileReader(); rd.onload = () => set('stamp', rd.result); rd.readAsDataURL(f);
  });
  panel.querySelectorAll('[data-clear]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.clear;
    if (k === 'stamp') { panel.querySelector('[data-stamp]').value = ''; set('stamp', ''); }
    else panel.querySelector(`canvas[data-pad="${k}"]`).clear();
  }));
  // Call this after the report is redrawn to put the signatures back.
  return apply;
};
