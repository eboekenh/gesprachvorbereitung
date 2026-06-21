export const SECTIONS = [
  {
    id: 'pitch',
    title: 'Tell Me About Yourself',
    desc: 'Your 90-second opening pitch',
    ph: 'Your headline narrative — who you are, what you’ve done, what you want next.',
    prompt:
      'Write a confident 90-second "tell me about yourself" pitch as a 3-4 sentence first-person narrative: who they are, their most relevant experience, and what they want next.',
  },
  {
    id: 'strengths',
    title: 'Your Top Strengths',
    desc: 'Three strengths, each backed by proof',
    ph: 'Three real strengths — each with a concrete example.',
    prompt:
      'List the candidate’s 3 greatest professional strengths. For each, add one sentence of concrete evidence from their background. Format as 3 bullets each starting with "- ".',
  },
  {
    id: 'weakness',
    title: 'Addressing Weaknesses',
    desc: 'An honest answer with a growth plan',
    ph: 'A genuine weakness and the concrete steps you’re taking on it.',
    prompt:
      'Write a self-aware first-person answer to "What is your greatest weakness?" — name one real weakness and the concrete steps being taken to improve. 3-4 sentences.',
  },
  {
    id: 'star',
    title: 'STAR Story',
    desc: 'A behavioral example: Situation, Task, Action, Result',
    ph: 'One strong story, broken into Situation / Task / Action / Result.',
    prompt:
      'Write one strong behavioral interview story using the STAR framework, grounded in their experience. Put each part on its own line labeled "Situation:", "Task:", "Action:", "Result:" (1-2 sentences each).',
  },
  {
    id: 'whyco',
    title: 'Why This Company',
    desc: 'Research-backed reasons you want in',
    ph: 'What draws you to this company specifically.',
    prompt:
      'Write a compelling first-person answer to "Why do you want to work here?" tailored to the target company/role. If specifics are thin, focus on values, mission and impact alignment from the job description. 3-4 sentences.',
  },
  {
    id: 'whyrole',
    title: 'Why You Fit This Role',
    desc: 'Connect your background to the job',
    ph: 'Why your experience maps onto this exact role.',
    prompt:
      'Write a first-person answer to "Why are you a great fit for this role?" that connects their specific experience to the role’s needs. 3-4 sentences.',
  },
  {
    id: 'questions',
    title: 'Questions To Ask Them',
    desc: 'Sharp questions for your interviewer',
    ph: 'Four thoughtful questions that show you’ve done the work.',
    prompt:
      'Suggest 4 thoughtful, specific questions the candidate should ask the interviewer, tailored to the role/company. Format as 4 bullets each starting with "- ".',
  },
  {
    id: 'salary',
    title: 'Salary & Compensation',
    desc: 'Talking points to negotiate with confidence',
    ph: 'How you’ll handle the money conversation.',
    prompt:
      'Write 3 concise talking points to help the candidate discuss salary confidently — anchoring on value, deferring to a researched range, and staying collaborative. Format as 3 bullets each starting with "- ".',
  },
  {
    id: 'close',
    title: 'Closing & Career Goals',
    desc: 'A strong close and your 5-year trajectory',
    ph: 'Your closing statement and where you’re headed.',
    prompt:
      'Write a strong interview closing statement, then a brief "where do you see yourself in 5 years" answer aligned to this role. 3-4 sentences, first person.',
  },
];

export const TODOS = [
  { id: 'scan', label: 'Scan job description for keywords' },
  { id: 'pitch', label: 'Prepare "Tell me about yourself"', link: 'pitch' },
  { id: 'whyco', label: 'Prepare "Why do you want to work here?"', link: 'whyco' },
  { id: 'match', label: 'Match personal stories to keywords', link: 'strengths' },
  { id: 'star', label: 'Build your stories in S.T.A.R. form', link: 'star' },
  { id: 'practice', label: 'Practice each answer out loud 3×' },
  { id: 'questions', label: 'Decide on 3 questions you’ll ask at the end', link: 'questions' },
  { id: 'outfit', label: 'Outfit picked & tried on ahead (fits, no stains)' },
  { id: 'copies', label: 'Copies of résumé printed on quality paper (if in person)' },
];

export const BUILD_STEPS = [
  {
    key: 'keys',
    title: 'Find their keywords',
    tip: 'Scan the job description for the 3–5 things they most want that are also your strengths. Your whole pitch hangs on these.',
    ph: 'e.g. Stakeholder management, data-driven decisions, shipping fast under pressure',
    btn: 'Suggest from job description',
    prompt:
      'Identify the 3-5 most important skills or experiences this job wants that the candidate plausibly has. Return ONLY a short comma-separated list, no other text.',
  },
  {
    key: 'past',
    title: 'Highlight a past role',
    tip: 'Pick one or two past jobs. Give a single highlight that ties to one of your keywords — not a title-and-date recap.',
    ph: 'One highlight from a previous role that proves one of your key skills…',
    btn: 'Draft this with AI',
    prompt:
      'Write 1-2 first-person sentences: a concrete highlight from the candidate’s PAST role(s) that demonstrates one of the target skills. No preamble.',
  },
  {
    key: 'current',
    title: 'Highlight your current role',
    tip: 'From your current (or last) position, add one highlight that matches a key skill — a taste, not a full story.',
    ph: 'One highlight from your current or most recent role…',
    btn: 'Draft this with AI',
    prompt:
      'Write 1-2 first-person sentences: a highlight from the candidate’s CURRENT or most recent role that demonstrates one of the target skills. Concrete, no preamble.',
  },
  {
    key: 'why',
    title: 'Why you’re in the room',
    tip: 'Always close on why this position is the right next step — a new challenge, or a combination of what you love brought into one role.',
    ph: 'Why this role is the natural next step for you…',
    btn: 'Draft this with AI',
    prompt:
      'Write 1-2 first-person sentences answering "why this role is your next step" for the target role — a new challenge or a combination of strengths. No preamble.',
  },
  {
    key: 'pitch',
    title: 'Your tight three',
    assemble: true,
    tip: 'Now stitch it together into a confident 1–3 minute, first-person pitch. Edit until it sounds like you — then save it to your Study Guide.',
    ph: 'Your assembled pitch will appear here — hit “Assemble with AI” above, then make it yours.',
    btn: 'Assemble my pitch with AI',
    prompt:
      'Combine the work below into a polished, confident first-person "Tell me about yourself" pitch of about 150-210 words (a tight 1-3 minutes). Open with who they are, weave in the past and current highlights tied to the target skills, and END on why this role is the next step. Natural spoken tone, no headers, no bullets.',
  },
];

export const LESSONS = {
  pitch: {
    title: 'Tell Me About Yourself',
    by: 'Cassandra Thompson · Career Strategist',
    videoId: 'OKxnTNY18Ys',
    intro:
      'The most open-ended question you’re almost guaranteed to get — and the one that makes people ramble. Treat it as your pitch for why you’re the right fit for this role.',
    steps: [
      { h: 'Keep it a tight three minutes', t: 'Virtual interviews changed the rules — aim for 1–3 minutes max, never 5–7. Think of a comedian’s “tight five.”' },
      { h: 'It’s your pitch, not your life story', t: 'If they asked nothing else, this answer alone should tell them why you’re right for the job.' },
      { h: 'Pull 3–5 keys from the job description', t: 'Find the 3–5 things they most want that are also your strengths, and build the answer around those.' },
      { h: 'Tie past roles to those keys', t: 'Don’t recite titles and dates. For a past job or two, give one highlight that maps to a key qualification.' },
      { h: 'Bring it to your current role', t: 'Add a highlight from your current (or last) position that matches a key skill — a taste, not a full story.' },
      { h: 'End on why you’re in the room today', t: 'Close on why this position is the right next step for you.' },
      { h: 'State the obvious', t: 'Name the key qualifications even if they seem obvious from your résumé — they want to hear you confirm them.' },
      { h: 'Practice out loud', t: 'The words won’t flow the first time — don’t let the first time you say them be in the room.' },
    ],
  },
};
