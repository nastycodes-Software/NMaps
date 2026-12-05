/** Self-check of the CSV import: node tests/csv.mjs (Node 22.18 or later) */
import assert from 'node:assert/strict';
import { coordinate, decode, isMatch, joinAddress, parseCsv } from '../web/src/lib/csv.ts';

assert.deepEqual(parseCsv('\uFEFFName;Ort\r\n"Müller; Söhne ""A""";"Zeile 1\nZeile 2"\r\n;\r\nB; Kiel '), [['Name', 'Ort'], ['Müller; Söhne "A"', 'Zeile 1\nZeile 2'], ['B', 'Kiel']]);
assert.deepEqual(parseCsv('"a;b;c",x\n1,2'), [['a;b;c', 'x'], ['1', '2']]);
assert.deepEqual(parseCsv('a\tb\n5" pipe\t'), [['a', 'b'], ['5" pipe', '']]);
assert.deepEqual(parseCsv(''), []);
assert.equal(decode(new Uint8Array([0x4d, 0xfc, 0x6c]).buffer), 'Mül');
assert.equal(decode(new TextEncoder().encode('Mül').buffer), 'Mül');
assert.equal(joinAddress(['Holm 3', '24937', 'Flensburg']), 'Holm 3, 24937 Flensburg');
assert.equal(joinAddress(['Holm 3, 24937 Flensburg', '']), 'Holm 3, 24937 Flensburg');
assert.equal(coordinate('54,32', 90), 54.32);
for (const text of ['', 'x', '91']) assert.equal(coordinate(text, 90), null);
assert.equal(isMatch('Großflecken 59, 24534 Neumünster', 'Neues Rathaus, Großflecken 59, 24534 Neumünster, Deutschland'), true);
assert.equal(isMatch('Rathausplatz 1, Neumünster', 'Rathausplatz 1, 66564 Ottweiler, Deutschland'), false);
assert.equal(isMatch('Rathausplatz 1, 24534 Neumünster', '24534 Neumünster, Deutschland'), false);
console.log('All checks passed.');
