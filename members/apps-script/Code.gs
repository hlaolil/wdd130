// Receives the membership forms from Letlotlo's website
// and adds each one as a new row in the right tab.

const TABS = { aglbb: 'AGL BB', ldmcf: 'LDMCF' };

// Column headings, in the same order as the row written below.
const HEADERS = [
  'Submitted', 'Name', 'Surname', 'Gender', 'Date of birth', 'Marital status',
  'Contact number', 'Email', 'Village', 'City / Town', 'Country', 'Year saved',
  'Water baptism', 'Year baptised', 'Local church',
  'Emergency contact name', 'Emergency contact number', 'Consent',
];

function doPost(e) {
  const p = e.parameter;
  if (p.action === 'admin') return admin(p);    // admin page asking for the register
  if (p.action === 'report') return saveReport(p);    // a church sending its quarterly report
  if (p.action === 'reports') return listReports(p);  // district page asking for all reports
  if (p.website) return reply('ok');            // spam trap filled in: ignore
  const tabName = TABS[p.org];
  if (!tabName) return reply('unknown organisation');

  // Keep everything as plain text (stops formulas and keeps +266 numbers intact)
  const t = name => {
    const v = String(p[name] || '').trim().slice(0, 200);
    return v ? "'" + v : '';
  };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);                         // one row at a time
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);   // keep headings up to date
    sheet.appendRow([
      new Date(),
      t('first-name'), t('last-name'), t('gender'), t('date-of-birth'),
      t('marital-status'), t('phone'), t('email'), t('village'), t('city'),
      t('country'), t('year-saved'), t('water-baptism'), t('baptism-year'),
      t('local-church'),
      t('emergency-name'), t('emergency-phone'),
      p.consent === 'yes' ? 'Yes' : 'No',
    ]);
  } finally {
    lock.releaseLock();
  }
  return reply('ok');
}

function reply(text) {
  return ContentService.createTextOutput(text);
}

// ---------- Admin page ----------
// Each organisation has its own admin password, kept in
// Project Settings › Script properties:  ADMIN_AGLBB  and  ADMIN_LDMCF
// An admin can only open their own organisation's tab.
function admin(p) {
  const org = String(p.org || '');
  const tabName = TABS[org];
  if (!tabName) return json({ error: 'Unknown organisation.' });
  const problem = checkPassword(org, 'ADMIN_', p.password);
  if (problem) return json({ error: problem });

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  const values = sheet.getDataRange().getDisplayValues();
  const headers = values.shift() || HEADERS;
  const rows = values
    .filter(r => r.some(c => c !== ''))
    .map(r => r.map(c => String(c).replace(/^'/, '')));
  return json({ org: tabName, headers: headers, rows: rows });
}

// Returns an error message, or '' when the password is right.
// Five wrong tries lock that organisation's password for 15 minutes.
function checkPassword(org, prefix, given) {
  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + prefix + org;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) return 'Too many wrong passwords. Try again in 15 minutes.';

  const password = PropertiesService.getScriptProperties().getProperty(prefix + org.toUpperCase());
  if (!password) return prefix === 'ADMIN_'
    ? 'No admin password has been set for this organisation yet.'
    : 'No reporting code has been set for this organisation yet.';
  if (String(given || '') !== password) {
    cache.put(failKey, String(fails + 1), 15 * 60);
    Utilities.sleep(1000);
    return prefix === 'ADMIN_' ? 'Wrong password.' : 'Wrong reporting code. Ask the district office for it.';
  }
  cache.remove(failKey);
  return '';
}

// ---------- Quarterly reports ----------
// Each church sends its report with the reporting code in Script property
// REPORT_AGLBB. Reports go in the "Reports" tab (made automatically), one
// row per church per quarter: sending again for the same quarter replaces it.
// The district admin (ADMIN_AGLBB password) reads them all to add them up.
const REPORT_HEADERS = ['Submitted', 'Organisation', 'Year', 'Quarter', 'Church', 'Pastor', 'Report (JSON)'];

function reportsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Reports');
  if (!sheet) {
    sheet = ss.insertSheet('Reports');
    sheet.getRange(1, 1, 1, REPORT_HEADERS.length).setValues([REPORT_HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function saveReport(p) {
  if (p.website) return json({ ok: true });     // spam trap
  const org = String(p.org || '');
  if (!TABS[org]) return json({ error: 'Unknown organisation.' });
  // A church sends with the reporting code; the district edits or adds a
  // report with its admin password.
  const byDistrict = !!p.admin;
  const problem = byDistrict ? checkPassword(org, 'ADMIN_', p.admin) : checkPassword(org, 'REPORT_', p.code);
  if (problem) return json({ error: problem });

  let report;
  try { report = JSON.parse(String(p.report || '')); } catch (err) { return json({ error: 'The report could not be read.' }); }
  if (byDistrict) report.editedByDistrict = new Date().toISOString().slice(0, 10);
  const raw = JSON.stringify(report);
  if (raw.length > 45000) return json({ error: 'The report is too long. Please shorten the written answers.' });
  const church = String(report.church || '').trim().slice(0, 160);
  const year = Number(report.year), quarter = Number(report.quarter);
  if (!church || !(year >= 2020 && year <= 2100) || !(quarter >= 1 && quarter <= 4)) {
    return json({ error: 'Church, year and quarter are needed.' });
  }
  const row = [new Date(), org, year, quarter, "'" + church, "'" + String(report.pastor || '').slice(0, 120), "'" + raw];

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = reportsSheet();
    const values = sheet.getDataRange().getDisplayValues();
    const same = (r, c, y, q) => r[1] === org && Number(r[2]) === Number(y) && Number(r[3]) === Number(q)
      && String(r[4]).replace(/^'/, '').trim().toLowerCase() === String(c).trim().toLowerCase();
    // When the district edits a report, find it by what it was before the edit
    // (the church name, year or quarter may have been corrected).
    let original = null;
    if (byDistrict && p.original) { try { original = JSON.parse(p.original); } catch (err) { original = null; } }
    let i = original ? values.findIndex((r, n) => n > 0 && same(r, original.church, original.year, original.quarter)) : -1;
    if (i < 1) i = values.findIndex((r, n) => n > 0 && same(r, church, year, quarter));
    if (i > 0) sheet.getRange(i + 1, 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true });
}

function listReports(p) {
  const org = String(p.org || '');
  if (!TABS[org]) return json({ error: 'Unknown organisation.' });
  const problem = checkPassword(org, 'ADMIN_', p.password);
  if (problem) return json({ error: problem });
  const values = reportsSheet().getDataRange().getValues();
  values.shift();
  const reports = values
    .filter(r => r[1] === org)
    .map(r => ({ submitted: r[0] instanceof Date ? r[0].toISOString().slice(0, 16).replace('T', ' ') : String(r[0]),
                 report: String(r[6]).replace(/^'/, '') }));
  return json({ reports: reports });
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Opening the web app address in a browser just confirms it is running.
function doGet() {
  return reply('Membership register is running.');
}
