import { useEffect, useRef, useState } from 'react';
import AutoTextarea from './AutoTextarea';
import { SECTIONS, TODOS, BUILD_STEPS, LESSONS } from './data';
import { buildSourceText, completeAI, mockGen, mockBuild, mockPrep, toneLine } from './ai';
import { parseImportCsv, parseImportTxt, download, exportBase, buildTxt, buildCsv } from './importExport';

const ACCENT = '#ED0A3F';
const GOLD = '#FF9900';
const SHOW_NUMBERS = true;
const COACH_TONE = 'Confident';

const SOURCE_FIELD_DEFS = [
  { key: 'role', label: 'Target role', ph: 'e.g. Senior Product Designer at Acme', multiline: false },
  { key: 'jobDesc', label: 'Job description', ph: 'Paste the posting so answers map to it…', multiline: true },
  { key: 'cv', label: 'Your résumé / CV', ph: 'Paste your resume text…', multiline: true, canUpload: true },
  { key: 'about', label: 'About you', ph: 'A few lines on your background, wins and goals…', multiline: true },
  { key: 'github', label: 'GitHub', ph: 'octocat', multiline: false, prefix: 'github.com/' },
  { key: 'linkedin', label: 'LinkedIn', ph: 'linkedin.com/in/you', multiline: false },
  { key: 'portfolio', label: 'Portfolio / site', ph: 'https://…', multiline: false },
];

const PREP_FIELD_DEFS = [
  { key: 'company', label: 'Company', ph: 'Acme Inc.' },
  { key: 'position', label: 'Position', ph: 'Senior Product Manager' },
  { key: 'date', label: 'Interview Date', ph: 'Mon, Jun 24' },
  { key: 'time', label: 'Interview Time', ph: '2:00 PM' },
  { key: 'location', label: 'Location', ph: 'Zoom / 123 Main St.' },
];

function chipFor(status, edited) {
  if (status === 'generating') return { label: 'Writing…', bg: '#FFF1D6', fg: '#8A5A00', dot: GOLD };
  if (status === 'done' && edited) return { label: 'Edited by you', bg: '#E7F6EC', fg: '#1F7A45', dot: '#2BA45F' };
  if (status === 'done') return { label: 'AI draft', bg: '#FDE4EA', fg: ACCENT, dot: ACCENT };
  return { label: 'Empty', bg: '#F1ECE4', fg: '#9A9089', dot: '#C9BEB2' };
}

function tabStyle(active) {
  return {
    border: 'none',
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontWeight: 700,
    fontSize: 14,
    padding: '9px 18px',
    borderRadius: 10,
    transition: 'all .15s',
    background: active ? '#fff' : 'transparent',
    color: active ? ACCENT : '#8A817A',
    boxShadow: active ? '0 2px 8px -3px rgba(27,22,20,0.25)' : 'none',
  };
}

function Spinner({ size = 15, color = '#fff', track = 'rgba(255,255,255,0.45)' }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        border: `2.5px solid ${track}`,
        borderTopColor: color,
        borderRadius: '50%',
        display: 'inline-block',
        animation: 'ik-spin .7s linear infinite',
      }}
    />
  );
}

export default function App() {
  const [sources, setSources] = useState({ role: '', jobDesc: '', cv: '', about: '', github: '', linkedin: '', portfolio: '' });
  const [content, setContentMap] = useState({});
  const [status, setStatusMap] = useState({});
  const [edited, setEditedMap] = useState({});
  const [generatingAll, setGeneratingAll] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(true);
  const [toastMsg, setToastMsg] = useState('');
  const [view, setView] = useState('prep');
  const [prep, setPrepState] = useState({ company: '', position: '', date: '', time: '', location: '', notes: '' });
  const [keywords, setKeywords] = useState([]);
  const [kwDraft, setKwDraft] = useState('');
  const [todos, setTodos] = useState({});
  const [prepFilling, setPrepFilling] = useState(false);
  const [lessonOpen, setLessonOpen] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [buildStep, setBuildStep] = useState(0);
  const [builder, setBuilderState] = useState({ keys: '', past: '', current: '', why: '', pitch: '' });
  const [buildGen, setBuildGen] = useState({});

  const ghCache = useRef(null);
  const toastTimer = useRef(null);
  const cvInputRef = useRef(null);
  const importInputRef = useRef(null);
  const secRefs = useRef({});
  const pendingScroll = useRef(null);
  const flashTimer = useRef(null);

  function toast(msg) {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 3200);
  }

  function setSource(key, val) {
    setSources((s) => ({ ...s, [key]: val }));
  }

  function setContent(id, val) {
    setContentMap((c) => ({ ...c, [id]: val }));
    setStatusMap((s) => ({ ...s, [id]: val.trim() ? 'done' : 'empty' }));
    setEditedMap((e) => ({ ...e, [id]: true }));
  }

  function setPrep(key, val) {
    setPrepState((p) => ({ ...p, [key]: val }));
  }

  function setBuilder(key, val) {
    setBuilderState((b) => ({ ...b, [key]: val }));
  }

  function goBuildStep(i) {
    setBuildStep(Math.max(0, Math.min(BUILD_STEPS.length - 1, i)));
  }

  async function generateOne(id) {
    const sec = SECTIONS.find((x) => x.id === id);
    setStatusMap((s) => ({ ...s, [id]: 'generating' }));
    let out = '';
    try {
      const src = await buildSourceText(sources, ghCache);
      const prompt =
        'You are an elite interview coach. Using ONLY the candidate information, complete the task. Be specific and concrete, first person where natural, no preamble, no markdown headers. If bullets are requested, start each line with "- ". If information is thin, make realistic assumptions rather than leaving blanks. ' +
        toneLine(COACH_TONE) +
        '\n\nCANDIDATE INFORMATION:\n' + src + '\n\nTASK: ' + sec.prompt;
      out = await completeAI(prompt);
      out = (out || '').trim();
      if (!out) throw new Error('empty');
    } catch {
      try {
        out = await mockGen(sec, sources);
      } catch {
        /* noop */
      }
      if (!out) {
        setStatusMap((s) => ({ ...s, [id]: content[id] ? 'done' : 'empty' }));
        toast('Couldn’t reach the AI — try again in a moment.');
        return;
      }
    }
    setContentMap((c) => ({ ...c, [id]: out }));
    setStatusMap((s) => ({ ...s, [id]: 'done' }));
    setEditedMap((e) => ({ ...e, [id]: false }));
  }

  async function generateAll() {
    if (generatingAll) return;
    setGeneratingAll(true);
    for (const sec of SECTIONS) {
      await generateOne(sec.id);
    }
    setGeneratingAll(false);
    toast('Your study guide is ready ✦');
  }

  async function suggestStep(i) {
    const step = BUILD_STEPS[i];
    const key = step.key;
    if (buildGen[key]) return;
    setBuildGen((g) => ({ ...g, [key]: true }));
    let out = '';
    try {
      const src = await buildSourceText(sources, ghCache);
      const b = builder;
      const ctx =
        'Target skills: ' + (b.keys || '(not chosen yet)') + '\nPast-role highlight: ' + (b.past || '-') +
        '\nCurrent-role highlight: ' + (b.current || '-') + '\nWhy this role: ' + (b.why || '-');
      const prompt =
        'You are an elite interview coach helping the candidate build a "Tell me about yourself" answer step by step. ' +
        toneLine(COACH_TONE) + '\n\nCANDIDATE INFORMATION:\n' + src + '\n\nWORK SO FAR:\n' + ctx + '\n\nTASK: ' + step.prompt;
      out = await completeAI(prompt);
      out = (out || '').trim();
      if (!out) throw new Error('empty');
    } catch {
      try {
        out = await mockBuild(key, builder);
      } catch {
        /* noop */
      }
      if (!out) {
        setBuildGen((g) => ({ ...g, [key]: false }));
        toast('Couldn’t reach the AI — try again.');
        return;
      }
    }
    setBuilderState((b) => ({ ...b, [key]: out }));
    setBuildGen((g) => ({ ...g, [key]: false }));
  }

  function savePitch() {
    const p = (builder.pitch || '').trim();
    if (!p) {
      toast('Assemble or write your pitch first.');
      return;
    }
    setContentMap((c) => ({ ...c, pitch: p }));
    setStatusMap((s) => ({ ...s, pitch: 'done' }));
    setEditedMap((e) => ({ ...e, pitch: false }));
    pendingScroll.current = 'pitch';
    setView('guide');
    toast('Saved to your Study Guide ✦');
  }

  function toggleTodo(id) {
    setTodos((t) => ({ ...t, [id]: !t[id] }));
  }

  function goToSection(id) {
    pendingScroll.current = id;
    setLessonOpen(null);
    setView('guide');
  }

  function openLesson(id) {
    if (LESSONS[id]) setLessonOpen(id);
    else goToSection(id);
  }

  function closeLesson() {
    setLessonOpen(null);
  }

  function addKeyword(raw) {
    const parts = String(raw).split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setKeywords((kws) => {
      const seen = new Set(kws.map((k) => k.toLowerCase()));
      const add = [];
      parts.forEach((p) => {
        if (!seen.has(p.toLowerCase())) {
          seen.add(p.toLowerCase());
          add.push(p);
        }
      });
      return [...kws, ...add];
    });
    setKwDraft('');
  }

  function removeKeyword(i) {
    setKeywords((kws) => kws.filter((_, j) => j !== i));
  }

  async function autofillPrep() {
    if (prepFilling) return;
    setPrepFilling(true);
    try {
      const src = await buildSourceText(sources, ghCache);
      let kws = [];
      let company = '';
      let position = '';
      try {
        const out = await completeAI(
          'From the candidate information below, do two things and return STRICT JSON only (no markdown): ' +
            '{"company":"<company name or empty>","position":"<job title or empty>","keywords":["10-15 of the most important skills/keywords from the job description or role that the candidate should mirror"]}.\n\n' + src
        );
        try {
          const j = JSON.parse(out.replace(/```json|```/g, '').trim());
          company = j.company || '';
          position = j.position || '';
          kws = Array.isArray(j.keywords) ? j.keywords : [];
        } catch {
          kws = out.split(/[,\n]+/).map((s) => s.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean).slice(0, 14);
        }
      } catch {
        const m = await mockPrep(sources);
        company = m.company;
        position = m.position;
        kws = m.keywords;
      }
      setKeywords((cur) => {
        const seen = new Set(cur.map((k) => k.toLowerCase()));
        const merged = [...cur];
        kws.forEach((k) => {
          const t = String(k).trim();
          if (t && !seen.has(t.toLowerCase())) {
            seen.add(t.toLowerCase());
            merged.push(t);
          }
        });
        return merged.slice(0, 18);
      });
      setPrepState((p) => ({ ...p, company: p.company || company, position: p.position || position }));
      setTodos((t) => ({ ...t, scan: true }));
      toast('Prep sheet auto-filled ✦');
    } catch {
      toast('Couldn’t auto-fill — try again in a moment.');
    }
    setPrepFilling(false);
  }

  function pickCV() {
    cvInputRef.current && cvInputRef.current.click();
  }

  async function onCvFile(e) {
    const file = e.target.files && e.target.files[0];
    if (file) {
      try {
        const t = await file.text();
        setSources((s) => ({ ...s, cv: (s.cv ? s.cv + '\n\n' : '') + t.trim() }));
        toast('Added ' + file.name);
      } catch {
        toast('Could not read that file.');
      }
    }
    e.target.value = '';
  }

  function printKit() {
    setExportOpen(false);
    window.print();
  }

  function pickImport() {
    importInputRef.current && importInputRef.current.click();
  }

  function applyImport(res) {
    let n = 0;
    setPrepState((st) => {
      const p = { ...st };
      Object.keys(res.prep).forEach((k) => {
        if (res.prep[k] != null && res.prep[k] !== '') {
          p[k] = res.prep[k];
          n++;
        }
      });
      return p;
    });
    setContentMap((c) => {
      const out = { ...c };
      Object.keys(res.content).forEach((id) => {
        out[id] = res.content[id];
        n++;
      });
      return out;
    });
    setStatusMap((s) => {
      const out = { ...s };
      Object.keys(res.content).forEach((id) => {
        out[id] = 'done';
      });
      return out;
    });
    setEditedMap((e) => {
      const out = { ...e };
      Object.keys(res.content).forEach((id) => {
        out[id] = false;
      });
      return out;
    });
    setTodos((t) => ({ ...t, ...res.todos }));
    n += Object.keys(res.todos).length;
    if (res.keywords != null) {
      setKeywords(res.keywords);
      n++;
    }
    setView('prep');
    setExportOpen(false);
    setTimeout(() => toast(n ? 'Imported your kit ✓' : 'Nothing recognized in that file.'), 0);
  }

  async function onImportFile(e) {
    const f = e.target.files && e.target.files[0];
    if (f) {
      try {
        const text = await f.text();
        const isCsv = /\.csv$/i.test(f.name) || /"?Section"?\s*,\s*"?Field"?/i.test(text.slice(0, 80));
        const res = isCsv ? parseImportCsv(text) : parseImportTxt(text);
        applyImport(res);
      } catch {
        toast('Couldn’t read that file.');
      }
    }
    e.target.value = '';
  }

  function exportTxt() {
    const text = buildTxt(prep, keywords, todos, content);
    download('interview-kit-' + exportBase(prep) + '.txt', text, 'text/plain');
    setExportOpen(false);
    toast('Downloaded .txt ✓');
  }

  function exportCsv() {
    const csv = buildCsv(prep, keywords, todos, content);
    download('interview-kit-' + exportBase(prep) + '.csv', csv, 'text/csv');
    setExportOpen(false);
    toast('Downloaded .csv ✓');
  }

  useEffect(() => {
    if (pendingScroll.current) {
      const id = pendingScroll.current;
      pendingScroll.current = null;
      const el = secRefs.current[id];
      if (el) {
        const y = el.getBoundingClientRect().top + window.pageYOffset - 86;
        window.scrollTo({ top: y, behavior: 'smooth' });
        el.style.outline = `2px solid ${GOLD}`;
        el.style.outlineOffset = '3px';
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => {
          if (el) el.style.outline = '0 solid transparent';
        }, 1700);
      }
    }
  }, [view]);

  const filled = SECTIONS.filter((s) => content[s.id] && content[s.id].trim()).length;
  const total = SECTIONS.length;
  const doneCount = SECTIONS.filter((s) => status[s.id] === 'done' && content[s.id]).length;
  const hasAnySource = Object.values(sources).some((v) => v && v.trim());
  const showHint = !hasAnySource && filled === 0;
  const todoDone = TODOS.filter((t) => todos[t.id]).length;
  const todoTotal = TODOS.length;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#FBF6EF',
        fontFamily: "'Archivo',-apple-system,system-ui,sans-serif",
        color: '#1B1614',
        lineHeight: 1.5,
        WebkitFontSmoothing: 'antialiased',
      }}
    >
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(251,246,239,0.86)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #ECE3D8',
        }}
      >
        <div
          style={{
            maxWidth: 1320,
            margin: '0 auto',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 13, minWidth: 0 }}>
            <svg width="42" height="42" viewBox="0 0 40 40" style={{ flex: 'none', display: 'block' }}>
              <circle cx="20" cy="20" r="20" fill={GOLD}></circle>
              <g stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round">
                <line x1="15" y1="8.5" x2="15" y2="31.5"></line>
                <line x1="25" y1="8.5" x2="25" y2="31.5"></line>
                <line x1="15" y1="13" x2="25" y2="13"></line>
                <line x1="15" y1="18.5" x2="25" y2="18.5"></line>
                <line x1="15" y1="24" x2="25" y2="24"></line>
                <line x1="15" y1="29.5" x2="25" y2="29.5"></line>
              </g>
            </svg>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 900, fontSize: 19, letterSpacing: '-0.02em', lineHeight: 1, textTransform: 'uppercase' }}>The Interview Kit</div>
              <div style={{ fontFamily: "'Newsreader',serif", fontStyle: 'italic', fontSize: 14, color: GOLD, lineHeight: 1.2, marginTop: 2 }}>
                Your AI master study guide
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 150 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: '#6B635D' }}>
                <span>Prep progress</span>
                <span style={{ color: '#1B1614' }}>
                  {filled}/{total}
                </span>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#ECE3D8', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    borderRadius: 99,
                    background: `linear-gradient(90deg,${GOLD},${ACCENT})`,
                    transition: 'width .5s ease',
                    width: Math.round((filled / total) * 100) + '%',
                  }}
                ></div>
              </div>
            </div>
            <button
              onClick={generateAll}
              disabled={generatingAll}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
                border: 'none',
                cursor: 'pointer',
                background: ACCENT,
                color: '#fff',
                fontWeight: 700,
                fontSize: 14,
                padding: '11px 20px',
                borderRadius: 11,
                boxShadow: '0 6px 18px -8px rgba(237,10,63,0.7)',
              }}
            >
              {generatingAll ? <Spinner size={15} /> : <span style={{ fontSize: 15 }}>✦</span>}
              <span>{generatingAll ? `Generating ${doneCount}/${total}` : 'Generate all'}</span>
            </button>
            <button
              onClick={pickImport}
              title="Import a .txt or .csv you exported"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                border: '1px solid #DCCFC0',
                background: '#fff',
                cursor: 'pointer',
                color: '#1B1614',
                fontWeight: 600,
                fontSize: 14,
                padding: '11px 15px',
                borderRadius: 11,
              }}
            >
              <span style={{ fontSize: 13 }}>⤒</span>Import
            </button>
            <input type="file" accept=".txt,.csv,text/plain,text/csv" ref={importInputRef} onChange={onImportFile} style={{ display: 'none' }} />
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setExportOpen((v) => !v)}
                title="Export your kit"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  border: '1px solid #DCCFC0',
                  background: '#fff',
                  cursor: 'pointer',
                  color: '#1B1614',
                  fontWeight: 600,
                  fontSize: 14,
                  padding: '11px 15px',
                  borderRadius: 11,
                }}
              >
                Export<span style={{ fontSize: 10, color: '#8A817A' }}>▾</span>
              </button>
              {exportOpen && (
                <>
                  <div onClick={() => setExportOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }}></div>
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 'calc(100% + 8px)',
                      zIndex: 41,
                      background: '#fff',
                      border: '1px solid #ECE3D8',
                      borderRadius: 14,
                      boxShadow: '0 18px 44px -16px rgba(27,22,20,0.45)',
                      padding: 7,
                      minWidth: 230,
                      animation: 'ik-rise .18s ease',
                    }}
                  >
                    <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#A89E94', padding: '8px 11px 5px' }}>
                      Keep everything
                    </div>
                    <ExportRow onClick={exportTxt} badge="TXT" badgeBg="#E7F6EC" badgeFg="#1F7A45" title="Download .txt" sub="Readable text, all answers intact" />
                    <ExportRow onClick={exportCsv} badge="CSV" badgeBg="#FFF1D6" badgeFg="#8A5A00" title="Download .csv" sub="Open in Sheets or Excel" />
                    <div style={{ height: 1, background: '#F1ECE4', margin: '5px 9px' }}></div>
                    <ExportRow onClick={printKit} badge="PDF" badgeBg="#FDE4EA" badgeFg={ACCENT} title="Print / Save as PDF" sub="For a printed copy on the day" />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1320, margin: '0 auto', padding: '26px 24px 80px', display: 'flex', flexWrap: 'wrap', gap: 30, alignItems: 'flex-start' }}>
        <aside className="ik-no-print" style={{ flex: '1 1 330px', position: 'sticky', top: 96, alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: '#fff', border: '1px solid #ECE3D8', borderRadius: 18, padding: 20, boxShadow: '0 1px 2px rgba(27,22,20,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: GOLD }}></span>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>Your sources</h2>
              </div>
              <button
                onClick={() => setSourcesOpen((v) => !v)}
                style={{ border: 'none', background: '#F4ECE1', cursor: 'pointer', width: 28, height: 28, borderRadius: 8, color: '#6B635D', fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                title="Collapse"
              >
                {sourcesOpen ? '–' : '+'}
              </button>
            </div>
            <p style={{ margin: '0 0 4px', fontSize: 13, color: '#6B635D', lineHeight: 1.5 }}>Add what you’ve got — the AI tailors every answer to you. Nothing is required.</p>

            {sourcesOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
                {SOURCE_FIELD_DEFS.map((f) => (
                  <div key={f.key}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <label style={{ fontSize: 12.5, fontWeight: 700, color: '#3A332E', letterSpacing: '0.01em' }}>{f.label}</label>
                      {f.canUpload && (
                        <button onClick={pickCV} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 11.5, fontWeight: 700, color: ACCENT, padding: 0 }}>
                          ⤓ Upload .txt
                        </button>
                      )}
                    </div>
                    {f.multiline ? (
                      <AutoTextarea
                        value={sources[f.key]}
                        onChange={(e) => setSource(f.key, e.target.value)}
                        placeholder={f.ph}
                        style={{
                          width: '100%',
                          border: '1px solid #E4D9CB',
                          borderRadius: 11,
                          background: '#FCFAF6',
                          padding: '11px 12px',
                          fontSize: 13.5,
                          color: '#1B1614',
                          lineHeight: 1.55,
                          resize: 'none',
                          outline: 'none',
                          minHeight: 58,
                          maxHeight: 200,
                        }}
                      />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #E4D9CB', borderRadius: 11, background: '#FCFAF6', padding: '0 12px' }}>
                        {f.prefix && <span style={{ fontSize: 13, color: '#A89E94', whiteSpace: 'nowrap' }}>{f.prefix}</span>}
                        <input
                          value={sources[f.key]}
                          onChange={(e) => setSource(f.key, e.target.value)}
                          placeholder={f.ph}
                          style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', padding: '11px 0', fontSize: 13.5, color: '#1B1614', outline: 'none' }}
                        />
                      </div>
                    )}
                  </div>
                ))}
                <input type="file" accept=".txt,.md,.markdown,.json,.csv,.rtf,text/plain" ref={cvInputRef} onChange={onCvFile} style={{ display: 'none' }} />
              </div>
            )}
          </div>

          <div style={{ background: 'linear-gradient(135deg,#FFF6E6,#FFEFD2)', border: '1px solid #F4DCAE', borderRadius: 18, padding: '16px 18px' }}>
            <div style={{ fontFamily: "'Newsreader',serif", fontStyle: 'italic', fontSize: 15, color: '#8A5A00', lineHeight: 1.45 }}>
              "You don't rise to the occasion — you fall to your level of preparation."
            </div>
          </div>
        </aside>

        <section style={{ flex: '3 1 540px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="ik-no-print" style={{ display: 'flex', gap: 4, background: '#F1ECE4', padding: 4, borderRadius: 13, alignSelf: 'flex-start' }}>
            <button onClick={() => setView('prep')} style={tabStyle(view === 'prep')}>
              Prep Sheet
            </button>
            <button onClick={() => setView('build')} style={tabStyle(view === 'build')}>
              Build My Pitch
            </button>
            <button onClick={() => setView('guide')} style={tabStyle(view === 'guide')}>
              Study Guide
            </button>
          </div>

          {view === 'prep' && (
            <PrepView
              prep={prep}
              setPrep={setPrep}
              prepFilling={prepFilling}
              autofillPrep={autofillPrep}
              keywords={keywords}
              removeKeyword={removeKeyword}
              kwDraft={kwDraft}
              setKwDraft={setKwDraft}
              addKeyword={addKeyword}
              todos={todos}
              toggleTodo={toggleTodo}
              openLesson={openLesson}
              todoDone={todoDone}
              todoTotal={todoTotal}
            />
          )}

          {view === 'build' && (
            <BuildView
              buildStep={buildStep}
              goBuildStep={goBuildStep}
              builder={builder}
              setBuilder={setBuilder}
              buildGen={buildGen}
              suggestStep={suggestStep}
              openLesson={openLesson}
              savePitch={savePitch}
            />
          )}

          {view === 'guide' && (
            <GuideView
              showHint={showHint}
              content={content}
              status={status}
              edited={edited}
              setContent={setContent}
              generateOne={generateOne}
              secRefs={secRefs}
            />
          )}
        </section>
      </main>

      {lessonOpen && LESSONS[lessonOpen] && (
        <LessonModal lesson={LESSONS[lessonOpen]} onClose={closeLesson} onGoToAnswer={() => goToSection(lessonOpen)} />
      )}

      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 28,
            transform: 'translateX(-50%)',
            zIndex: 60,
            background: '#1B1614',
            color: '#fff',
            fontSize: 13.5,
            fontWeight: 600,
            padding: '12px 20px',
            borderRadius: 12,
            boxShadow: '0 16px 40px -12px rgba(0,0,0,0.5)',
            animation: 'ik-toast .25s ease',
            maxWidth: '90vw',
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function ExportRow({ onClick, badge, badgeBg, badgeFg, title, sub }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
        padding: '10px 11px',
        borderRadius: 9,
        fontFamily: 'inherit',
        color: '#1B1614',
      }}
    >
      <span
        style={{
          flex: 'none',
          width: 30,
          height: 30,
          borderRadius: 8,
          background: badgeBg,
          color: badgeFg,
          fontSize: 11,
          fontWeight: 800,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {badge}
      </span>
      <span>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 700, lineHeight: 1.2 }}>{title}</span>
        <span style={{ display: 'block', fontSize: 12, color: '#8A817A' }}>{sub}</span>
      </span>
    </button>
  );
}

function PrepView({ prep, setPrep, prepFilling, autofillPrep, keywords, removeKeyword, kwDraft, setKwDraft, addKeyword, todos, toggleTodo, openLesson, todoDone, todoTotal }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: '2px 2px 0' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05 }}>Interview Prep Sheet</h1>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, color: '#6B635D', maxWidth: '54ch' }}>
            Your game-day checklist. Auto-fill the keywords and details, then tick your way to ready.
          </p>
        </div>
        <button
          onClick={autofillPrep}
          disabled={prepFilling}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            border: '1px solid #DCCFC0',
            background: '#fff',
            cursor: 'pointer',
            color: '#1B1614',
            fontWeight: 700,
            fontSize: 13.5,
            padding: '10px 15px',
            borderRadius: 11,
            whiteSpace: 'nowrap',
          }}
        >
          {prepFilling ? <Spinner size={14} color={ACCENT} track="#F0E2CF" /> : <span style={{ color: GOLD }}>✦</span>}
          <span>{prepFilling ? 'Filling…' : 'Auto-fill'}</span>
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0, background: '#fff', border: '1px solid #ECE3D8', borderRadius: 18, padding: 20, boxShadow: '0 1px 2px rgba(27,22,20,0.03)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {PREP_FIELD_DEFS.map((f) => (
            <div key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', background: '#1F6F6B' }}></span>
              <label style={{ flex: 'none', width: 108, fontSize: 13.5, fontWeight: 700, color: '#3A332E' }}>{f.label}</label>
              <input
                value={prep[f.key] || ''}
                onChange={(e) => setPrep(f.key, e.target.value)}
                placeholder={f.ph}
                style={{ flex: 1, minWidth: 0, border: '1px solid #E4D9CB', borderRadius: 10, background: '#FBF2F7', padding: '9px 11px', fontSize: 13.5, color: '#1B1614', outline: 'none' }}
              />
            </div>
          ))}
        </div>

        <div style={{ flex: '1 1 280px', minWidth: 0, border: `1.5px solid ${GOLD}`, borderRadius: 18, overflow: 'hidden', background: '#fff' }}>
          <div style={{ background: GOLD, padding: '13px 18px' }}>
            <div style={{ fontFamily: "'Newsreader',serif", fontStyle: 'italic', fontSize: 18, fontWeight: 500, color: '#fff', lineHeight: 1.2 }}>Job Description Keywords</div>
          </div>
          <div style={{ padding: 16, minHeight: 170, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {keywords.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {keywords.map((kw, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: '#FFF1D6', color: '#8A5A00', fontSize: 13, fontWeight: 600, padding: '6px 10px', borderRadius: 99 }}>
                    {kw}
                    <button onClick={() => removeKeyword(i)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#B98A2E', fontSize: 14, lineHeight: 1, padding: 0, display: 'inline-flex' }}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: '#A89E94', lineHeight: 1.5 }}>
                Paste a job description in the sidebar and hit <strong style={{ color: '#8A5A00' }}>Auto-fill</strong> — or type keywords below and press Enter.
              </p>
            )}
            <input
              value={kwDraft}
              onChange={(e) => setKwDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addKeyword(e.target.value);
                }
              }}
              placeholder="Add a keyword + Enter…"
              style={{ marginTop: 'auto', width: '100%', border: '1px solid #E4D9CB', borderRadius: 10, background: '#FCFAF6', padding: '9px 11px', fontSize: 13, color: '#1B1614', outline: 'none' }}
            />
          </div>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #ECE3D8', borderRadius: 18, padding: '20px 22px', boxShadow: '0 1px 2px rgba(27,22,20,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontFamily: "'Newsreader',serif", fontStyle: 'italic', fontSize: 22, fontWeight: 500 }}>To-Do</h3>
          <span style={{ fontSize: 12.5, color: ACCENT, fontWeight: 600 }}>Click an underlined step to learn more →</span>
          <span style={{ marginLeft: 'auto', fontSize: 12.5, fontWeight: 700, color: '#6B635D' }}>
            {todoDone}/{todoTotal} done
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {TODOS.map((t) => {
            const checked = !!todos[t.id];
            const isLink = !!t.link;
            const hasVideo = isLink && !!LESSONS[t.link];
            const labelStyle = {
              fontSize: 14.5,
              lineHeight: 1.4,
              fontFamily: 'inherit',
              ...(isLink
                ? { border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', padding: 0, color: '#1B6F6B', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '2px' }
                : { color: '#3A332E' }),
              ...(checked ? { opacity: 0.5, textDecoration: isLink ? 'line-through underline' : 'line-through' } : {}),
            };
            return (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 6px', borderRadius: 9 }}>
                <button
                  onClick={() => toggleTodo(t.id)}
                  style={{
                    flex: 'none',
                    width: 21,
                    height: 21,
                    borderRadius: 7,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                    border: `2px solid ${checked ? GOLD : '#D9CDBE'}`,
                    background: checked ? GOLD : '#fff',
                  }}
                >
                  <span style={{ color: '#fff', fontSize: 12, fontWeight: 900, lineHeight: 1, opacity: checked ? 1 : 0 }}>✓</span>
                </button>
                {isLink ? (
                  <button onClick={() => openLesson(t.link)} style={labelStyle}>
                    {t.label}
                  </button>
                ) : (
                  <span style={labelStyle}>{t.label}</span>
                )}
                {hasVideo && (
                  <button
                    onClick={() => openLesson(t.link)}
                    title="Watch the lesson"
                    style={{
                      flex: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      border: '1px solid #F4DCAE',
                      background: '#FFF6E6',
                      cursor: 'pointer',
                      color: '#8A5A00',
                      fontFamily: 'inherit',
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 8px 3px 6px',
                      borderRadius: 99,
                    }}
                  >
                    <span style={{ fontSize: 9 }}>▶</span>Watch
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid #F2D9E4', background: '#fff' }}>
        <div style={{ background: '#FBE3EC', padding: '12px 20px' }}>
          <div style={{ fontFamily: "'Newsreader',serif", fontStyle: 'italic', fontWeight: 600, fontSize: 19, color: ACCENT }}>notes</div>
        </div>
        <AutoTextarea
          value={prep.notes}
          onChange={(e) => setPrep('notes', e.target.value)}
          placeholder="Anything to remember on the day — names, directions, last-minute reminders…"
          style={{ width: '100%', border: 'none', background: '#FBF2F7', padding: '14px 18px', fontSize: 14, color: '#1B1614', lineHeight: 1.6, resize: 'none', outline: 'none', minHeight: 90 }}
        />
      </div>
    </div>
  );
}

function BuildView({ buildStep, goBuildStep, builder, setBuilder, buildGen, suggestStep, openLesson, savePitch }) {
  const s = BUILD_STEPS[buildStep];
  const generating = !!buildGen[s.key];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ padding: '2px 2px 0' }}>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05 }}>Build: "Tell Me About Yourself"</h1>
        <p style={{ margin: '6px 0 0', fontSize: 14.5, color: '#6B635D', maxWidth: '58ch' }}>
          Cassandra's method, one step at a time. The AI drafts from your sources at each step — you keep what sounds like you.{' '}
          <button onClick={() => openLesson('pitch')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14.5, fontWeight: 700, color: ACCENT, padding: 0, textDecoration: 'underline', textUnderlineOffset: '2px' }}>
            ▶ Watch the lesson
          </button>
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {BUILD_STEPS.map((bs, i) => {
          const stepStatus = i < buildStep ? 'done' : i === buildStep ? 'current' : 'todo';
          const isCur = stepStatus === 'current';
          const isDone = stepStatus === 'done';
          return (
            <button
              key={bs.key}
              onClick={() => goBuildStep(i)}
              style={{
                flex: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
                padding: '7px 12px 7px 8px',
                borderRadius: 99,
                fontSize: 12.5,
                fontWeight: 700,
                background: isCur ? ACCENT : isDone ? '#FDE4EA' : '#F1ECE4',
                color: isCur ? '#fff' : isDone ? ACCENT : '#9A9089',
              }}
            >
              <span
                style={{
                  flex: 'none',
                  width: 21,
                  height: 21,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 900,
                  background: isCur ? '#fff' : isDone ? ACCENT : '#fff',
                  color: isCur ? ACCENT : isDone ? '#fff' : '#C9BEB2',
                }}
              >
                {isDone ? '✓' : i + 1}
              </span>
              {bs.title}
            </button>
          );
        })}
      </div>

      <div style={{ background: '#fff', border: '1px solid #ECE3D8', borderRadius: 18, padding: 24, boxShadow: '0 1px 2px rgba(27,22,20,0.03)' }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: GOLD }}>
          Step {buildStep + 1} of {BUILD_STEPS.length}
        </div>
        <h2 style={{ margin: '7px 0 0', fontSize: 23, fontWeight: 900, letterSpacing: '-0.02em' }}>{s.title}</h2>

        <div style={{ display: 'flex', gap: 11, background: '#FFF6E6', border: '1px solid #F4DCAE', borderRadius: 13, padding: '13px 15px', margin: '15px 0 18px' }}>
          <span style={{ flex: 'none', fontSize: 15, lineHeight: 1.5 }}>💡</span>
          <p style={{ margin: 0, fontSize: 14, color: '#8A5A00', lineHeight: 1.55 }}>{s.tip}</p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
          <button
            onClick={() => suggestStep(buildStep)}
            disabled={generating}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 9,
              border: 'none',
              cursor: 'pointer',
              background: ACCENT,
              color: '#fff',
              fontWeight: 700,
              fontSize: 13.5,
              padding: '10px 16px',
              borderRadius: 11,
              boxShadow: '0 6px 18px -8px rgba(237,10,63,0.7)',
            }}
          >
            {generating ? <Spinner size={14} /> : <span>✦</span>}
            <span>{s.btn}</span>
          </button>
        </div>

        <AutoTextarea
          value={builder[s.key] || ''}
          onChange={(e) => setBuilder(s.key, e.target.value)}
          placeholder={s.ph}
          style={{ width: '100%', border: '1px solid #E4D9CB', borderRadius: 12, background: '#FCFAF6', padding: 14, fontSize: 15, color: '#1B1614', lineHeight: 1.65, resize: 'none', outline: 'none', minHeight: 92 }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 18 }}>
          {buildStep > 0 ? (
            <button
              onClick={() => goBuildStep(buildStep - 1)}
              style={{ border: '1px solid #DCCFC0', background: '#fff', cursor: 'pointer', color: '#1B1614', fontWeight: 600, fontSize: 14, padding: '11px 16px', borderRadius: 11 }}
            >
              ← Back
            </button>
          ) : (
            <span></span>
          )}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
            {buildStep !== BUILD_STEPS.length - 1 ? (
              <button
                onClick={() => goBuildStep(buildStep + 1)}
                style={{ border: 'none', cursor: 'pointer', background: '#1B1614', color: '#fff', fontWeight: 700, fontSize: 14, padding: '11px 20px', borderRadius: 11 }}
              >
                Next →
              </button>
            ) : (
              <button
                onClick={savePitch}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  border: 'none',
                  cursor: 'pointer',
                  background: GOLD,
                  color: '#3a2400',
                  fontWeight: 800,
                  fontSize: 14,
                  padding: '11px 20px',
                  borderRadius: 11,
                  boxShadow: '0 6px 18px -8px rgba(255,153,0,0.8)',
                }}
              >
                Save to Study Guide →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GuideView({ showHint, content, status, edited, setContent, generateOne, secRefs }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: '2px 2px 4px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05 }}>Master Study Guide</h1>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, color: '#6B635D', maxWidth: '54ch' }}>
            Nine answers every interviewer is really asking for. Draft them with AI, then make every word yours.
          </p>
        </div>
      </div>

      {showHint && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#fff', border: '1px dashed #E4D9CB', borderRadius: 14, padding: '14px 16px' }}>
          <span style={{ fontSize: 18 }}>👋</span>
          <p style={{ margin: 0, fontSize: 13.5, color: '#6B635D', lineHeight: 1.5 }}>
            Add your résumé, target role and links on the left, then hit <strong style={{ color: ACCENT }}>Generate all</strong> to draft your entire kit in one pass.
          </p>
        </div>
      )}

      {SECTIONS.map((sec, i) => {
        const secStatus = status[sec.id] || 'empty';
        const isEdited = !!edited[sec.id];
        const c = chipFor(secStatus, isEdited);
        const hasContent = !!(content[sec.id] && content[sec.id].trim());
        return (
          <article
            key={sec.id}
            ref={(el) => {
              secRefs.current[sec.id] = el;
            }}
            style={{ background: '#fff', border: '1px solid #ECE3D8', borderRadius: 18, padding: '20px 22px', boxShadow: '0 1px 2px rgba(27,22,20,0.03)', outline: '0 solid transparent' }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 13, minWidth: 0 }}>
                {SHOW_NUMBERS && (
                  <span style={{ flex: 'none', fontWeight: 900, fontSize: 14, color: GOLD, fontVariantNumeric: 'tabular-nums', paddingTop: 2 }}>{String(i + 1).padStart(2, '0')}</span>
                )}
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, letterSpacing: '-0.01em' }}>{sec.title}</h3>
                  <p style={{ margin: '3px 0 0', fontSize: 13, color: '#8A817A', lineHeight: 1.45 }}>{sec.desc}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, padding: '5px 9px', borderRadius: 99, whiteSpace: 'nowrap', background: c.bg, color: c.fg }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', flex: 'none', background: c.dot }}></span>
                  {c.label}
                </span>
                <button
                  onClick={() => generateOne(sec.id)}
                  disabled={secStatus === 'generating'}
                  title={hasContent ? 'Regenerate' : 'Generate'}
                  style={{ border: '1px solid #E4D9CB', background: '#fff', cursor: 'pointer', width: 34, height: 34, borderRadius: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#3A332E' }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 0 1 15-6.7L21 8"></path>
                    <path d="M21 3v5h-5"></path>
                    <path d="M21 12a9 9 0 0 1-15 6.7L3 16"></path>
                    <path d="M3 21v-5h5"></path>
                  </svg>
                </button>
              </div>
            </div>

            <div style={{ position: 'relative' }}>
              <AutoTextarea
                value={content[sec.id] || ''}
                onChange={(e) => setContent(sec.id, e.target.value)}
                placeholder={sec.ph}
                style={{ width: '100%', border: '1px solid transparent', borderRadius: 12, background: '#FCFAF6', padding: '13px 14px', fontSize: 15, color: '#1B1614', lineHeight: 1.65, resize: 'none', outline: 'none', minHeight: 56, whiteSpace: 'pre-wrap' }}
              />
              {secStatus === 'generating' && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 12,
                    background: 'rgba(252,250,246,0.78)',
                    backdropFilter: 'blur(2px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 11,
                  }}
                >
                  <Spinner size={18} color={ACCENT} track="#F0E2CF" />
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: '#8A817A' }}>Drafting your answer…</span>
                </div>
              )}
            </div>
          </article>
        );
      })}

      <p style={{ textAlign: 'center', fontSize: 12.5, color: '#A89E94', margin: '14px 0 0', lineHeight: 1.5 }}>
        AI drafts are a starting point — edit any field to make it sound like you.
        <br />
        Inspired by Cassandra Thompson's Impressive Interview Kit.
      </p>
    </div>
  );
}

function LessonModal({ lesson, onClose, onGoToAnswer }) {
  const videoSrc = `https://www.youtube-nocookie.com/embed/${lesson.videoId}?rel=0&modestbranding=1`;
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(27,22,20,0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '34px 18px',
        overflow: 'auto',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 720, background: '#fff', borderRadius: 20, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.5)', animation: 'ik-rise .28s ease' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, padding: '20px 22px 0' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: GOLD }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: GOLD }}></span>Learn more
            </div>
            <h2 style={{ margin: '7px 0 2px', fontSize: 23, fontWeight: 900, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{lesson.title}</h2>
            <div style={{ fontFamily: "'Newsreader',serif", fontStyle: 'italic', fontSize: 14, color: '#8A817A' }}>{lesson.by}</div>
          </div>
          <button
            onClick={onClose}
            style={{ flex: 'none', border: 'none', background: '#F4ECE1', cursor: 'pointer', width: 34, height: 34, borderRadius: 10, color: '#6B635D', fontSize: 18, lineHeight: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            ×
          </button>
        </div>

        <div style={{ padding: '16px 22px 0' }}>
          <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%', borderRadius: 13, overflow: 'hidden', background: '#000' }}>
            <iframe
              src={videoSrc}
              allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture"
              allowFullScreen
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
              title={lesson.title}
            ></iframe>
          </div>
          <p style={{ margin: '15px 0 0', fontSize: 14.5, color: '#3A332E', lineHeight: 1.6 }}>{lesson.intro}</p>
        </div>

        <div style={{ padding: '18px 22px 4px' }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#8A817A', marginBottom: 12 }}>The method</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {lesson.steps.map((ls, i) => (
              <div key={i} style={{ display: 'flex', gap: 13, alignItems: 'flex-start' }}>
                <span
                  style={{
                    flex: 'none',
                    width: 25,
                    height: 25,
                    borderRadius: 8,
                    background: '#FDE4EA',
                    color: ACCENT,
                    fontSize: 12.5,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {i + 1}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: '#1B1614', lineHeight: 1.35 }}>{ls.h}</div>
                  <div style={{ fontSize: 13.5, color: '#6B635D', lineHeight: 1.5, marginTop: 2 }}>{ls.t}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: 'sticky', bottom: 0, background: 'linear-gradient(180deg,rgba(255,255,255,0),#fff 30%)', padding: '18px 22px 22px', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={onClose} style={{ border: '1px solid #DCCFC0', background: '#fff', cursor: 'pointer', color: '#1B1614', fontWeight: 600, fontSize: 14, padding: '11px 16px', borderRadius: 11 }}>
            Close
          </button>
          <button
            onClick={onGoToAnswer}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              border: 'none',
              cursor: 'pointer',
              background: ACCENT,
              color: '#fff',
              fontWeight: 700,
              fontSize: 14,
              padding: '11px 18px',
              borderRadius: 11,
              boxShadow: '0 6px 18px -8px rgba(237,10,63,0.7)',
            }}
          >
            Draft my answer <span>→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
