// Descarga el historico de Copilot usage metrics (API 2026-03-10), un dia a la vez.
// Requiere Node.js 18 o superior (usa fetch nativo). Sin dependencias.
//
// Uso (PowerShell):
//   $env:GH_TOKEN="ghp_..."; $env:SCOPE="org"; $env:NAME="mi-org"; node descargar-metricas-copilot.mjs
// Uso (bash):
//   GH_TOKEN=ghp_... SCOPE=org NAME=mi-org node descargar-metricas-copilot.mjs
//
// Variables opcionales:
//   SCOPE   = org | enterprise          (default: org)
//   REPORTS = lista separada por comas  (default: organization-1-day,users-1-day
//                                        o enterprise-1-day,users-1-day si SCOPE=enterprise)
//   FROM    = YYYY-MM-DD                (default: hoy - 365 dias)
//   TO      = YYYY-MM-DD                (default: ayer)
//   OUT     = carpeta de salida         (default: ./copilot-metrics)

import { mkdir, writeFile, stat, appendFile } from "node:fs/promises";
import { join } from "node:path";

const TOKEN = process.env.GH_TOKEN;
const SCOPE = (process.env.SCOPE || "org").toLowerCase();
const NAME = process.env.NAME;
const OUT = process.env.OUT || "./copilot-metrics";
const API = process.env.API_URL || "https://api.github.com"; // GHE.com: https://api.SUBDOMINIO.ghe.com

if (!TOKEN || !NAME) {
  console.error("Falta GH_TOKEN o NAME (nombre de la org o del enterprise).");
  process.exit(1);
}

const base = SCOPE === "enterprise"
  ? `${API}/enterprises/${NAME}/copilot/metrics/reports`
  : `${API}/orgs/${NAME}/copilot/metrics/reports`;

// Solo los dos reportes necesarios: totales diarios + detalle por desarrollador.
const defaultReports = SCOPE === "enterprise"
  ? ["enterprise-1-day", "users-1-day"]
  : ["organization-1-day", "users-1-day"];
const REPORTS = process.env.REPORTS ? process.env.REPORTS.split(",").map(s => s.trim()) : defaultReports;

const iso = d => d.toISOString().slice(0, 10);
const today = new Date(); today.setUTCHours(0, 0, 0, 0);
const FROM = process.env.FROM || iso(new Date(today.getTime() - 365 * 864e5));
const TO = process.env.TO || iso(new Date(today.getTime() - 864e5));

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2026-03-10",
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const exists = async p => { try { return (await stat(p)).size > 0; } catch { return false; } };

async function getJson(url, tries = 4) {
  for (let i = 1; i <= tries; i++) {
    const r = await fetch(url, { headers });
    if (r.status === 200) return { status: 200, body: await r.json() };
    if (r.status === 204 || r.status === 404) return { status: r.status };
    if ((r.status === 403 || r.status === 429 || r.status >= 500) && i < tries) {
      const reset = Number(r.headers.get("x-ratelimit-reset"));
      const wait = r.headers.get("x-ratelimit-remaining") === "0" && reset
        ? Math.max(reset * 1000 - Date.now(), 1000) : 2000 * i;
      console.warn(`  ${r.status}, reintento en ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    return { status: r.status, error: await r.text() };
  }
}

async function download(urls) {
  let text = "";
  for (const u of urls) {
    const r = await fetch(u); // URL firmada: no lleva Authorization
    if (!r.ok) throw new Error(`descarga ${r.status}`);
    const t = await r.text();
    text += t.endsWith("\n") || t === "" ? t : t + "\n";
  }
  return text;
}

const summary = { ok: 0, sinDatos: 0, saltados: 0, fallos: 0 };

for (const report of REPORTS) {
  const dir = join(OUT, report);
  await mkdir(dir, { recursive: true });
  console.log(`\n== ${report} (${FROM} a ${TO}) ==`);

  for (let d = new Date(FROM + "T00:00:00Z"); iso(d) <= TO; d = new Date(d.getTime() + 864e5)) {
    const day = iso(d);
    const file = join(dir, `${day}.ndjson`);
    if (await exists(file)) { summary.saltados++; continue; }

    const res = await getJson(`${base}/${report}?day=${day}`);
    if (res.status === 204 || res.status === 404) {
      summary.sinDatos++;
      console.log(`${day}  sin datos (${res.status})`);
    } else if (res.status !== 200) {
      summary.fallos++;
      console.log(`${day}  ERROR ${res.status}`);
      await appendFile(join(OUT, "fallos.txt"), `${report}\t${day}\t${res.status}\t${(res.error || "").slice(0, 200)}\n`);
      if (res.status === 401 || res.status === 403) {
        console.error("Token sin permisos, policy apagada o SSO sin autorizar. Revisa los pasos 1 a 3.");
        process.exit(2);
      }
    } else {
      try {
        const text = await download(res.body.download_links || []);
        await writeFile(file, text);
        summary.ok++;
        console.log(`${day}  ${text.split("\n").filter(Boolean).length} filas`);
      } catch (e) {
        summary.fallos++;
        await appendFile(join(OUT, "fallos.txt"), `${report}\t${day}\t${e.message}\n`);
      }
    }
    await sleep(300);
  }
}

console.log("\nResumen:", summary);
console.log(`Archivos en: ${OUT}`);
