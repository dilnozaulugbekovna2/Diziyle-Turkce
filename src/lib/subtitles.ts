import type { SubtitleSegment } from '../types';

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? Math.floor(seconds) : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatVttTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

export function tokenizeTurkish(text: string): string[] {
  return text.split(/(\s+)/).filter((part) => part.length > 0);
}

export function cleanWord(raw: string): string {
  return raw.replace(/^[^a-zA-ZçğıİöşüÇĞÖŞÜâîûÂÎÛ'-]+|[^a-zA-ZçğıİöşüÇĞÖŞÜâîûÂÎÛ'-]+$/g, '');
}

function parseTimestamp(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  const parts = normalized.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

export function parseSrtOrVtt(rawText: string): SubtitleSegment[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').replace(/^WEBVTT[^\n]*\n+/i, '').trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\n{2,}/);
  const segments: SubtitleSegment[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startStr, endStr] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const start = Math.max(0, Math.round(parseTimestamp(startStr) * 10) / 10);
    const end = Math.max(start + 1, Math.round(parseTimestamp(endStr) * 10) / 10);
    const textLines = lines.slice(timeLineIdx + 1);
    if (!textLines.length) continue;

    let tr = textLines[0];
    let uz = textLines.length > 1 ? textLines.slice(1).join(' ') : '';
    let speaker: string | undefined;

    const speakerMatch = tr.match(/^([^:]{1,24}):\s*(.+)$/);
    if (speakerMatch) {
      speaker = speakerMatch[1].trim();
      tr = speakerMatch[2].trim();
    }

    segments.push({
      id: `imp_${segments.length + 1}`,
      start,
      end,
      speaker,
      tr: tr.replace(/<[^>]+>/g, '').trim(),
      uz: uz.replace(/<[^>]+>/g, '').trim(),
    });
  }

  return segments;
}

export function exportToVtt(segments: SubtitleSegment[], includeUz = true): string {
  const header = 'WEBVTT\n\n';
  const body = segments
    .map((seg, idx) => {
      const trLine = seg.speaker ? `${seg.speaker}: ${seg.tr}` : seg.tr;
      const text = includeUz && seg.uz ? `${trLine}\n${seg.uz}` : trLine;
      return `${idx + 1}\n${formatVttTime(seg.start)} --> ${formatVttTime(seg.end)}\n${text}`;
    })
    .join('\n\n');
  return header + body + '\n';
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/vtt;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
