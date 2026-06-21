import { SECTIONS, TODOS } from './data';

export function csvRows(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let i = 0;
  let inQ = false;
  while (i < text.length) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQ = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      inQ = true;
      i++;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      i++;
      continue;
    }
    if (c === '\r') {
      i++;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
      continue;
    }
    field += c;
    i++;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function mapField(section, field, value, out) {
  const f = (field || '').trim().toLowerCase();
  const prepMap = { company: 'company', position: 'position', 'interview date': 'date', 'interview time': 'time', location: 'location', notes: 'notes' };
  if (/^to-?do$/i.test(section)) {
    const t = TODOS.find((t) => t.label.toLowerCase() === f);
    if (t) out.todos[t.id] = /^(done|x|yes|true|✓)$/i.test((value || '').trim());
    return;
  }
  if (/study guide/i.test(section)) {
    const sec = SECTIONS.find((s) => s.title.toLowerCase() === f);
    if (sec && (value || '').trim()) out.content[sec.id] = value.trim();
    return;
  }
  if (f === 'job description keywords') {
    out.keywords = (value || '').split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
    return;
  }
  if (prepMap[f] !== undefined) out.prep[prepMap[f]] = value || '';
}

export function parseImportCsv(text) {
  const rows = csvRows(text);
  const out = { prep: {}, keywords: null, todos: {}, content: {} };
  const start = rows[0] && /section/i.test(rows[0][0] || '') ? 1 : 0;
  for (let r = start; r < rows.length; r++) {
    if (!rows[r] || rows[r].length < 2) continue;
    mapField(rows[r][0] || '', rows[r][1] || '', rows[r][2] || '', out);
  }
  return out;
}

export function parseImportTxt(text) {
  const out = { prep: {}, keywords: null, todos: {}, content: {} };
  const lines = text.split(/\r?\n/);
  const prepMap = { company: 'company', position: 'position', 'interview date': 'date', 'interview time': 'time', location: 'location' };
  lines.forEach((l) => {
    const m = l.match(/^([A-Za-z ]+?)\s*:\s*(.*)$/);
    if (m) {
      const k = m[1].trim().toLowerCase();
      if (prepMap[k] !== undefined) out.prep[prepMap[k]] = m[2].trim();
    }
  });
  const kwi = lines.findIndex((l) => /^Job Description Keywords:/i.test(l));
  if (kwi >= 0) {
    const kl = (lines[kwi + 1] || '').trim();
    if (kl && !/^\(none\)$/i.test(kl)) out.keywords = kl.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  }
  lines.forEach((l) => {
    const m = l.match(/^\s*\[([ xX✓])\]\s*(.+?)\s*$/);
    if (m) {
      const t = TODOS.find((t) => t.label.toLowerCase() === m[2].toLowerCase());
      if (t) out.todos[t.id] = /[xX✓]/.test(m[1]);
    }
  });
  const ni = lines.findIndex((l) => /^Notes:/i.test(l));
  if (ni >= 0) {
    const notes = [];
    for (let i = ni + 1; i < lines.length; i++) {
      const l = lines[i];
      if (/^\s*$/.test(l) || /^MASTER STUDY GUIDE/i.test(l)) break;
      notes.push(l.replace(/^  /, ''));
    }
    const nt = notes.join('\n').trim();
    if (nt && !/^\(none\)$/i.test(nt)) out.prep.notes = nt;
  }
  const sgIdx = lines.findIndex((l) => /^MASTER STUDY GUIDE/i.test(l));
  if (sgIdx >= 0) {
    const body = '\n' + lines.slice(sgIdx).join('\n');
    const re = /\n(\d+)\.\s+(.+)\n([\s\S]*?)(?=\n\d+\.\s|\n-{5,}|$)/g;
    let m;
    while ((m = re.exec(body))) {
      const sec = SECTIONS.find((s) => s.title.toLowerCase() === m[2].trim().toLowerCase());
      const c = m[3].trim();
      if (sec && c && !/^\(not yet written\)$/i.test(c)) out.content[sec.id] = c;
    }
  }
  return out;
}

export function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportBase(prep) {
  return (
    (prep.company || prep.position || 'interview')
      .toString()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'interview'
  );
}

export function buildTxt(prep, keywords, todos, content) {
  const L = [];
  L.push('THE INTERVIEW KIT');
  L.push('='.repeat(48));
  L.push('');
  L.push('INTERVIEW PREP SHEET');
  L.push('-'.repeat(48));
  L.push('Company        : ' + (prep.company || ''));
  L.push('Position       : ' + (prep.position || ''));
  L.push('Interview Date : ' + (prep.date || ''));
  L.push('Interview Time : ' + (prep.time || ''));
  L.push('Location       : ' + (prep.location || ''));
  L.push('');
  L.push('Job Description Keywords:');
  L.push(keywords.length ? '  ' + keywords.join(', ') : '  (none)');
  L.push('');
  L.push('To-Do:');
  TODOS.forEach((t) => L.push('  [' + (todos[t.id] ? 'x' : ' ') + '] ' + t.label));
  L.push('');
  L.push('Notes:');
  L.push(prep.notes ? prep.notes.split('\n').map((x) => '  ' + x).join('\n') : '  (none)');
  L.push('');
  L.push('');
  L.push('MASTER STUDY GUIDE');
  L.push('-'.repeat(48));
  SECTIONS.forEach((sec, i) => {
    L.push('');
    L.push(i + 1 + '. ' + sec.title.toUpperCase());
    const c = (content[sec.id] || '').trim();
    L.push(c ? c : '(not yet written)');
  });
  L.push('');
  L.push('-'.repeat(48));
  L.push('Generated with The Interview Kit · ' + new Date().toLocaleString());
  return L.join('\n');
}

export function buildCsv(prep, keywords, todos, content) {
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Section', 'Field', 'Value']];
  rows.push(['Prep Sheet', 'Company', prep.company]);
  rows.push(['Prep Sheet', 'Position', prep.position]);
  rows.push(['Prep Sheet', 'Interview Date', prep.date]);
  rows.push(['Prep Sheet', 'Interview Time', prep.time]);
  rows.push(['Prep Sheet', 'Location', prep.location]);
  rows.push(['Prep Sheet', 'Job Description Keywords', keywords.join(', ')]);
  TODOS.forEach((t) => rows.push(['To-Do', t.label, todos[t.id] ? 'done' : 'not done']));
  rows.push(['Prep Sheet', 'Notes', prep.notes]);
  SECTIONS.forEach((sec) => rows.push(['Study Guide', sec.title, (content[sec.id] || '').trim()]));
  return '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
}
