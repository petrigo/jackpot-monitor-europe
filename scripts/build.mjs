// Baut dist/jackpot-monitor-europe/ (+ .zip) zum Hochladen in den geschützten Bereich von alltagsapps24.
// Optional: JME_DATA_BASE=https://raw.githubusercontent.com/<KONTO>/jackpot-monitor-europe/main/public/data/ node scripts/build.mjs
import { cpSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const out = new URL('../dist/jackpot-monitor-europe/', import.meta.url);
rmSync(new URL('../dist/', import.meta.url), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(new URL('../public/', import.meta.url), out, { recursive: true });
if (process.env.JME_DATA_BASE) writeFileSync(new URL('config.js', out), `window.JME_DATA_BASE = ${JSON.stringify(process.env.JME_DATA_BASE)};\n`);
try { execSync('cd dist && zip -qr jackpot-monitor-europe.zip jackpot-monitor-europe', { stdio: 'inherit' }); console.log('dist/jackpot-monitor-europe.zip erstellt'); }
catch { console.log('zip nicht verfügbar, Ordner dist/jackpot-monitor-europe/ erstellt'); }
