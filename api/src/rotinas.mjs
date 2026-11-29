// Rotinas que rodam dentro da API: monitor dos sites, cadeado, domínio, nota do Google e mensalidades.
import { connect } from "node:tls";
import { todos, rodar, evento } from "./db.mjs";

const MINUTO = 60e3;
const sqlData = (d) => d.toISOString().slice(0, 19).replace("T", " ");
const host = (url) => { try { return new URL(url).hostname; } catch { return null; } };

// ---------- Site no ar ----------

async function visita(url) {
  const inicio = Date.now();
  try {
    const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15e3), headers: { "User-Agent": process.env.MONITOR_USER_AGENT || "PortalMonitor/1.0" } });
    await r.body?.cancel();
    return { ok: r.status < 500, status: r.status, ms: Date.now() - inicio };
  } catch {
    return { ok: false, status: null, ms: null };
  }
}

export async function confereSites() {
  const sites = await todos("SELECT * FROM portal_websites WHERE url LIKE 'http%'");
  for (const s of sites) {
    let r = await visita(s.url);
    // Uma segunda tentativa antes de dar o site como fora do ar, para não alarmar à toa.
    if (!r.ok) r = await visita(s.url);
    const agora = sqlData(new Date());
    const estava = s.is_up;
    await rodar(
      `UPDATE portal_websites SET is_up = ?, status_code = ?, response_ms = ?, checked_at = ?,
         down_since = IF(? = 1, NULL, COALESCE(down_since, ?)), status = ? WHERE id = ?`,
      [r.ok ? 1 : 0, r.status, r.ms, agora, r.ok ? 1 : 0, agora, r.ok ? "Online" : "Fora do ar", s.id]);
    if (estava === 1 && !r.ok) await evento(s.company_id, "Site fora do ar", `${s.name} não respondeu. A equipe já foi avisada.`);
    if (estava === 0 && r.ok) await evento(s.company_id, "Site de volta", `${s.name} voltou a responder.`);
  }
}

// ---------- Cadeado (SSL) e domínio ----------

function validadeSsl(nome) {
  return new Promise((ok) => {
    const sock = connect({ host: nome, port: 443, servername: nome, timeout: 10e3 }, () => {
      const cert = sock.getPeerCertificate();
      sock.end();
      ok(cert?.valid_to ? new Date(cert.valid_to) : null);
    });
    sock.on("error", () => ok(null));
    sock.on("timeout", () => { sock.destroy(); ok(null); });
  });
}

// RDAP é o "whois" moderno: o registro.br responde os .br e o rdap.org encaminha os demais.
async function vencimentoDominio(nome) {
  const partes = nome.replace(/^www\./, "").split(".");
  const dominio = nome.endsWith(".br") ? partes.slice(-3).join(".") : partes.slice(-2).join(".");
  const base = dominio.endsWith(".br") ? "https://rdap.registro.br/domain/" : "https://rdap.org/domain/";
  try {
    const r = await fetch(base + dominio, { signal: AbortSignal.timeout(15e3), headers: { Accept: "application/rdap+json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const exp = (j.events || []).find((e) => e.eventAction === "expiration");
    return exp ? exp.eventDate.slice(0, 10) : null;
  } catch {
    return null;
  }
}

export async function confereValidades() {
  const sites = await todos("SELECT * FROM portal_websites WHERE url LIKE 'http%'");
  for (const s of sites) {
    const nome = host(s.url);
    if (!nome) continue;
    const ssl = s.url.startsWith("https") ? await validadeSsl(nome) : null;
    const dominio = await vencimentoDominio(nome);
    await rodar("UPDATE portal_websites SET ssl_expires_at = ?, domain_expires_at = COALESCE(?, domain_expires_at) WHERE id = ?",
      [ssl ? sqlData(ssl) : null, dominio, s.id]);
  }
}

// ---------- Nota de velocidade (PageSpeed do Google) ----------

export async function medeSite(s) {
  const params = new URLSearchParams({ url: s.url, strategy: "mobile", category: "performance", locale: "pt_BR" });
  if (process.env.PAGESPEED_KEY) params.set("key", process.env.PAGESPEED_KEY);
  try {
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`, { signal: AbortSignal.timeout(90e3) });
    if (!r.ok) {
      console.warn(`[pagespeed] ${s.url}: HTTP ${r.status}${r.status === 429 ? " (sem cota: defina PAGESPEED_KEY)" : ""}`);
      return false;
    }
    const j = await r.json();
    const nota = Math.round((j.lighthouseResult?.categories?.performance?.score ?? 0) * 100);
    await rodar("UPDATE portal_websites SET performance_score = ?, pagespeed_at = ? WHERE id = ?", [nota, sqlData(new Date()), s.id]);
    return true;
  } catch {
    return false;
  }
}

// ---------- Foto do site (Microlink: 50 capturas grátis por dia, sem chave) ----------

export async function fotografaSite(s) {
  const params = new URLSearchParams({
    url: s.url, screenshot: "true", meta: "false", force: "true",
    "viewport.width": "1280", "viewport.height": "800", "viewport.deviceScaleFactor": "1", "screenshot.type": "jpeg",
  });
  try {
    const r = await fetch(`https://api.microlink.io/?${params}`, { signal: AbortSignal.timeout(60e3) });
    const j = await r.json();
    const url = j?.data?.screenshot?.url;
    if (!url) {
      console.warn(`[foto] ${s.url}: ${j?.message || r.status}`);
      return false;
    }
    const img = await fetch(url, { signal: AbortSignal.timeout(30e3) });
    const dados = Buffer.from(await img.arrayBuffer()).toString("base64");
    await rodar("UPDATE portal_websites SET screenshot = ?, screenshot_at = ? WHERE id = ?",
      [`data:image/jpeg;base64,${dados}`, sqlData(new Date()), s.id]);
    return true;
  } catch (e) {
    console.warn(`[foto] ${s.url}: ${e.message}`);
    return false;
  }
}

async function medeSites() {
  // Uma vez por semana por site; sites novos entram na hora.
  const notas = await todos(
    "SELECT * FROM portal_websites WHERE url LIKE 'http%' AND (pagespeed_at IS NULL OR pagespeed_at < NOW() - INTERVAL 7 DAY) LIMIT 5");
  for (const s of notas) await medeSite(s);
  const fotos = await todos(
    "SELECT id, url FROM portal_websites WHERE url LIKE 'http%' AND (screenshot_at IS NULL OR screenshot_at < NOW() - INTERVAL 7 DAY) LIMIT 5");
  for (const s of fotos) await fotografaSite(s);
}

// ---------- Mensalidades ----------

const ANTECEDENCIA_DIAS = 10; // a fatura aparece no portal 10 dias antes de vencer

/** Vencimento da mensalidade do mês `ref` (AAAA-MM), com o dia limitado ao fim do mês. */
function vencimento(ref, dia) {
  const [a, m] = ref.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${ref}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

export async function geraMensalidades(hoje = new Date()) {
  const empresas = await todos(
    "SELECT * FROM portal_companies WHERE billing_active = 1 AND billing_day IS NOT NULL AND plan_value > 0");
  let criadas = 0;
  for (const c of empresas) {
    // Este mês e o próximo, para a fatura do mês seguinte já aparecer quando o vencimento é no começo do mês.
    for (const desloc of [0, 1]) {
      const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + desloc, 1));
      const ref = d.toISOString().slice(0, 7);
      const vence = vencimento(ref, c.billing_day);
      if (c.billing_start && vence < c.billing_start) continue;
      const faltam = (new Date(`${vence}T12:00:00Z`) - hoje) / 864e5;
      if (faltam > ANTECEDENCIA_DIAS || faltam < -3) continue;
      const r = await rodar(
        `INSERT IGNORE INTO portal_invoices (company_id, description, amount, due_date, status, ref_month)
         VALUES (?, ?, ?, ?, 'PENDING', ?)`,
        [c.id, `Mensalidade ${c.plan || ""} ${ref.slice(5)}/${ref.slice(0, 4)}`.replace(/\s+/g, " "), c.plan_value, vence, ref]);
      if (r.affectedRows) {
        criadas++;
        await evento(c.id, "Nova fatura disponível", `Mensalidade de ${ref.slice(5)}/${ref.slice(0, 4)}, vence em ${vence.split("-").reverse().join("/")}.`);
      }
    }
  }
  return criadas;
}

// ---------- Agenda ----------

function repete(nome, fn, intervalo, atraso = 0) {
  const roda = async () => {
    try { await fn(); } catch (e) { console.error(`[rotina ${nome}]`, e.message); }
  };
  setTimeout(() => { roda(); setInterval(roda, intervalo); }, atraso);
}

export function iniciaRotinas() {
  if (process.env.ROTINAS === "off") return console.log("Rotinas desligadas (ROTINAS=off).");
  repete("sites", confereSites, 5 * MINUTO, 20e3);
  repete("validades", confereValidades, 12 * 60 * MINUTO, 60e3);
  repete("nota e foto", medeSites, 60 * MINUTO, 2 * MINUTO);
  repete("mensalidades", geraMensalidades, 60 * MINUTO, 30e3);
}

