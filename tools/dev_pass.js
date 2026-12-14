#!/usr/bin/env node
/* Duck Dunk Diving - sets the dev add-on's passphrase. src/dev.js keeps only a salted hash of it (PBKDF2-SHA256, 300000
   rounds, of the passphrase in lower case without spaces or dashes), never the passphrase.

   node tools/dev_pass.js            a new random passphrase (12 letters and numbers, as xxxx-xxxx-xxxx): printed once, and
                                     not kept anywhere else. Send the output to a file you keep to a place only you read,
                                     for example: node tools/dev_pass.js > ~/dev_pass.txt
   node tools/dev_pass.js --stdin    hashes a passphrase of your own, read from standard input (so it stays out of the
                                     shell history): echo -n "my own long phrase" | node tools/dev_pass.js --stdin

   The page has the same maths in src/dev.js: a passphrase this script hashed unlocks it. Devices already unlocked stay
   unlocked (LOCK in the panel forgets one); a new passphrase is for the next ones. */
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');

const FILE = path.join(__dirname, '..', 'src', 'dev.js');
const src = fs.readFileSync(FILE, 'utf8');
const m = /const KEY = \{ iter: (\d+), salt: '[0-9a-f]*', hash: '[0-9a-f]*' \};/.exec(src);
if (!m) { console.error('no KEY line in src/dev.js'); process.exit(1); }
const iter = +m[1];
const norm = (s) => String(s).toLowerCase().replace(/[\s-]+/g, '');

let pass;
if (process.argv.includes('--stdin')) {
  pass = fs.readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  if (norm(pass).length < 10) { console.error('use at least 10 letters or numbers'); process.exit(1); }
} else {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';                     // no 0 o 1 l i: easy to type from a screen
  const word = () => Array.from({ length: 4 }, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
  pass = [word(), word(), word()].join('-');
}
const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.pbkdf2Sync(norm(pass), Buffer.from(salt, 'hex'), iter, 32, 'sha256').toString('hex');
fs.writeFileSync(FILE, src.replace(m[0], `const KEY = { iter: ${iter}, salt: '${salt}', hash: '${hash}' };`));
if (process.argv.includes('--stdin')) console.log('src/dev.js now takes that passphrase');
else console.log(pass);
