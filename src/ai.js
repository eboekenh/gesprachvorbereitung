const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function firstClause(t) {
  return (t || '').split(/[.\n]/)[0].trim().toLowerCase();
}

export function toneLine(tone) {
  return {
    Confident: 'Voice: confident and assertive, never arrogant.',
    Warm: 'Voice: warm, personable and encouraging.',
    Concise: 'Voice: extremely concise and punchy — no filler.',
  }[tone || 'Confident'];
}

export async function fetchGitHub(user, cache) {
  const u = (user || '')
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?github\.com\//, '')
    .replace(/\/.*$/, '');
  if (!u) return null;
  if (cache.current && cache.current.u === u) return cache.current.text;
  try {
    const [pr, rr] = await Promise.all([
      fetch('https://api.github.com/users/' + encodeURIComponent(u)),
      fetch('https://api.github.com/users/' + encodeURIComponent(u) + '/repos?per_page=100&sort=updated'),
    ]);
    if (!pr.ok) return null;
    const p = await pr.json();
    let repos = rr.ok ? await rr.json() : [];
    repos = repos.filter((r) => !r.fork).sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 6);
    const langs = {};
    repos.forEach((r) => {
      if (r.language) langs[r.language] = (langs[r.language] || 0) + 1;
    });
    const topLangs = Object.keys(langs).sort((a, b) => langs[b] - langs[a]).slice(0, 5).join(', ');
    const text =
      'Display name: ' + (p.name || u) + '. Bio: ' + (p.bio || 'n/a') + '. Public repos: ' + p.public_repos +
      '. Followers: ' + p.followers + '. Top languages: ' + (topLangs || 'n/a') +
      '. Notable projects: ' +
      repos.map((r) => r.name + (r.description ? ' (' + r.description + ')' : '') + (r.stargazers_count ? ' [' + r.stargazers_count + ' stars]' : '')).join('; ');
    cache.current = { u, text };
    return text;
  } catch {
    return null;
  }
}

export async function buildSourceText(sources, ghCache) {
  const s = sources;
  const out = [];
  if (s.role) out.push('TARGET ROLE: ' + s.role);
  if (s.jobDesc) out.push('JOB DESCRIPTION:\n' + s.jobDesc);
  if (s.cv) out.push('RESUME / CV:\n' + s.cv);
  if (s.about) out.push('ABOUT THE CANDIDATE:\n' + s.about);
  if (s.linkedin) out.push('LINKEDIN: ' + s.linkedin);
  if (s.portfolio) out.push('PORTFOLIO / SITE: ' + s.portfolio);
  if (s.github) {
    out.push('GITHUB: github.com/' + s.github.replace(/^@/, ''));
    const gh = await fetchGitHub(s.github, ghCache);
    if (gh) out.push('GITHUB PROFILE DATA:\n' + gh);
  }
  return out.length ? out.join('\n\n') : 'No specific details were provided; write a strong, broadly-applicable answer for an ambitious professional.';
}

export async function completeAI(prompt) {
  if (typeof window !== 'undefined' && window.claude && window.claude.complete) {
    return window.claude.complete(prompt);
  }
  throw new Error('no-ai');
}

export async function mockGen(sec, sources) {
  await wait(650 + Math.random() * 500);
  const s = sources;
  const role = s.role || 'this role';
  const about = firstClause(s.about);
  const M = {
    pitch:
      'I’m a builder at heart who has spent the last several years turning ambiguous problems into shipped, measurable outcomes' +
      (about ? ', most recently ' + about : '') +
      '. I move comfortably between strategy and execution, and I’m known for raising the bar on quality without slowing the team down. I’m looking for ' +
      role +
      ' precisely because it lets me own more scope and compound the impact I’ve been building toward.',
    strengths:
      '- Ownership: I treat outcomes as mine end-to-end — I’ve repeatedly stepped in to unblock projects that weren’t technically my responsibility.\n- Communication: I make complex work legible, aligning engineers, design and leadership around a single clear plan.\n- Speed with judgment: I ship fast, but I know which corners are safe to cut and which absolutely are not.',
    weakness:
      'Early on I tried to do too much myself, which created bottlenecks when I should have been delegating. I’ve worked on this deliberately — setting clearer ownership boundaries, documenting context so others can run with it, and measuring my impact by what the team ships, not just what I touch. It’s made me a far more effective multiplier.',
    star:
      'Situation: A flagship launch was three weeks out with a critical workflow still broken.\nTask: I owned getting it shippable without slipping the date.\nAction: I cut scope to the essential path, paired daily with two engineers, and ran a tight triage on every remaining bug.\nResult: We shipped on time with zero P0 issues and the feature drove a 22% lift in activation in its first month.',
    whyco:
      'I’m drawn to how clearly this team connects its work to real user impact rather than vanity metrics. The mission lines up with where I want to spend my energy, and the bar you set on craft is exactly the environment I do my best work in. I’d join to help push that standard further, not just to keep it.',
    whyrole:
      'The role reads like a list of the things I’ve spent my career getting good at — owning ambiguous problems, partnering across functions, and shipping work that moves the numbers that matter. My background maps directly onto your priorities, and I’d be able to contribute meaningfully from week one while still having real room to grow.',
    questions:
      '- What does success in this role look like at 90 days, and at one year?\n- Where does the team feel the most friction right now, and how are you addressing it?\n- How are decisions actually made here when priorities collide?\n- What’s something the last person in a similar role did that you’d love to see again?',
    salary:
      '- Anchor on value: tie the conversation to the scope and impact of the role rather than my current number.\n- Defer with a researched range when pushed early, and ask what they’ve budgeted for the level.\n- Stay collaborative — frame it as finding a package that works for both sides, including equity, growth and flexibility.',
    close:
      'Thank you — this conversation only made me more excited; the problems you’re tackling are exactly the ones I want to be working on, and I’m confident I can make an outsized impact here. In five years I see myself having grown into a role where I’m not just delivering but multiplying the people around me — ideally having helped this team set the standard others try to copy.',
  };
  return M[sec.id] || '';
}

export async function mockBuild(key, builder) {
  await wait(650);
  const b = builder;
  const M = {
    keys: 'Ownership, Cross-functional communication, Data-driven decisions, Shipping fast',
    past: 'In an earlier role I took over a stalled launch end-to-end — I cut scope to the essential path and shipped on time, which is where I learned to drive cross-functional alignment under real pressure.',
    current: 'In my current role I’m the person who connects design, engineering and leadership around a single plan, and the last project I led lifted activation by over 20%.',
    why: 'This role is the natural next step for me — it brings the ownership and cross-functional work I love into one higher-scope mandate, which is exactly where I do my best work.',
  };
  if (key === 'pitch') {
    return (
      'I’m a builder at heart who turns ambiguous problems into shipped, measurable outcomes. ' +
      (b.past || M.past) + ' ' + (b.current || M.current) + ' ' + (b.why || M.why) +
      ' That’s why this role feels like the right next step — and where I’m confident I can make an outsized impact.'
    );
  }
  return M[key] || '';
}

export async function mockPrep(sources) {
  await wait(700);
  const s = sources;
  let company = '';
  let position = s.role || '';
  const m = (s.role || '').match(/\bat\s+(.+)$/i);
  if (m) {
    company = m[1].trim();
    position = s.role.replace(/\s*\bat\s+.+$/i, '').trim();
  }
  return {
    company,
    position,
    keywords: ['Stakeholder management', 'Cross-functional', 'Roadmapping', 'Data-driven', 'Ownership', 'A/B testing', 'Communication', 'Prioritization', 'User research', 'Go-to-market'],
  };
}
