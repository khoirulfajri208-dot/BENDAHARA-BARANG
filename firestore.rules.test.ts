import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces Eight Pillars security gates', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /khoirul\.fajri208@admin\.sd\.belajar\.id/);
  assert.match(rulesText, /isValidItem\(incoming\(\)\)/);
  assert.match(rulesText, /isValidTransaction\(incoming\(\)\)/);
  assert.match(rulesText, /isValidProcurement\(incoming\(\)\)/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly/);
  assert.match(rulesText, /existing\(\)\.status != 'selesai'/);
});
