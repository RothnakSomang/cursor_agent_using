#!/usr/bin/env node
/**
 * Convert HTML (file path or URL) to PDF using Puppeteer, then protect the PDF with a password using qpdf.
 *
 * Usage:
 *   node html2pdf-protect.js --input <path-or-url> --output <out.pdf> --password <pwd> [--owner <ownerPwd>] [--landscape] [--wait <ms>] [--format <A4|Letter|...>] [--margin "10mm"]
 */

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.input || !args.output || !args.password) {
    console.error('Missing required arguments.');
    console.error('Usage: node html2pdf-protect.js --input <path-or-url> --output <out.pdf> --password <pwd> [--owner <ownerPwd>] [--landscape] [--wait <ms>] [--format <A4|Letter|...>] [--margin "10mm"]');
    process.exit(1);
  }

  const puppeteer = require('puppeteer');

  const tempPdf = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'html2pdf-')), 'temp.pdf');

  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    headless: true
  });
  try {
    const page = await browser.newPage();
    const isUrl = /^https?:\/\//i.test(args.input);
    const resolvedPath = isUrl ? args.input : 'file://' + path.resolve(args.input);

    await page.goto(resolvedPath, { waitUntil: 'networkidle2' });
    if (args.wait) {
      await new Promise((resolve) => setTimeout(resolve, Number(args.wait)));
    }

    const pdfOptions = {
      path: tempPdf,
      format: args.format || 'A4',
      landscape: Boolean(args.landscape),
      margin: normalizeMargin(args.margin)
    };
    await page.pdf(pdfOptions);
  } finally {
    await browser.close();
  }

  // Protect with qpdf
  ensureCommandExists('qpdf');
  const ownerPwd = args.owner || args.password;
  const outDir = path.dirname(path.resolve(args.output));
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const qpdfArgs = [
    '--encrypt', args.password, ownerPwd, '256',
    '--print=none', '--modify=none', '--extract=n', '--annotate=n',
    '--', tempPdf, path.resolve(args.output)
  ];
  execFileSync('qpdf', qpdfArgs, { stdio: 'inherit' });

  // Clean up temp file
  try { fs.unlinkSync(tempPdf); } catch (_) {}

  console.log('Protected PDF written to', path.resolve(args.output));
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    if (key === 'landscape') { out.landscape = true; continue; }
    const val = argv[i + 1];
    if (val && !val.startsWith('--')) { out[key] = val; i++; }
    else { out[key] = true; }
  }
  return out;
}

function ensureCommandExists(cmd) {
  const which = require('node:child_process').spawnSync('bash', ['-lc', `command -v ${cmd}`]);
  if (which.status !== 0) {
    console.error(`Required command not found: ${cmd}`);
    process.exit(2);
  }
}

function normalizeMargin(margin) {
  if (!margin) return { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' };
  if (typeof margin === 'string') {
    return { top: margin, right: margin, bottom: margin, left: margin };
  }
  return margin;
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

