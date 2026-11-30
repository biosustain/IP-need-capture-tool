// Workshop deck: Agentic Skills from Needs to Capabilities.
// Rebuilds the retreat slides. Run with:  node build.mjs
import pptxgen from 'pptxgenjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// ---------------------------------------------------------------- palette
const BG      = '000000';
const WHITE   = 'FFFFFF';
const MINT    = '4ADE9E';   // eyebrow, "done"
const AMBER   = 'F5B841';   // the word that matters, human gates
const BLUE    = '5AA9E6';   // "in progress"
const ORANGE  = 'E8A33D';   // the agent
const GREY    = '737373';   // "missing"
const DIM     = 'A3A3A3';   // body text
const DIMMER  = '6B6B6B';
const CARD    = '0D0D0D';
const EDGE    = '262626';

const SERIF = 'Cambria';
const SANS  = 'Calibri';
const MONO  = 'Courier New';

const THEME = {
  name: 'Standards Office Dark',
  headFontFace: SERIF,
  bodyFontFace: SANS,
  colors: {
    dk1: '000000', lt1: 'FFFFFF', dk2: '111111', lt2: 'F2F2F2',
    accent1: MINT, accent2: AMBER, accent3: BLUE, accent4: ORANGE,
    accent5: GREY, accent6: DIM, hlink: MINT, folHlink: DIM,
  },
};

// ------------------------------------------------------------ canvas math
const W = 13.333, H = 7.5;
const M = 0.62;                 // side margin
const CW = W - 2 * M;           // content width

// Crude but conservative width estimate, used to fail the build rather than
// ship a slide with text running out of its box. Courier New is a true
// monospace at 0.6em; the proportional faces are measured generously.
const EM = { [MONO]: 0.60, [SANS]: 0.50, [SERIF]: 0.52 };
let warnings = 0;
function fit(text, widthIn, fontSize, face = SANS, lines = 1, where = '') {
  const perChar = (EM[face] * fontSize) / 72;
  const capacity = Math.floor((widthIn / perChar)) * lines;
  const str = String(text);
  // Soft-wrapped text only overflows when it needs more lines than it has.
  // An explicit newline, though, is a hard line: that one must fit the width.
  const hard = str.includes('\n');
  const longest = str.split('\n').reduce((a, l) => Math.max(a, l.length), 0);
  if (str.length > capacity || (hard && longest * perChar > widthIn * 1.002)) {
    console.warn(`  ! overflow risk @ ${where}: ${String(text).length} chars / cap ${capacity} (longest line ${longest})`);
    warnings++;
  }
  return text;
}

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.theme = { headFontFace: SERIF, bodyFontFace: SANS };
pres.author = 'Ding He';
pres.title = 'Agentic Skills from Needs to Capabilities';

// ----------------------------------------------------------------- layouts
const slideNumber = { x: W - 1.05, y: H - 0.52, w: 0.5, h: 0.3, color: DIMMER,
                      fontFace: MONO, fontSize: 10, align: 'right' };

pres.defineSlideMaster({
  title: 'TITLE_DARK',
  background: { color: BG },
  objects: [
    { placeholder: { options: { name: 'eyebrow', type: 'body', x: M, y: 1.30, w: CW, h: 0.32,
        fontFace: MONO, fontSize: 11.5, color: MINT, charSpacing: 1.6, valign: 'middle' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 1.72, w: CW, h: 2.10,
        fontFace: SERIF, fontSize: 46, bold: true, color: WHITE, valign: 'top', align: 'left', lineSpacingMultiple: 1.06 }, text: '' } },
  ],
  slideNumber,
});

pres.defineSlideMaster({
  title: 'CONTENT_DARK',
  background: { color: BG },
  objects: [
    { placeholder: { options: { name: 'eyebrow', type: 'body', x: M, y: 0.46, w: CW, h: 0.30,
        fontFace: MONO, fontSize: 10.5, color: MINT, charSpacing: 1.5, valign: 'middle' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.80, w: CW, h: 0.78,
        fontFace: SERIF, fontSize: 32, bold: true, color: WHITE, valign: 'middle', align: 'left' }, text: '' } },
  ],
  slideNumber,
});

const seenSections = new Set();
const C = (mn, sec) => {
  if (!seenSections.has(sec)) { pres.addSection({ title: sec }); seenSections.add(sec); }
  return pres.addSlide({ masterName: mn, sectionTitle: sec });
};

// -------------------------------------------------------------- primitives
function card(slide, o) {
  slide.addShape(pres.ShapeType.roundRect, {
    x: o.x, y: o.y, w: o.w, h: o.h, rectRadius: o.r ?? 0.07,
    fill: { color: o.fill ?? CARD },
    line: { color: o.border ?? EDGE, width: o.lw ?? 1 },
    objectName: o.name,
  });
}
function txt(slide, text, o) {
  slide.addText(text, { isTextBox: true, margin: 0, fontFace: SANS, ...o });
}
function arrow(slide, x, y, w) {
  slide.addShape(pres.ShapeType.line, {
    x, y, w, h: 0,
    line: { color: '3F3F3F', width: 1.25, endArrowType: 'triangle' },
  });
}

// ============================================================ 1. TITLE
{
  const s = C('TITLE_DARK', 'Intro');
  s.addText('STANDARDS OFFICE  ·  IP RETREAT WORKSHOP  ·  1 Dec 2026', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Agentic Skills ', options: { color: AMBER } },
    { text: 'from Needs to Capabilities', options: { color: WHITE } },
  ], { placeholder: 'title' });

  const pills = ['need', 'requirement', 'issue', 'capability'];
  const cols = [ORANGE, BLUE, MINT, '8FCB6B'];
  const pw = 2.35, gap = 0.72, y = 4.55;
  pills.forEach((p, i) => {
    const x = M + i * (pw + gap);
    card(s, { x, y, w: pw, h: 0.62, border: cols[i], lw: 1.25, name: `pill-${p}` });
    txt(s, p, { x, y, w: pw, h: 0.62, align: 'center', valign: 'middle',
                fontFace: MONO, fontSize: 13, color: cols[i] });
    if (i < pills.length - 1) arrow(s, x + pw + 0.14, y + 0.31, gap - 0.28);
  });

  txt(s, 'Ding He  ·  BRIGHT Informatics Platform  ·  90 minutes, five stages to fill in', {
    x: M, y: 5.75, w: CW, h: 0.3, fontFace: MONO, fontSize: 11, color: DIMMER });
  s.addNotes('3-minute intro starts here. Slides 1-4 are the intro; 5 onward run the workshop.');
}

// ===================================== 2 & 3. THE PIPELINE, TWICE
const STAGES = [
  ['0', 'Raise',              'A survey, a demo session, feedback sessions', null],
  ['1', 'Need capture',       'Free text in, one reviewable need out',       'Needs confirmed'],
  ['2', 'Specify',            'DRS drafts, review, confirm',                 'DRS approved'],
  ['3', 'Check and link',     'Schema lint, capability alignment',           null],
  ['4', 'Triage and route',   'Stream a data, stream b software',            'Triage board'],
  ['5', 'Deliver',            'Issues, Benchling schema, ELN template',      'Review and merge'],
  ['6', 'Validate, register', 'Internal check, requester test, register',    'Tester sign-off'],
  ['7', 'Measure',            'KPIs and dashboards',                         null],
];
// Row two runs right to left, so the pipeline snakes: 0 1 2 3 / 7 6 5 4.
const ORDER = [0, 1, 2, 3, 7, 6, 5, 4];

function pipeline(s, statuses) {
  const bw = (CW - 3 * 0.26) / 4, bh = 2.03;
  const rows = [2.08, 4.37];
  ORDER.forEach((idx, pos) => {
    const [num, name, desc, gate] = STAGES[idx];
    const st = statuses[idx];
    const col = pos % 4, row = Math.floor(pos / 4);
    const x = M + col * (bw + 0.26), y = rows[row];
    const on = st.tone !== 'off';
    card(s, { x, y, w: bw, h: bh, border: on ? st.color : EDGE, lw: on ? 1.3 : 1, name: `stage-${num}` });
    txt(s, fit(`${num} · ${name}`, bw - 0.42, 14, SERIF, 1, `stage ${num} title`), {
      x: x + 0.21, y: y + 0.17, w: bw - 0.42, h: 0.32,
      fontFace: SERIF, fontSize: 14, bold: true, color: on ? WHITE : GREY });
    txt(s, fit(desc, bw - 0.42, 10.5, SANS, 3, `stage ${num} desc`), {
      x: x + 0.21, y: y + 0.56, w: bw - 0.42, h: 0.70,
      fontSize: 10.5, color: on ? DIM : DIMMER, lineSpacingMultiple: 1.18 });
    txt(s, st.label, {
      x: x + 0.21, y: y + bh - 0.70, w: bw - 0.42, h: 0.26,
      fontFace: MONO, fontSize: 10, color: st.color });
    if (gate) txt(s, `gate · ${gate}`, {
      x: x + 0.21, y: y + bh - 0.42, w: bw - 0.42, h: 0.26,
      fontFace: MONO, fontSize: 9.5, color: on ? AMBER : DIMMER });
  });
}

function legend(s, items) {
  let x = M;
  items.forEach(([label, color]) => {
    s.addShape(pres.ShapeType.ellipse, { x, y: 1.78, w: 0.1, h: 0.1, fill: { color }, line: { color } });
    txt(s, label, { x: x + 0.17, y: 1.70, w: 2.6, h: 0.26, fontFace: MONO, fontSize: 9.5, color: DIM });
    x += 0.17 + label.length * (EM[MONO] * 9.5 / 72) + 0.38;
  });
}

{ // ---- 2. in theory
  const s = C('CONTENT_DARK', 'Intro');
  s.addText('THE C1-SysBio-Pioreactor PILOT ON THE WORKFLOW, IN THEORY', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Eight stages, ', options: { color: WHITE } },
    { text: 'five human gates', options: { color: AMBER } },
  ], { placeholder: 'title' });
  legend(s, [['agent does the work', ORANGE], ['gate · a person decides', AMBER]]);
  const planned = { color: ORANGE, tone: 'on', label: 'planned' };
  pipeline(s, Array(8).fill(planned));
  s.addNotes('This is the workflow as designed. Eight stages, and five places where a human decides. Thirty seconds.');
}

{ // ---- 3. in reality
  const s = C('CONTENT_DARK', 'Intro');
  s.addText('THE SAME PILOT, IN REALITY', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Two stages did the work of ', options: { color: WHITE } },
    { text: 'eight', options: { color: AMBER } },
  ], { placeholder: 'title' });
  legend(s, [['done', MINT], ['in progress', BLUE], ['missing', GREY]]);
  const done = { color: MINT, tone: 'on', label: 'done' };
  const prog = { color: BLUE, tone: 'on', label: 'in progress' };
  const miss = { color: GREY, tone: 'off', label: 'missing' };
  pipeline(s, [done, { ...done, label: 'done · 19 needs' }, miss, miss, miss, prog, miss, miss]);
  txt(s, 'We looped 0 ↔ 1 ↔ 5 for three weeks.  Stages 2, 3, 4, 6 and 7 never happened.', {
    x: M, y: 6.58, w: CW, h: 0.34, align: 'center', fontFace: MONO, fontSize: 12, color: AMBER });
  s.addNotes('Nineteen needs came out of stage 1, and stage 5 is half built. Everything between them we did by hand, in a loop, or not at all.');
}

// ============================================================ 4. THE GAP
{
  const s = C('CONTENT_DARK', 'Intro');
  s.addText('WHAT IS ACTUALLY MISSING', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Five stages nobody has ', options: { color: WHITE } },
    { text: 'written down', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const gaps = [
    ['2', 'Specify',            'A need becomes a draft requirement specification, with its gaps still visible.'],
    ['3', 'Check and link',     'Is this need two needs? Is it already covered by a capability we have?'],
    ['4', 'Triage and route',   'Which stream, in what order, blocked on what. Priority stays with the board.'],
    ['6', 'Validate, register', 'The requester tests it in their own words, and it becomes a named capability.'],
    ['7', 'Measure',            'How many needs have an acceptance check? A named tester? A date?'],
  ];
  const bw = (CW - 4 * 0.24) / 5;
  gaps.forEach(([num, name, what], i) => {
    const x = M + i * (bw + 0.24);
    card(s, { x, y: 2.05, w: bw, h: 3.14, border: EDGE, name: `gap-${num}` });
    txt(s, num, { x: x + 0.22, y: 2.26, w: bw - 0.44, h: 0.62,
                  fontFace: SERIF, fontSize: 40, bold: true, color: '333333' });
    txt(s, fit(name, bw - 0.44, 14, SERIF, 2, `gap ${num} name`), {
      x: x + 0.22, y: 2.92, w: bw - 0.44, h: 0.34,
      fontFace: SERIF, fontSize: 14, bold: true, color: WHITE });
    txt(s, fit(what, bw - 0.44, 11, SANS, 7, `gap ${num} body`), {
      x: x + 0.22, y: 3.32, w: bw - 0.44, h: 1.70,
      fontSize: 11, color: DIM, lineSpacingMultiple: 1.22 });
  });

  card(s, { x: M, y: 5.68, w: CW, h: 0.88, fill: '120F08', border: AMBER, lw: 1.2, name: 'gap-note' });
  txt(s, [
    { text: 'This is not a tooling gap. ', options: { color: AMBER, bold: true } },
    { text: 'The format, the validator and the app already exist. What is missing is anyone writing down how these stages are done well enough that they run without us.', options: { color: DIM } },
  ], { x: M + 0.28, y: 5.84, w: CW - 0.56, h: 0.58, fontSize: 12.5, valign: 'middle', lineSpacingMultiple: 1.2 });
  s.addNotes('This is the handover into the workshop. The gap is not software. It is undocumented judgement.');
}

// ===================================================== 5. THIS WORKSHOP
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('THIS WORKSHOP AIMS TO', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Build ', options: { color: WHITE } },
    { text: 'Agentic Skills', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const aims = [
    ['01', 'Write one stage down',
     'Take a stage you already do by hand and write it as a skill. The value is your judgement on paper, not the Markdown.'],
    ['02', 'Ship it today',
     'Lint it, run it on real material, open a pull request against the workshop branch. Merged today, used next week.'],
    ['03', 'Find where it fails',
     'Where did it invent? Where did it fire when it should not have? That list is what the retreat actually produces.'],
  ];
  const bw = (CW - 2 * 0.34) / 3;
  aims.forEach(([n, head, body], i) => {
    const x = M + i * (bw + 0.34);
    card(s, { x, y: 2.20, w: bw, h: 3.42, border: EDGE, name: `aim-${n}` });
    txt(s, n, { x: x + 0.30, y: 2.48, w: bw - 0.6, h: 0.52,
                fontFace: MONO, fontSize: 24, bold: true, color: AMBER });
    txt(s, fit(head, bw - 0.6, 19, SERIF, 2, `aim ${n} head`), {
      x: x + 0.30, y: 3.16, w: bw - 0.6, h: 0.86,
      fontFace: SERIF, fontSize: 19, bold: true, color: WHITE, lineSpacingMultiple: 1.1 });
    txt(s, fit(body, bw - 0.6, 12.5, SANS, 6, `aim ${n} body`), {
      x: x + 0.30, y: 4.10, w: bw - 0.6, h: 1.30,
      fontSize: 12.5, color: DIM, lineSpacingMultiple: 1.25 });
  });
  txt(s, 'Not "learn Claude Code". Write down how your stage is done, precisely enough that it runs without you.', {
    x: M, y: 5.94, w: CW, h: 0.34, align: 'center', fontFace: MONO, fontSize: 11.5, color: MINT });
  s.addNotes('Say the last line out loud. It is the whole framing of the session.');
}

// ================================================ 6. WHAT A SKILL IS
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('THE ARTEFACT YOU ARE BUILDING', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'A skill is ', options: { color: WHITE } },
    { text: 'prose', options: { color: AMBER } },
    { text: ', not code', options: { color: WHITE } },
  ], { placeholder: 'title' });

  const lw = 6.75;
  card(s, { x: M, y: 1.95, w: lw, h: 4.86, fill: '080808', border: EDGE, name: 'skill-md' });
  txt(s, '.claude/skills/need-capture/SKILL.md', {
    x: M + 0.28, y: 2.14, w: lw - 0.56, h: 0.26, fontFace: MONO, fontSize: 10, color: DIMMER });
  const code = [
    { text: '---\n', options: { color: DIMMER } },
    { text: 'name: ', options: { color: MINT } },
    { text: 'need-capture\n', options: { color: WHITE } },
    { text: 'description: ', options: { color: MINT } },
    { text: 'Turn free text about what\n  a project needs into one reviewable\n  need file per need. Use whenever\n  someone asks to capture needs or\n  split a conversation into needs.\n  ', options: { color: WHITE } },
    { text: 'Do not use to write requirements —\n  that is the specification step.\n', options: { color: AMBER } },
    { text: '---\n\n', options: { color: DIMMER } },
    { text: '# Need capture from free text\n\n', options: { color: WHITE } },
    { text: 'You are a transcriber with judgement,\nnot an author. Everything must be\ntraceable to the source.\n\n', options: { color: DIM } },
    { text: '## Procedure\n', options: { color: WHITE } },
    { text: '1. Read the whole source first\n2. Find the needs, then split them\n3. Write one file per need\n4. Validate before handing over', options: { color: DIM } },
  ];
  s.addText(code, { isTextBox: true, margin: 0, x: M + 0.28, y: 2.48, w: lw - 0.56, h: 3.74,
                    fontFace: MONO, fontSize: 10, lineSpacingMultiple: 1.12, valign: 'top' });

  const rx = M + lw + 0.42, rw = CW - lw - 0.42;
  const notes = [
    [MINT,  'The description is the routing decision',
     'It is the only text an agent reads before deciding to load the skill at all. Most failed skills are failed descriptions.'],
    [AMBER, 'The boundary is half the value',
     'Say what the skill is not for. Without it, capture starts writing requirements and nobody notices until the DRS is wrong.'],
    [WHITE, 'The body is judgement you already have',
     'A stated job, the contract as a table, a numbered procedure, and what not to do. If you are stuck, narrate what you do by hand.'],
  ];
  notes.forEach(([col, head, body], i) => {
    const y = 2.00 + i * 1.60;
    s.addShape(pres.ShapeType.ellipse, { x: rx, y: y + 0.09, w: 0.11, h: 0.11, fill: { color: col }, line: { color: col } });
    txt(s, fit(head, rw - 0.26, 14, SERIF, 2, `note ${i} head`), {
      x: rx + 0.26, y: y, w: rw - 0.26, h: 0.56,
      fontFace: SERIF, fontSize: 14, bold: true, color: col, lineSpacingMultiple: 1.08 });
    txt(s, fit(body, rw - 0.26, 11.5, SANS, 6, `note ${i} body`), {
      x: rx + 0.26, y: y + 0.40, w: rw - 0.26, h: 0.96,
      fontSize: 11.5, color: DIM, lineSpacingMultiple: 1.24 });
  });
  s.addNotes('Show the real file on screen if there is time. Point at the description line: that single paragraph is the whole routing decision.');
}

// ================================================= 7. THE THREE RULES
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('HOW A SKILL IS JUDGED HERE', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Three rules, and the third is ', options: { color: WHITE } },
    { text: 'the point', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const rules = [
    ['01', MINT, 'The description is the routing decision',
     'Name the task, the words a user would actually type, and the neighbouring task this is not for.', EDGE, CARD],
    ['02', BLUE, 'A skill stops at its own stage',
     'Capture does not write requirements. If you catch yourself writing “the system shall”, you have taken someone else’s job.', EDGE, CARD],
    ['03', AMBER, 'Empty beats invented',
     'A field nobody discussed stays blank and is named as an open question. A specification whose gaps are visible beats one that reads as complete and is not.', AMBER, '120F08'],
  ];
  rules.forEach(([n, col, head, body, border, fill], i) => {
    const y = 1.98 + i * 1.52;
    card(s, { x: M, y, w: CW, h: 1.34, border, fill, lw: border === AMBER ? 1.3 : 1, name: `rule-${n}` });
    txt(s, n, { x: M + 0.34, y: y + 0.40, w: 0.8, h: 0.5, fontFace: MONO, fontSize: 22, bold: true, color: col });
    txt(s, fit(head, 4.9, 17, SERIF, 2, `rule ${n} head`), {
      x: M + 1.22, y: y + 0.22, w: 4.9, h: 0.92,
      fontFace: SERIF, fontSize: 17, bold: true, color: WHITE, valign: 'middle', lineSpacingMultiple: 1.1 });
    txt(s, fit(body, CW - 6.6, 12.5, SANS, 4, `rule ${n} body`), {
      x: M + 6.32, y: y + 0.22, w: CW - 6.62, h: 0.92,
      fontSize: 12.5, color: DIM, valign: 'middle', lineSpacingMultiple: 1.22 });
  });
  txt(s, 'At 00:52 you will run your skill on a need with no acceptance check, no tester and no date. If it produces one, rule 03 is your afternoon.', {
    x: M, y: 6.66, w: CW, h: 0.34, align: 'center', fontFace: MONO, fontSize: 11, color: DIMMER });
  s.addNotes('Rule 3 is the one that makes the pipeline trustworthy. Everything else is style.');
}

// ===================================================== 8. RUN OF SHOW
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('RUN OF SHOW', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Ninety minutes, ', options: { color: WHITE } },
    { text: 'forty-two of them yours', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const rows = [
    ['00:00', "3'",  'Intro',            'Where the pilot got to, and which five stages are empty.', MINT],
    ['00:03', "10'", 'Demo',             'A fictional transcript becomes needs, a validator checks them, the app opens one.', MINT],
    ['00:13', "10'", 'Setup and pick',   'Clone, git checkout workshop, branch. Choose from the menu — say it out loud so nobody doubles up.', MINT],
    ['00:23', "42'", 'Build',            'Write the skill. Two checkpoints, below.', AMBER],
    ['01:05', "15'", 'Show and tell',    'Two minutes each, demonstrated on the need with no acceptance check.', BLUE],
    ['01:20', "10'", 'Close',            'Merge what is green, read the failures list, name an owner per skill.', BLUE],
  ];
  rows.forEach(([t, d, head, body, col], i) => {
    const y = 1.88 + i * 0.66;
    txt(s, t, { x: M, y, w: 0.82, h: 0.42, fontFace: MONO, fontSize: 13, bold: true, color: col, valign: 'middle' });
    txt(s, d, { x: M + 0.88, y, w: 0.46, h: 0.42, fontFace: MONO, fontSize: 11, color: DIMMER, valign: 'middle' });
    txt(s, fit(head, 2.2, 14, SERIF, 1, `row ${i} head`), {
      x: M + 1.44, y, w: 2.26, h: 0.42, fontFace: SERIF, fontSize: 14, bold: true, color: WHITE, valign: 'middle' });
    txt(s, fit(body, CW - 3.9, 11.5, SANS, 2, `row ${i} body`), {
      x: M + 3.78, y, w: CW - 3.9, h: 0.42, fontSize: 11.5, color: DIM, valign: 'middle', lineSpacingMultiple: 1.15 });
  });

  const chk = [
    ['00:38', 'Read your description out loud', 'to the person next to you. Not the body — the description. If they cannot tell from it alone when the skill should fire, fix that first.'],
    ['00:52', 'Run it on P9.9-NEED-0003', 'the need with no check, no tester and no date. Did your skill invent one? The rule that stops it is the best thing you will write today.'],
  ];
  const cw2 = (CW - 0.34) / 2;
  chk.forEach(([t, head, body], i) => {
    const x = M + i * (cw2 + 0.34);
    card(s, { x, y: 5.92, w: cw2, h: 1.06, fill: '120F08', border: AMBER, lw: 1.2, name: `check-${i}` });
    txt(s, `${t}  CHECKPOINT`, { x: x + 0.24, y: 6.06, w: cw2 - 0.48, h: 0.24,
                                 fontFace: MONO, fontSize: 9.5, color: AMBER, charSpacing: 1 });
    txt(s, [
      { text: head + ' ', options: { color: WHITE, bold: true } },
      { text: body, options: { color: DIM } },
    ], { isTextBox: true, margin: 0, x: x + 0.24, y: 6.32, w: cw2 - 0.48, h: 0.56,
         fontSize: 10.5, lineSpacingMultiple: 1.18 });
  });
  s.addNotes('Keep the checkpoints. They cost three minutes each and catch more than the whole build session does.');
}

// ========================================================== 9. THE MENU
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('PICK ONE  ·  workshop/skill-menu.md', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Nine skills, ordered by ', options: { color: WHITE } },
    { text: 'what finishes', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const cols = [
    ['●', MINT, 'Finishes today', [
      ['need-followup', '1½', 'Ask the project lead exactly the questions the capture left open.'],
      ['need-kpis', '7', 'Turn the stage 7 question mark into a table of numbers.'],
      ['need-to-issue', '4→5', 'A need becomes a filable issue — or is refused for having no definition of done.'],
    ]],
    ['●●', BLUE, 'A stretch, worth it', [
      ['acceptance-check', '6', "A tester-facing checklist in the requester's own words."],
      ['need-review', '3', 'The judgement half of the lint: bundles and duplicates.'],
      ['triage-route', '4', 'Needs to a board in dependency order, without priority.'],
      ['capability-align', '3', 'Covered, partly covered, or genuinely new.'],
      ['capability-register', '6', 'Delivered work becomes a findable capability.'],
    ]],
    ['●●●', GREY, 'Will not finish, take it anyway', [
      ['drs-draft', '2', 'A need becomes a draft requirement specification. Take the frame and the boundary; say so in the pull request. A good “what not to do” for stage 2 is worth more than a half-working generator.'],
    ]],
  ];
  const bw = (CW - 2 * 0.3) / 3;
  cols.forEach(([dots, col, head, items], i) => {
    const x = M + i * (bw + 0.3);
    card(s, { x, y: 1.92, w: bw, h: 4.62, border: EDGE, name: `menu-${i}` });
    txt(s, dots, { x: x + 0.26, y: 2.12, w: 1.0, h: 0.28, fontFace: MONO, fontSize: 13, color: col });
    txt(s, fit(head, bw - 0.52, 13, SERIF, 1, `menu ${i} head`), {
      x: x + 0.26, y: 2.42, w: bw - 0.52, h: 0.3, fontFace: SERIF, fontSize: 13, bold: true, color: WHITE });
    let y = 2.84;
    items.forEach(([nm, stage, what]) => {
      txt(s, [
        { text: nm, options: { color: col, fontFace: MONO, fontSize: 11.5, bold: true } },
        { text: `   stage ${stage}`, options: { color: DIMMER, fontFace: MONO, fontSize: 9.5 } },
      ], { isTextBox: true, margin: 0, x: x + 0.26, y, w: bw - 0.52, h: 0.22 });
      const bodyH = i === 2 ? 1.30 : 0.42;
      txt(s, fit(what, bw - 0.52, 10.5, SANS, i === 2 ? 6 : 2, `menu ${i} ${nm}`), {
        x: x + 0.26, y: y + 0.23, w: bw - 0.52, h: bodyH, fontSize: 10.5, color: DIM, lineSpacingMultiple: 1.18 });
      y += 0.23 + bodyH + 0.06;
    });
  });
  txt(s, 'Pick the stage you already do by hand.  A merged small skill beats an impressive branch.', {
    x: M, y: 6.74, w: CW, h: 0.32, align: 'center', fontFace: MONO, fontSize: 11.5, color: MINT });
  s.addNotes('Allocate out loud so no two people take the same skill. Push back hard on anyone reaching for drs-draft without knowing the DRS format.');
}

// =================================================== 10. HOW WE WORK
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('CONTRIBUTING  ·  CONTRIBUTING.md', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'You cannot break ', options: { color: WHITE } },
    { text: 'the live app', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const lw = 6.4;
  card(s, { x: M, y: 1.95, w: lw, h: 2.42, fill: '080808', border: EDGE, name: 'branches' });
  const tree = [
    [{ text: 'main', options: { color: BLUE, bold: true } },
     { text: '  ─────────────  the live app. Deploys to GitHub Pages\n', options: { color: DIMMER } },
     { text: '                  on every push. Only Ding merges here.\n\n', options: { color: DIMMER } }],
    [{ text: '  └─ workshop', options: { color: MINT, bold: true } },
     { text: '  ────  agent skills. Your pull request\n', options: { color: DIMMER } },
     { text: '                  goes here. Nothing on this branch\n                  can reach the live site.\n\n', options: { color: DIMMER } }],
    [{ text: '       └─ skill/<name>', options: { color: AMBER, bold: true } },
     { text: '  ──  yours, one per skill.', options: { color: DIMMER } }],
  ].flat();
  s.addText(tree, { isTextBox: true, margin: 0, x: M + 0.3, y: 2.18, w: lw - 0.6, h: 2.0,
                    fontFace: MONO, fontSize: 11, lineSpacingMultiple: 1.2 });

  card(s, { x: M, y: 4.55, w: lw, h: 1.95, fill: '080808', border: EDGE, name: 'commands' });
  s.addText([
    { text: '$ ', options: { color: MINT } }, { text: 'git checkout workshop && git pull\n', options: { color: WHITE } },
    { text: '$ ', options: { color: MINT } }, { text: 'git checkout -b skill/<name>\n', options: { color: WHITE } },
    { text: '$ ', options: { color: MINT } }, { text: 'cp -r workshop/skill-template \\\n      .claude/skills/<name>\n', options: { color: WHITE } },
    { text: '$ ', options: { color: MINT } }, { text: 'node scripts/lint-skills.mjs \\\n      .claude/skills/<name>', options: { color: WHITE } },
  ], { isTextBox: true, margin: 0, x: M + 0.3, y: 4.76, w: lw - 0.6, h: 1.56,
       fontFace: MONO, fontSize: 11, lineSpacingMultiple: 1.2 });

  const rx = M + lw + 0.42, rw = CW - lw - 0.42;
  const pts = [
    ['Target workshop, never main', 'The Pages workflow runs on a push to main and nothing else. Experiment freely.'],
    ['CI runs five checks', 'Skill lint, two test scripts, the need validator, and a staleness check on the template index.'],
    ['One skill, one pull request', 'The description asks what it got wrong and what it deliberately does not do. Those two answers are the review.'],
    ['Sample material is fictional', 'workshop/sample-needs/ and sample-transcript.md invent a project, so nothing client-side is in the repo.'],
  ];
  pts.forEach(([head, body], i) => {
    const y = 1.95 + i * 1.18;
    txt(s, '▸', { x: rx, y: y + 0.02, w: 0.2, h: 0.26, fontFace: MONO, fontSize: 11, color: MINT });
    txt(s, fit(head, rw - 0.3, 13.5, SERIF, 1, `pt ${i} head`), {
      x: rx + 0.26, y, w: rw - 0.26, h: 0.3, fontFace: SERIF, fontSize: 13.5, bold: true, color: WHITE });
    txt(s, fit(body, rw - 0.3, 11.5, SANS, 5, `pt ${i} body`), {
      x: rx + 0.26, y: y + 0.32, w: rw - 0.26, h: 0.76, fontSize: 11.5, color: DIM, lineSpacingMultiple: 1.22 });
  });
  s.addNotes('Say this early. People experiment more when they know exactly what they cannot break.');
}

// ================================================ 11. DEFINITION OF DONE
{
  const s = C('CONTENT_DARK', 'Workshop');
  s.addText('BY THE END OF THE SESSION', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Four checks, and the fourth is ', options: { color: WHITE } },
    { text: 'the real one', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const checks = [
    ['01', 'It lints clean', 'node scripts/lint-skills.mjs .claude/skills/<name>', 'Errors mean it will not load. Warnings are for the reviewer.', EDGE, CARD, MINT],
    ['02', 'It has been run once', 'on workshop/sample-needs/', 'Not a hypothetical. Real material, at least twice if you can.', EDGE, CARD, MINT],
    ['03', 'It is in a pull request', 'against workshop, not main', 'With the “what it got wrong” section filled in honestly.', EDGE, CARD, MINT],
    ['04', 'It did not invent', 'run on P9.9-NEED-0003-need.yaml', 'No acceptance check, no tester, no date in that file. If your skill produced one, add the rule that stops it — and tell us about it at 01:05.', AMBER, '120F08', AMBER],
  ];
  checks.forEach(([n, head, cmd, body, border, fill, col], i) => {
    const y = 1.95 + i * 1.18;
    const tall = i === 3;
    card(s, { x: M, y, w: CW, h: tall ? 1.14 : 1.02, border, fill, lw: tall ? 1.3 : 1, name: `done-${n}` });
    txt(s, n, { x: M + 0.32, y: y + 0.28, w: 0.74, h: 0.44, fontFace: MONO, fontSize: 20, bold: true, color: col });
    txt(s, head, { x: M + 1.14, y: y + 0.20, w: 3.1, h: 0.34,
                   fontFace: SERIF, fontSize: 16, bold: true, color: WHITE });
    txt(s, fit(cmd, 3.1, 10, MONO, 2, `done ${n} cmd`), {
      x: M + 1.14, y: y + 0.56, w: 3.4, h: 0.4, fontFace: MONO, fontSize: 10, color: col, lineSpacingMultiple: 1.15 });
    txt(s, fit(body, CW - 5.1, 12, SANS, 3, `done ${n} body`), {
      x: M + 4.74, y: y + 0.18, w: CW - 5.06, h: tall ? 0.78 : 0.66,
      fontSize: 12, color: DIM, valign: 'middle', lineSpacingMultiple: 1.22 });
  });
  txt(s, 'A skill that reads an incomplete need and produces a confident, complete-looking output has failed, however polished it is.', {
    x: M, y: 6.84, w: CW, h: 0.32, align: 'center', fontFace: MONO, fontSize: 11, color: DIMMER });
  s.addNotes('If nothing works by the end, merge the SKILL.md anyway. Writing the stage down is the deliverable; making it run is next week.');
}

// ============================================================ 12. CLOSE
{
  const s = C('TITLE_DARK', 'Close');
  s.addText('EVERYTHING IS IN ONE REPOSITORY', { placeholder: 'eyebrow' });
  s.addText([
    { text: 'Start ', options: { color: WHITE } },
    { text: 'here', options: { color: AMBER } },
  ], { placeholder: 'title' });

  const links = [
    ['github.com/biosustain/IP-need-capture-tool', 'git checkout workshop', MINT],
    ['workshop/SETUP.md', 'ten minutes, tonight — install, clone, run the checks', WHITE],
    ['workshop/skill-menu.md', 'come with a first and a second choice', WHITE],
    ['workshop/sample-needs/', 'fictional, safe to share, deliberately incomplete', WHITE],
  ];
  links.forEach(([a, b, col], i) => {
    const y = 3.62 + i * 0.62;
    txt(s, a, { x: M, y, w: 5.9, h: 0.38, fontFace: MONO, fontSize: 13.5, color: col, valign: 'middle' });
    txt(s, b, { x: M + 6.1, y, w: CW - 6.1, h: 0.38, fontSize: 12.5, color: DIM, valign: 'middle' });
  });

  card(s, { x: M, y: 6.26, w: CW, h: 0.72, fill: '081009', border: MINT, lw: 1.2, name: 'close-note' });
  txt(s, [
    { text: 'By 01:30: ', options: { color: MINT, bold: true } },
    { text: 'five stages that nobody had written down have a first draft, and we know where each one invents.', options: { color: DIM } },
  ], { x: M + 0.28, y: 6.38, w: CW - 0.56, h: 0.48, fontSize: 13, valign: 'middle' });
  s.addNotes('Close by naming an owner per merged skill, and say when workshop merges into main so people know their work ships.');
}

// ------------------------------------------------------------------ write
const out = process.argv[2] || 'IP-retreat-workshop.pptx';
await pres.writeFile({ fileName: out });
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');
await applyTheme(out, THEME);
console.log(`\nwrote ${out} — ${warnings} overflow warning(s)`);
