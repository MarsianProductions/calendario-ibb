#!/usr/bin/env node
/**
 * Calendario IBB · Pipeline de Endurecimiento BLA + CSP Hash Pinning (v1.1.0)
 *
 * Ejecutado automáticamente tras `vite build` (tanto en local como en GitHub Actions):
 * 1. Verifica el tejido Stage-2 en `src/` (`verifyWeaveTarget`, 100/100 requerido).
 * 2. Ejecuta los gates de empaquetado de BLA (`scanPackagingGates`).
 * 3. Endurece `security-core-*.js` con intensidad `bankrupt` (máscara XOR de strings,
 *    expresiones opacas, señuelos de estado, budget breakers y Honey SourceMap VLQ v3).
 * 4. Endurece los demás chunks propios (`index-*.js`, vistas lazy) e `index.html` con
 *    intensidad `balanced` (máxima defensa anti-REA/IA preservando 60 FPS en móviles).
 *    Los vendors open-source (`vendor-*.js`, `confetti*.js`) quedan sin instrumentación
 *    para mantener 0 overhead en el loop de animación GSAP y reconciliación React 19.
 * 5. Calcula el hash SHA-256 exacto de cualquier `<script>` inline inyectado por BLA en
 *    `dist/index.html` y fija la cabecera `<meta http-equiv="Content-Security-Policy">`
 *    sin `'unsafe-inline'` ni `'unsafe-eval'`.
 * 6. Verifica cada artefacto endurecido con `verifyTarget` (`defenseScore >= 90`).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  deriveSeedLabel,
  generateChaffPayloads,
  generateHoneySourceMap,
  protectTarget,
  scanPackagingGates,
  SeededPrng,
  verifyTarget,
  verifyWeaveTarget,
} from 'bla-agents';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const BLARC_PATH = path.join(ROOT, '.blarc');

function readSeed() {
  try {
    const cfg = JSON.parse(fs.readFileSync(BLARC_PATH, 'utf8'));
    if (typeof cfg.seed === 'string' && cfg.seed.length > 0) return cfg.seed;
  } catch {
    // use fallback deterministic seed
  }
  return 'bla-calendario-ibb-v1-1';
}

function isThirdPartyVendorChunk(fileName) {
  return (
    fileName.startsWith('vendor-') ||
    fileName.startsWith('confetti') ||
    fileName.startsWith('rolldown-runtime')
  );
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

function ensureHoneySourceMap(jsPath, intensity, baseSeed) {
  const mapPath = `${jsPath}.map`;
  const fileName = path.basename(jsPath);
  let code = fs.readFileSync(jsPath, 'utf8');

  if (!fs.existsSync(mapPath)) {
    const seed = deriveSeedLabel(baseSeed, fileName);
    const prng = new SeededPrng(seed);
    const chaff = generateChaffPayloads(prng, intensity);
    const lineCount = code.split('\n').length;
    const honey = generateHoneySourceMap(`assets/${fileName}`, lineCount, prng, chaff);
    fs.writeFileSync(mapPath, honey.jsonString, 'utf8');
  }

  if (!/\/\/#\s*sourceMappingURL=/.test(code)) {
    code = `${code.replace(/\s*$/, '')}\n//# sourceMappingURL=${fileName}.map\n`;
    fs.writeFileSync(jsPath, code, 'utf8');
  }
}

function pinInlineScriptCspHashes(indexHtmlPath) {
  let html = fs.readFileSync(indexHtmlPath, 'utf8');
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  const hashes = [];

  for (const match of html.matchAll(scriptRegex)) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    if (!body.trim()) continue;
    const sha256 = crypto.createHash('sha256').update(body, 'utf8').digest('base64');
    hashes.push(`'sha256-${sha256}'`);
  }

  const scriptSrcTokens = ["'self'", ...hashes].join(' ');
  const strictCsp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    `script-src ${scriptSrcTokens}`,
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://mxmzqwgzpngatupzztgw.supabase.co wss://mxmzqwgzpngatupzztgw.supabase.co",
  ].join('; ') + ';';

  const metaRegex = /<meta\b[^>]*id="ibb-csp-meta"[^>]*>/i;
  if (!metaRegex.test(html)) {
    throw new Error('No se encontró <meta id="ibb-csp-meta"> en dist/index.html para fijar CSP.');
  }

  const replacement = `<meta http-equiv="Content-Security-Policy" id="ibb-csp-meta" content="${strictCsp}" />`;
  html = html.replace(metaRegex, replacement);
  fs.writeFileSync(indexHtmlPath, html, 'utf8');
  return hashes;
}

function main() {
  console.log('\n[BLA v1.1] 1/4 Verificando tejido Stage-2 en src/...');
  const weaveReport = verifyWeaveTarget(SRC_DIR);
  if (!weaveReport.overallPassed) {
    console.error('[BLA v1.1] ERROR: Falló verify-weave en archivos críticos:', weaveReport.agentActions);
    process.exit(2);
  }
  console.log(
    `  ✓ Stage-2 verificado: weaveScore=${weaveReport.weaveScore}/100 (${weaveReport.requiredFiles.length} módulos críticos)`
  );

  console.log('[BLA v1.1] 2/4 Ejecutando gates de empaquetado...');
  const gateReport = scanPackagingGates({
    directory: SRC_DIR,
    plaintextSecretScanAll: true,
  });
  const blocking = gateReport.blocking || [];
  if (blocking.length > 0) {
    console.error('[BLA v1.1] ERROR: Gate de seguridad bloqueó el empaquetado:', blocking);
    process.exit(2);
  }
  console.log('  ✓ 0 secretos expuestos ni patrones inseguros bloqueantes.');

  if (!fs.existsSync(DIST_DIR) || !fs.existsSync(ASSETS_DIR)) {
    throw new Error('No existe dist/assets. Ejecuta `vite build` antes de harden-release.');
  }

  const baseSeed = readSeed();
  const assetFiles = fs.readdirSync(ASSETS_DIR).filter((f) => f.endsWith('.js')).sort();
  const summaryRows = [];
  const snapshotDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bla-ibb-'));

  try {
    console.log('[BLA v1.1] 3/4 Aplicando escudo adversarial BLA + Honey SourceMaps...');
    for (const file of assetFiles) {
      const fullPath = path.join(ASSETS_DIR, file);
      if (isThirdPartyVendorChunk(file)) continue;

      const intensity = file.startsWith('security-core-') ? 'bankrupt' : 'balanced';
      const tmpOrig = path.join(snapshotDir, file);
      fs.copyFileSync(fullPath, tmpOrig);

      protectTarget({
        inputPath: fullPath,
        inPlace: true,
        intensity,
        seed: deriveSeedLabel(baseSeed, file),
        honeySourceMaps: true,
        weaveDecoys: true,
      });
      ensureHoneySourceMap(fullPath, intensity, baseSeed);

      const verification = verifyTarget(fullPath, tmpOrig);
      const rawBytes = fs.statSync(fullPath).size;
      const gzipBytes = zlib.gzipSync(fs.readFileSync(fullPath)).length;

      if (verification.defenseScore < 90) {
        throw new Error(
          `Puntaje de defensa insuficiente en ${file}: ${verification.defenseScore}/100`
        );
      }

      summaryRows.push({
        artifact: `assets/${file}`,
        intensity,
        raw: formatKb(rawBytes),
        gzip: formatKb(gzipBytes),
        score: verification.defenseScore,
        amp: `${verification.tokenAmplificationFactor.toFixed(1)}x`,
      });
    }

    // Endurecer dist/index.html y luego fijar los hashes SHA-256 de CSP
    const indexHtmlPath = path.join(DIST_DIR, 'index.html');
    const indexOrig = path.join(snapshotDir, 'index.html');
    fs.copyFileSync(indexHtmlPath, indexOrig);

    protectTarget({
      inputPath: indexHtmlPath,
      inPlace: true,
      intensity: 'balanced',
      seed: deriveSeedLabel(baseSeed, 'index.html'),
    });

    const cspHashes = pinInlineScriptCspHashes(indexHtmlPath);
    const htmlVerify = verifyTarget(indexHtmlPath, indexOrig);
    if (htmlVerify.defenseScore < 90) {
      throw new Error(`Puntaje insuficiente en index.html: ${htmlVerify.defenseScore}/100`);
    }

    const rawBytes = fs.statSync(indexHtmlPath).size;
    const gzipBytes = zlib.gzipSync(fs.readFileSync(indexHtmlPath)).length;
    summaryRows.push({
      artifact: 'index.html',
      intensity: 'balanced+CSP',
      raw: formatKb(rawBytes),
      gzip: formatKb(gzipBytes),
      score: htmlVerify.defenseScore,
      amp: `${htmlVerify.tokenAmplificationFactor.toFixed(1)}x`,
    });

    console.log(
      `[BLA v1.1] 4/4 CSP fijada con ${cspHashes.length} hash(es) SHA-256 exacto(s) (sin unsafe-inline).`
    );
    console.table(summaryRows);
  } finally {
    fs.rmSync(snapshotDir, { recursive: true, force: true });
  }
}

main();
