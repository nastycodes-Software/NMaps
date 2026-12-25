/** Text of a CSV file. Excel on Windows still writes the old Western encoding, which is never valid UTF-8 once it has umlauts. */
export function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Rows of a CSV file with commas, semicolons or tabs, whichever its first line has most of. Empty rows are left out. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const head = source.split(/\r?\n/, 1)[0]!.replace(/"[^"]*"/g, '');
  const delimiter = [';', ',', '\t'].reduce((best, candidate) => head.split(candidate).length > head.split(best).length ? candidate : best);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ''; };
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && cell.trim() === '') { quoted = true; cell = ''; }
    else if (char === delimiter) endCell();
    else if (char === '\n') endRow();
    else if (char !== '\r') cell += char;
  }
  endRow();
  return rows;
}

/** Street, postcode and city from their own columns as one address. */
export const joinAddress = (parts: string[]): string =>
  parts.filter(Boolean).reduce((address, part) => address === '' ? part : `${address}${/(^|, )\d{4,5}$/.test(address) ? ' ' : ', '}${part}`, '');

/** A coordinate, also with a decimal comma. Null if it is none. */
export function coordinate(text: string, limit: number): number | null {
  const value = Number(text.replace(',', '.'));
  return text !== '' && Math.abs(value) <= limit ? value : null;
}

/** Whether what the geocoder found is what was asked for. It guesses when it does not know an address. */
export function isMatch(address: string, found: string): boolean {
  const label = found.toLowerCase();
  const wanted = address.toLowerCase();
  const street = /\p{L}+/u.exec(wanted)?.[0].slice(0, 5) ?? '';
  const place = /\b\d{4,5}\b/.exec(wanted.replace(/^[^,]*,/, ''))?.[0] ?? wanted.split(',').at(-1)!.trim();
  return label.includes(street) && label.includes(place);
}

/** A long text in parts of at most `size` characters, cut between paragraphs, else lines, so that no entry is torn apart. */
export function portions(text: string, size: number): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    const head = rest.slice(0, size);
    const cut = [head.lastIndexOf('\n\n'), head.lastIndexOf('\n'), head.lastIndexOf(' ')].find((at) => at > size / 4) ?? size;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return rest ? [...parts, rest] : parts;
}
