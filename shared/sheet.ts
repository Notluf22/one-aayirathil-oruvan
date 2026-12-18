// Spreadsheet <-> Question mapping, shared by Excel import (browser) and Google Sheet sync (server).
import type { Bank, OptionKey, Question } from './types.js';
import { BANKS, BANK_LABELS, OPTION_KEYS } from './types.js';

export const SHEET_COLUMNS = [
  'bank', 'order', 'label', 'question', 'question_ml', 'A', 'B', 'C', 'D', 'A_ml', 'B_ml', 'C_ml', 'D_ml',
  'answer', 'answer_text', 'host_notes', 'cue_notes', 'timer_sec', 'media_url', 'media_type', 'A_image', 'B_image', 'C_image', 'D_image',
];

export function questionToRow(q: Question): Record<string, string | number> {
  return {
    bank: q.bank, order: q.order, label: q.label, question: q.text, question_ml: q.textMl ?? '',
    A: q.options?.A ?? '', B: q.options?.B ?? '', C: q.options?.C ?? '', D: q.options?.D ?? '',
    A_ml: q.optionsMl?.A ?? '', B_ml: q.optionsMl?.B ?? '', C_ml: q.optionsMl?.C ?? '', D_ml: q.optionsMl?.D ?? '',
    answer: q.answer ?? '', answer_text: q.answerText ?? '', host_notes: q.hostNotes ?? '', cue_notes: q.cueNotes ?? '',
    timer_sec: q.timerSec, media_url: q.media?.url ?? '', media_type: q.media?.type ?? '',
    A_image: q.optionImages?.A ?? '', B_image: q.optionImages?.B ?? '', C_image: q.optionImages?.C ?? '', D_image: q.optionImages?.D ?? '',
  };
}

/** Google Drive share links → direct file links that <img>/<video>/<audio> can play. */
export function directMediaUrl(url: string): string {
  const m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : url;
}

function guessMediaType(url: string): 'image' | 'audio' | 'video' | null {
  const u = url.toLowerCase().split('?')[0];
  if (/\.(png|jpe?g|gif|webp|svg)$/.test(u)) return 'image';
  if (/\.(mp3|wav|m4a|aac|ogg)$/.test(u)) return 'audio';
  if (/\.(mp4|webm|mov|m4v)$/.test(u)) return 'video';
  return null;
}

/** Normalise header names so "Question (ML)", "question ml", "Question_ML" all match. */
function norm(k: string) {
  return k.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export function rowToQuestion(raw: Record<string, unknown>, i: number): Partial<Question> | null {
  const r: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) r[norm(k)] = String(v ?? '').trim();
  const g = (k: string) => r[norm(k)] ?? '';
  const text = g('question');
  if (!text) return null;
  const bankRaw = g('bank').toLowerCase();
  const bank = (BANKS.find((b) => b === bankRaw || BANK_LABELS[b].toLowerCase() === bankRaw) ?? 'reserve') as Bank;
  const opts = { A: g('A'), B: g('B'), C: g('C'), D: g('D') };
  const imgs: Partial<Record<OptionKey, string>> = {};
  OPTION_KEYS.forEach((k) => {
    const u = g(`${k}_image`);
    if (u) imgs[k] = directMediaUrl(u);
  });
  const hasOpts = OPTION_KEYS.every((k) => opts[k] || imgs[k]);
  const mediaUrl = g('media_url');
  const mediaType = (g('media_type').toLowerCase() || guessMediaType(mediaUrl) || 'image') as 'image' | 'audio' | 'video';
  return {
    id: `sheet-${bank}-${g('order') || i + 1}-${i}`,
    bank,
    order: Number(g('order')) || i + 1,
    label: g('label') || `Q${i + 1}`,
    text,
    textMl: g('question_ml') || undefined,
    options: hasOpts ? opts : undefined,
    optionImages: hasOpts && Object.keys(imgs).length ? imgs : undefined,
    optionsMl: hasOpts && g('A_ml') ? { A: g('A_ml'), B: g('B_ml'), C: g('C_ml'), D: g('D_ml') } : undefined,
    answer: (g('answer').toUpperCase().charAt(0) as OptionKey) || undefined,
    answerText: g('answer_text') || undefined,
    hostNotes: g('host_notes') || undefined,
    cueNotes: g('cue_notes') || undefined,
    timerSec: Number(g('timer_sec')) || 0,
    media: mediaUrl ? { type: mediaType, url: directMediaUrl(mediaUrl) } : undefined,
  };
}

/** Minimal RFC 4180 CSV parser (quoted fields, embedded commas/newlines). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  return body.filter((r) => r.some((x) => x.trim())).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

export function sheetCsvUrl(url: string, tab: string): string | null {
  const m = url.match(/\/spreadsheets\/d\/([\w-]+)/);
  if (!m) return null;
  return `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
}

// ---------------------------------------------------------------------------
// "Show sheet" mode: read the organisers' own run-sheet tabs as they are.
// Every cell is scanned. A cell whose lines contain A) / B) / C) / D) options is a
// multiple-choice question; in open-ended tabs (Buzzer) line 1 is the question and
// the following lines are the answer. Malayalam cells are skipped (screens are English).
// ---------------------------------------------------------------------------

export const SHOW_SHEET_TABS: { tab: string; bank: Bank; openEnded?: boolean }[] = [
  { tab: 'Round 1', bank: 'bomb' },
  { tab: 'Tiebraker1', bank: 'tiebreak' },
  { tab: 'Tiebraker2', bank: 'tiebreak' },
  { tab: 'Round 2', bank: 'lifeline' },
  { tab: 'Buzzer', bank: 'buzzer', openEnded: true },
  { tab: 'Questions', bank: 'reserve' },
];

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows;
}

const MALAYALAM = /[\u0D00-\u0D7F]/;
const OPTION_LINE = /^\s*\(?([A-Da-d])\s*[).:\-]\s*(.*)$/;
const ANSWER_LINE = /^\s*(?:correct\s*)?ans(?:wer)?\s*[:\-–]\s*(.+)$/i;

export function parseQuestionCell(cell: string, openEnded = false): Partial<Question> | null {
  const lines = cell.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const stemLines = lines.filter((l) => !OPTION_LINE.test(l) && !ANSWER_LINE.test(l));
  if (stemLines.length && MALAYALAM.test(stemLines[0]) && !/[a-z]{4}/i.test(stemLines[0])) return null;

  const opts: Partial<Record<OptionKey, string>> = {};
  let answer: OptionKey | undefined;
  let answerText: string | undefined;
  const stem: string[] = [];
  for (const l of lines) {
    const a = l.match(ANSWER_LINE);
    if (a) {
      const v = a[1].trim();
      const k = v.match(/^\(?([A-Da-d])\)?(?:[\s).:]|$)/);
      if (k) answer = k[1].toUpperCase() as OptionKey;
      else answerText = v;
      continue;
    }
    const m = l.match(OPTION_LINE);
    if (m && Object.keys(opts).length < 4 && (stem.length || Object.keys(opts).length)) {
      const k = m[1].toUpperCase() as OptionKey;
      let t = m[2].trim();
      if (/[*✓✔]\s*$|\(correct\)\s*$/i.test(t)) {
        answer = k;
        t = t.replace(/\s*([*✓✔]|\(correct\))\s*$/i, '');
      }
      opts[k] = t || k;
      continue;
    }
    if (Object.keys(opts).length === 0) stem.push(l);
  }
  const hasOpts = OPTION_KEYS.every((k) => opts[k] !== undefined);
  if (!stem.length) return null;
  if (hasOpts) {
    return { text: stem.join(' '), options: opts as Record<OptionKey, string>, answer, answerText };
  }
  if (!openEnded) return null;
  // open-ended: first line(s) up to the question mark are the question, the rest is the answer
  const qEnd = stem.findIndex((l) => /\?\s*$/.test(l));
  const qLines = qEnd >= 0 ? stem.slice(0, qEnd + 1) : stem.slice(0, 1);
  const rest = stem.slice(qLines.length).join(' / ');
  return { text: qLines.join(' '), answerText: answerText ?? (rest || undefined) };
}

/** Scan a whole tab (row by row, left to right) for questions. */
export function parseShowTab(csv: string, bank: Bank, openEnded = false): Partial<Question>[] {
  const out: (Partial<Question> & { team?: string })[] = [];
  const teamCols: Record<number, string> = {};
  for (const row of parseCsvRows(csv)) {
    row.forEach((c, i) => {
      const m = c.trim().match(/^team\s*(\d+)$/i);
      if (m) teamCols[i] = `Team ${m[1]}`;
    });
    for (const [col, cell] of row.entries()) {
      if (!cell || cell.length < 12) continue;
      const q = parseQuestionCell(cell, openEnded);
      if (!q) continue;
      // in open-ended tabs only treat cells that look like questions
      if (openEnded && !q.options && !/\?/.test(q.text ?? '')) continue;
      out.push({ ...q, team: teamCols[col] });
    }
  }
  const seen: Record<string, number> = {};
  return out.map(({ team, ...q }, i) => {
    const n = team ? (seen[team] = (seen[team] ?? 0) + 1) : 0;
    return {
      ...q,
      id: `sheet-${bank}-${i + 1}`,
      bank,
      order: i + 1,
      label: team ? `${team} • Q${n}` : bank === 'bomb' && i === 0 ? 'Mock' : `Q${bank === 'bomb' ? i : i + 1}`,
      timerSec: 0,
    };
  });
}

export function normText(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
