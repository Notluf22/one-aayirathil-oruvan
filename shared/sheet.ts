// Spreadsheet <-> Question mapping, shared by Excel import (browser) and Google Sheet sync (server).
import type { Bank, OptionKey, Question } from './types.js';
import { BANKS, BANK_LABELS, OPTION_KEYS } from './types.js';

export const SHEET_COLUMNS = [
  'bank', 'order', 'label', 'question', 'question_ml', 'A', 'B', 'C', 'D', 'A_ml', 'B_ml', 'C_ml', 'D_ml',
  'answer', 'answer_text', 'host_notes', 'cue_notes', 'timer_sec', 'media_url', 'media_type',
];

export function questionToRow(q: Question): Record<string, string | number> {
  return {
    bank: q.bank, order: q.order, label: q.label, question: q.text, question_ml: q.textMl ?? '',
    A: q.options?.A ?? '', B: q.options?.B ?? '', C: q.options?.C ?? '', D: q.options?.D ?? '',
    A_ml: q.optionsMl?.A ?? '', B_ml: q.optionsMl?.B ?? '', C_ml: q.optionsMl?.C ?? '', D_ml: q.optionsMl?.D ?? '',
    answer: q.answer ?? '', answer_text: q.answerText ?? '', host_notes: q.hostNotes ?? '', cue_notes: q.cueNotes ?? '',
    timer_sec: q.timerSec, media_url: q.media?.url ?? '', media_type: q.media?.type ?? '',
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
  const hasOpts = OPTION_KEYS.every((k) => opts[k]);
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
