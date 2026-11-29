// API do portal do cliente. Sem framework: node:http, um roteador pequeno e MySQL.
import { createServer } from "node:http";
import { um, todos, rodar, preparaBanco, evento, pool } from "./db.mjs";
import {
  carregaChave, hashSenha, confereSenha, criaSessao, leSessao, criaConvite, leConvite, usaConvite,
  bloqueado, registraErro, limpaErros, urlPortal,
} from "./auth.mjs";
import { codigoPix, pixConfigurado } from "./pix.mjs";
import { listaLeads, conversaLead, marcaLead } from "./leads.mjs";
import { iniciaRotinas, geraMensalidades, medeSite, fotografaSite, confereSites, confereValidades } from "./rotinas.mjs";

const PORTA = Number(process.env.PORT || 3001);
const origens = (process.env.PORTAL_URL || "http://localhost:3000").split(",").map((o) => o.trim().replace(/\/$/, ""));

// Prefixo do identificador do Pix (aparece no extrato junto com o número da fatura).
const PREFIXO_PIX = (process.env.PIX_PREFIXO || "FAT").replace(/[^A-Za-z0-9]/g, "").slice(0, 10);

class Erro extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

const rotas = [];
const rota = (metodo, caminho, acesso, fn) => {
  const nomes = [];
  const re = new RegExp("^" + caminho.replace(/:(\w+)/g, (_, n) => (nomes.push(n), "(\\d+)")) + "$");
  rotas.push({ metodo, re, nomes, acesso, fn });
};

const texto = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const email = (v) => {
  const e = texto(v, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Erro(400, "E-mail inválido.");
  return e;
};
const numero = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const data = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
// Data de hoje em Brasília (UTC-3), para a fatura não virar "atrasada" às 21h da véspera.
const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const iso = (d) => (d ? `${String(d).replace(" ", "T")}Z` : null);
const usuario = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, status: u.status, companyId: u.company_id });

// ---------- Formatos de saída ----------

function statusFatura(f) {
  if (f.status === "PAID") return "PAID";
  if (f.reported_at) return "REVIEW";
  return f.due_date < hoje() ? "OVERDUE" : "PENDING";
}
const fatura = (f) => ({
  id: f.id, description: f.description, amount: Number(f.amount),
  // Meio-dia para o fuso do Brasil não jogar a data para o dia anterior.
  dueDate: `${f.due_date}T12:00:00`, status: statusFatura(f), payUrl: f.pay_url,
  paidAt: iso(f.paid_at), reportedAt: iso(f.reported_at), automatic: !!f.ref_month,
});

const site = (s, comFoto = false) => ({
  id: s.id, name: s.name, url: s.url, status: s.status, performanceScore: s.performance_score,
  isUp: s.is_up === null ? null : !!s.is_up, statusCode: s.status_code, responseMs: s.response_ms,
  checkedAt: iso(s.checked_at), downSince: iso(s.down_since),
  sslExpiresAt: iso(s.ssl_expires_at), domainExpiresAt: s.domain_expires_at, pagespeedAt: iso(s.pagespeed_at),
  ...(comFoto && { screenshot: s.screenshot }),
});

const atualizacao = (a) => ({ id: a.id, websiteId: a.website_id, title: a.title, description: a.description, date: iso(a.created_at) });

const post = (p) => ({
  id: p.id, imageUrl: p.image_url, caption: p.caption, status: p.status, feedback: p.feedback,
  scheduledFor: iso(p.scheduled_for),
});

const ticket = (t) => ({
  id: t.id, title: t.title, category: t.category, priority: t.priority, description: t.description, status: t.status,
  date: new Date(iso(t.created_at)).toLocaleDateString("pt-BR"), user: t.user_name || "—", company: t.company_name,
  companyId: t.company_id, comments: Number(t.comentarios || 0),
});

async function exigeSenha(senha) {
  if (typeof senha !== "string" || senha.length < 8) throw new Erro(400, "A senha precisa ter pelo menos 8 caracteres.");
}

// ---------- Acesso ----------

rota("GET", "/health", "publico", async () => {
  await pool.query("SELECT 1");
  return { ok: true };
});

rota("POST", "/auth/login", "publico", async ({ corpo, ip }) => {
  const e = texto(corpo.email, 254).toLowerCase();
  const chaves = [`ip:${ip}`, `email:${e}`];
  if (bloqueado(chaves)) throw new Erro(429, "Muitas tentativas. Espere 15 minutos.");
  const u = await um("SELECT * FROM portal_users WHERE email = ? AND status = 'ACTIVE'", [e]);
  if (!u || !confereSenha(String(corpo.password || ""), u.password_hash)) {
    registraErro(chaves);
    throw new Erro(401, "E-mail ou senha incorretos.");
  }
  limpaErros(chaves);
  return { token: criaSessao(u.id), user: usuario(u) };
});

rota("GET", "/auth/invite", "publico", async ({ query }) => {
  const c = await leConvite(query.get("token"));
  if (!c) throw new Erro(404, "Convite inválido ou vencido. Peça um novo para quem enviou.");
  return { email: c.email, name: c.name, companyName: c.company_name };
});

rota("POST", "/auth/invite/accept", "publico", async ({ corpo }) => {
  const c = await leConvite(corpo.token);
  if (!c) throw new Erro(404, "Convite inválido ou vencido. Peça um novo para quem enviou.");
  await exigeSenha(corpo.password);
  const nome = texto(corpo.name, 200) || c.name;
  await rodar("UPDATE portal_users SET name = ?, password_hash = ?, status = 'ACTIVE' WHERE id = ?", [nome, hashSenha(corpo.password), c.user_id]);
  await usaConvite(c.token_hash);
  const u = await um("SELECT * FROM portal_users WHERE id = ?", [c.user_id]);
  if (u.company_id) await evento(u.company_id, "Acesso ativado", `${nome || u.email} entrou no portal.`);
  return { token: criaSessao(u.id), user: usuario(u) };
});

rota("GET", "/me", "logado", async ({ u }) => {
  const empresa = u.company_id ? await um("SELECT * FROM portal_companies WHERE id = ?", [u.company_id]) : null;
  return { user: usuario(u), company: empresa && { id: empresa.id, name: empresa.name, plan: empresa.plan, onboarded: !!empresa.onboarded } };
});

rota("PATCH", "/me", "logado", async ({ u, corpo }) => {
  await rodar("UPDATE portal_users SET name = ?, phone = ? WHERE id = ?", [texto(corpo.name, 200) || u.name, texto(corpo.phone, 40) || null, u.id]);
  if (corpo.password) {
    if (!confereSenha(String(corpo.currentPassword || ""), u.password_hash)) throw new Erro(400, "A senha atual não confere.");
    await exigeSenha(corpo.password);
    await rodar("UPDATE portal_users SET password_hash = ? WHERE id = ?", [hashSenha(corpo.password), u.id]);
  }
  return usuario(await um("SELECT * FROM portal_users WHERE id = ?", [u.id]));
});

// ---------- Área do cliente ----------

rota("GET", "/dashboard/summary", "cliente", async ({ u }) => {
  const c = await um("SELECT * FROM portal_companies WHERE id = ?", [u.company_id]);
  const proxima = await um(
    "SELECT * FROM portal_invoices WHERE company_id = ? AND status <> 'PAID' ORDER BY due_date LIMIT 1", [u.company_id]);
  const abertos = await um("SELECT COUNT(*) AS n FROM portal_tickets WHERE company_id = ? AND status <> 'RESOLVED'", [u.company_id]);
  const postsPendentes = await um("SELECT COUNT(*) AS n FROM portal_posts WHERE company_id = ? AND status = 'PENDING_APPROVAL'", [u.company_id]);
  const sites = await todos("SELECT * FROM portal_websites WHERE company_id = ? ORDER BY id", [u.company_id]);
  const linha = await todos("SELECT id, title, description, created_at FROM portal_events WHERE company_id = ? ORDER BY id DESC LIMIT 8", [u.company_id]);
  const novidades = await todos("SELECT * FROM portal_site_updates WHERE company_id = ? ORDER BY id DESC LIMIT 3", [u.company_id]);
  const principal = sites[0];
  return {
    companyName: c.name,
    plan: c.plan,
    status: {
      website: principal ? (principal.is_up === 0 ? "Fora do ar" : principal.is_up ? "Online" : "Verificando") : c.website_status || "Em construção",
      campaigns: c.campaigns_status || "—",
      nextInvoice: proxima ? new Date(`${proxima.due_date}T12:00:00`).toLocaleDateString("pt-BR") : "—",
      invoiceStatus: proxima ? "PENDING" : "PAID",
    },
    site: principal ? site(principal, true) : null,
    invoice: proxima ? fatura(proxima) : null,
    pendingPosts: Number(postsPendentes.n),
    updates: novidades.map(atualizacao),
    timeline: linha.map((e) => ({ id: e.id, title: e.title, description: e.description, date: iso(e.created_at) })),
    alerts: Number(abertos.n),
  };
});

rota("GET", "/finance/invoices", "cliente", async ({ u }) =>
  (await todos("SELECT * FROM portal_invoices WHERE company_id = ? ORDER BY due_date DESC", [u.company_id])).map(fatura));

rota("GET", "/finance/subscription", "cliente", async ({ u }) => {
  const c = await um("SELECT plan, plan_value, billing_day FROM portal_companies WHERE id = ?", [u.company_id]);
  return {
    planName: c.plan, planValue: numero(c.plan_value), billingDay: c.billing_day,
    pixEnabled: pixConfigurado(),
  };
});

// Pix copia e cola da fatura, com o número dela no identificador para achar no extrato.
rota("GET", "/finance/invoices/:id/pix", "cliente", async ({ u, p }) => {
  const f = await um("SELECT * FROM portal_invoices WHERE id = ? AND company_id = ?", [p.id, u.company_id]);
  if (!f) throw new Erro(404, "Fatura não encontrada.");
  if (f.status === "PAID") throw new Erro(400, "Essa fatura já está paga.");
  const codigo = codigoPix(f.amount, `${PREFIXO_PIX}${f.id}`);
  if (!codigo) throw new Erro(404, "Pix ainda não configurado. Fale com a equipe pelo WhatsApp.");
  return { code: codigo, amount: Number(f.amount), name: process.env.PIX_NOME, key: process.env.PIX_CHAVE };
});

// O cliente avisa que pagou; a equipe confere no banco e confirma no /admin.
rota("POST", "/finance/invoices/:id/report", "cliente", async ({ u, p, corpo }) => {
  const f = await um("SELECT * FROM portal_invoices WHERE id = ? AND company_id = ?", [p.id, u.company_id]);
  if (!f) throw new Erro(404, "Fatura não encontrada.");
  if (f.status === "PAID") return fatura(f);
  await rodar("UPDATE portal_invoices SET reported_at = NOW() WHERE id = ?", [p.id]);
  const obs = texto(corpo.note, 500);
  await evento(u.company_id, "Pagamento informado", `R$ ${Number(f.amount).toFixed(2)} — aguardando a confirmação da equipe.${obs ? ` ${obs}` : ""}`);
  return fatura(await um("SELECT * FROM portal_invoices WHERE id = ?", [p.id]));
});

rota("GET", "/services", "cliente", async ({ u }) =>
  (await todos("SELECT * FROM portal_websites WHERE company_id = ? ORDER BY id", [u.company_id])).map((s) => site(s, true)));

rota("GET", "/services/updates", "cliente", async ({ u }) =>
  (await todos("SELECT * FROM portal_site_updates WHERE company_id = ? ORDER BY id DESC LIMIT 100", [u.company_id])).map(atualizacao));

rota("GET", "/services/posts", "cliente", async ({ u }) =>
  (await todos("SELECT * FROM portal_posts WHERE company_id = ? ORDER BY scheduled_for DESC, id DESC", [u.company_id])).map(post));

rota("POST", "/services/posts/:id/approve", "cliente", async ({ u, p }) => {
  const r = await rodar("UPDATE portal_posts SET status = 'APPROVED', feedback = NULL WHERE id = ? AND company_id = ? AND status <> 'PUBLISHED'", [p.id, u.company_id]);
  if (!r.affectedRows) throw new Erro(404, "Post não encontrado.");
  await evento(u.company_id, "Post aprovado", `${u.name || u.email} aprovou um post.`);
  return { ok: true };
});

rota("POST", "/services/posts/:id/changes", "cliente", async ({ u, p, corpo }) => {
  const pedido = texto(corpo.feedback, 2000);
  if (!pedido) throw new Erro(400, "Conte o que precisa mudar.");
  const r = await rodar("UPDATE portal_posts SET status = 'CHANGES_REQUESTED', feedback = ? WHERE id = ? AND company_id = ? AND status <> 'PUBLISHED'", [pedido, p.id, u.company_id]);
  if (!r.affectedRows) throw new Erro(404, "Post não encontrado.");
  await evento(u.company_id, "Ajuste pedido em post", pedido.slice(0, 120));
  return { ok: true };
});

// Os planos ficam no front, em config/marca.ts (o plano atual vem em /me).

rota("POST", "/onboarding/company", "cliente", async ({ u, corpo }) => {
  await rodar("UPDATE portal_companies SET name = COALESCE(NULLIF(?, ''), name), cnpj = ?, website = ?, instagram = ? WHERE id = ?",
    [texto(corpo.name, 200), texto(corpo.cnpj, 32) || null, texto(corpo.website) || null, texto(corpo.instagram, 200) || null, u.company_id]);
  return { ok: true };
});

rota("POST", "/onboarding/complete", "cliente", async ({ u }) => {
  await rodar("UPDATE portal_companies SET onboarded = 1 WHERE id = ?", [u.company_id]);
  await evento(u.company_id, "Cadastro concluído", "Dados da empresa enviados para a equipe.");
  return { ok: true };
});

const SQL_TICKETS = `SELECT t.*, u.name AS user_name, c.name AS company_name,
  (SELECT COUNT(*) FROM portal_ticket_comments k WHERE k.ticket_id = t.id) AS comentarios
  FROM portal_tickets t LEFT JOIN portal_users u ON u.id = t.user_id JOIN portal_companies c ON c.id = t.company_id`;

rota("GET", "/tickets", "cliente", async ({ u }) =>
  (await todos(`${SQL_TICKETS} WHERE t.company_id = ? ORDER BY t.id DESC`, [u.company_id])).map(ticket));

rota("POST", "/tickets", "cliente", async ({ u, corpo }) => {
  const titulo = texto(corpo.title, 200);
  if (!titulo) throw new Erro(400, "Dê um título para a solicitação.");
  const r = await rodar(
    "INSERT INTO portal_tickets (company_id, user_id, title, category, priority, description) VALUES (?, ?, ?, ?, ?, ?)",
    [u.company_id, u.id, titulo, texto(corpo.category, 30) || "SUPORTE", texto(corpo.priority, 20) || "MEDIUM", texto(corpo.description, 5000) || null]);
  await evento(u.company_id, "Solicitação aberta", titulo);
  return ticket(await um(`${SQL_TICKETS} WHERE t.id = ?`, [r.insertId]));
});

// Conversa da solicitação: o cliente vê as da empresa dele, a equipe vê todas.
async function ticketPermitido(u, id) {
  const t = await um("SELECT * FROM portal_tickets WHERE id = ?", [id]);
  if (!t || (u.role !== "equipe" && t.company_id !== u.company_id)) throw new Erro(404, "Solicitação não encontrada.");
  return t;
}

rota("GET", "/tickets/:id/comments", "logado", async ({ u, p }) => {
  await ticketPermitido(u, p.id);
  return (await todos(
    `SELECT k.*, us.name, us.email, us.role FROM portal_ticket_comments k LEFT JOIN portal_users us ON us.id = k.user_id
     WHERE k.ticket_id = ? ORDER BY k.id`, [p.id])).map((k) => ({
    id: k.id, body: k.body, date: iso(k.created_at), author: k.role === "equipe" ? "Equipe" : k.name || k.email || "—", daEquipe: k.role === "equipe",
  }));
});

rota("POST", "/tickets/:id/comments", "logado", async ({ u, p, corpo }) => {
  const t = await ticketPermitido(u, p.id);
  const msg = texto(corpo.body, 5000);
  if (!msg) throw new Erro(400, "Escreva a mensagem.");
  await rodar("INSERT INTO portal_ticket_comments (ticket_id, user_id, body) VALUES (?, ?, ?)", [p.id, u.id, msg]);
  if (u.role === "equipe") {
    if (t.status === "OPEN") await rodar("UPDATE portal_tickets SET status = 'IN_PROGRESS' WHERE id = ?", [p.id]);
    await evento(t.company_id, "A equipe respondeu", t.title);
  } else if (t.status === "RESOLVED") {
    await rodar("UPDATE portal_tickets SET status = 'OPEN' WHERE id = ?", [p.id]);
  }
  return { ok: true };
});

rota("GET", "/team", "cliente", async ({ u }) =>
  (await todos("SELECT * FROM portal_users WHERE company_id = ? ORDER BY id", [u.company_id])).map(usuario));

// O responsável pelo cliente convida a própria equipe; o link volta para ser mandado como quiser.
rota("POST", "/team/invite", "cliente", async ({ u, corpo }) => {
  if (u.role !== "admin") throw new Erro(403, "Só o responsável da conta pode convidar.");
  const novo = await criaUsuario(u.company_id, email(corpo.email), texto(corpo.name, 200), corpo.role === "admin" ? "admin" : "member");
  return { user: usuario(novo), inviteUrl: await criaConvite(novo.id) };
});

rota("DELETE", "/team/:id", "cliente", async ({ u, p }) => {
  if (u.role !== "admin") throw new Erro(403, "Só o responsável da conta pode remover.");
  if (p.id === u.id) throw new Erro(400, "Você não pode remover a si mesmo.");
  await rodar("DELETE FROM portal_users WHERE id = ? AND company_id = ?", [p.id, u.company_id]);
  return { ok: true };
});

async function criaUsuario(companyId, e, nome, papel) {
  const existe = await um("SELECT * FROM portal_users WHERE email = ?", [e]);
  if (existe) {
    if (existe.status === "ACTIVE") throw new Erro(409, "Esse e-mail já tem acesso ao portal.");
    if (existe.company_id !== companyId) throw new Erro(409, "Esse e-mail já foi convidado por outra empresa.");
    return existe;
  }
  const r = await rodar("INSERT INTO portal_users (company_id, name, email, role) VALUES (?, ?, ?, ?)", [companyId, nome || null, e, papel]);
  return um("SELECT * FROM portal_users WHERE id = ?", [r.insertId]);
}

// ---------- Administração (equipe) ----------

// Painel da equipe: dinheiro do mês, quem está atrasado, o que precisa de atenção.
rota("GET", "/admin/overview", "equipe", async () => {
  const mes = hoje().slice(0, 7);
  const mrr = await um("SELECT COALESCE(SUM(plan_value), 0) v, COUNT(*) n FROM portal_companies WHERE plan_value > 0");
  const recebido = await um("SELECT COALESCE(SUM(amount), 0) v FROM portal_invoices WHERE status = 'PAID' AND DATE_FORMAT(COALESCE(paid_at, due_date), '%Y-%m') = ?", [mes]);
  const emAberto = await um("SELECT COALESCE(SUM(amount), 0) v FROM portal_invoices WHERE status <> 'PAID'");
  const pendentes = await todos(
    `SELECT f.*, c.name AS company_name, c.whatsapp,
       (SELECT u.phone FROM portal_users u WHERE u.company_id = c.id AND u.role = 'admin' AND u.phone IS NOT NULL ORDER BY u.id LIMIT 1) AS phone,
       (SELECT u.name FROM portal_users u WHERE u.company_id = c.id AND u.role = 'admin' ORDER BY u.id LIMIT 1) AS contato
     FROM portal_invoices f JOIN portal_companies c ON c.id = f.company_id
     WHERE f.status <> 'PAID' AND (f.due_date < ? OR f.reported_at IS NOT NULL) ORDER BY f.due_date`, [hoje()]);
  const sitesFora = await todos(
    `SELECT w.*, c.name AS company_name FROM portal_websites w JOIN portal_companies c ON c.id = w.company_id WHERE w.is_up = 0`);
  const vencendo = await todos(
    `SELECT w.*, c.name AS company_name FROM portal_websites w JOIN portal_companies c ON c.id = w.company_id
     WHERE (w.ssl_expires_at IS NOT NULL AND w.ssl_expires_at < NOW() + INTERVAL 15 DAY)
        OR (w.domain_expires_at IS NOT NULL AND w.domain_expires_at < CURDATE() + INTERVAL 30 DAY)`);
  const tickets = await um("SELECT COUNT(*) n FROM portal_tickets WHERE status <> 'RESOLVED'");
  const posts = await um("SELECT COUNT(*) n FROM portal_posts WHERE status = 'CHANGES_REQUESTED'");
  const diasAtraso = (f) => Math.max(0, Math.floor((Date.now() - new Date(`${f.due_date}T12:00:00Z`)) / 864e5));
  return {
    mrr: Number(mrr.v), activeClients: Number(mrr.n), receivedThisMonth: Number(recebido.v), openAmount: Number(emAberto.v),
    openTickets: Number(tickets.n), postsWithChanges: Number(posts.n), pixEnabled: pixConfigurado(),
    pending: pendentes.map((f) => ({
      ...fatura(f), companyId: f.company_id, companyName: f.company_name, contact: f.contato,
      whatsapp: (f.whatsapp || f.phone || "").replace(/\D/g, "") || null, daysLate: diasAtraso(f),
    })),
    sitesDown: sitesFora.map((s) => ({ ...site(s), companyId: s.company_id, companyName: s.company_name })),
    expiring: vencendo.map((s) => ({ ...site(s), companyId: s.company_id, companyName: s.company_name })),
  };
});

// CRM da prospecção (leads do WhatsApp, lidos do Chatwoot).
rota("GET", "/admin/leads", "equipe", async () => listaLeads());
rota("GET", "/admin/leads/conversa/:id", "equipe", async ({ p }) => ({ mensagens: await conversaLead(p.id) }));
rota("PATCH", "/admin/leads/:id", "equipe", async ({ p, corpo }) => {
  await marcaLead(p.id, { etapa: texto(corpo.etapa, 30), nota: texto(corpo.nota, 2000) });
  return { ok: true };
});

rota("GET", "/admin/companies", "equipe", async () =>
  (await todos(
    `SELECT c.*,
       (SELECT COUNT(*) FROM portal_users u WHERE u.company_id = c.id AND u.status = 'ACTIVE') AS ativos,
       (SELECT COUNT(*) FROM portal_users u WHERE u.company_id = c.id AND u.status = 'INVITED') AS convidados,
       (SELECT COUNT(*) FROM portal_tickets t WHERE t.company_id = c.id AND t.status <> 'RESOLVED') AS abertos,
       (SELECT COUNT(*) FROM portal_invoices f WHERE f.company_id = c.id AND f.status <> 'PAID' AND f.due_date < CURDATE()) AS atrasadas,
       (SELECT MIN(w.is_up) FROM portal_websites w WHERE w.company_id = c.id) AS sites_ok
     FROM portal_companies c ORDER BY c.name`)).map((c) => ({
    id: c.id, name: c.name, plan: c.plan, planValue: numero(c.plan_value), websiteStatus: c.website_status,
    campaignsStatus: c.campaigns_status, activeUsers: Number(c.ativos), invitedUsers: Number(c.convidados), openTickets: Number(c.abertos),
    overdueInvoices: Number(c.atrasadas), sitesUp: c.sites_ok === null ? null : !!c.sites_ok, billingActive: !!c.billing_active,
  })));

// Cadastra o cliente e devolve o link de convite do responsável.
rota("POST", "/admin/companies", "equipe", async ({ corpo }) => {
  const nome = texto(corpo.name, 200);
  if (!nome) throw new Erro(400, "Informe o nome da empresa.");
  const e = email(corpo.email);
  if (await um("SELECT id FROM portal_users WHERE email = ?", [e])) throw new Erro(409, "Esse e-mail já está no portal.");
  const dia = numero(corpo.billingDay);
  const r = await rodar(
    `INSERT INTO portal_companies (name, plan, plan_value, website_status, whatsapp, billing_day, billing_start, billing_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [nome, texto(corpo.plan, 100) || null, numero(corpo.planValue), texto(corpo.websiteStatus, 50) || null,
      texto(corpo.whatsapp, 40) || null, dia >= 1 && dia <= 31 ? dia : null, data(corpo.billingStart), corpo.billingActive && dia ? 1 : 0]);
  const u = await criaUsuario(r.insertId, e, texto(corpo.contactName, 200), "admin");
  // O WhatsApp do cadastro já vira o telefone do responsável (aparece em Configurações).
  const whats = texto(corpo.whatsapp, 40);
  if (whats && !u.phone) await rodar("UPDATE portal_users SET phone = ? WHERE id = ?", [whats, u.id]);
  await evento(r.insertId, "Bem-vindo ao portal", "Conta criada no portal.");
  await geraMensalidades();
  return { companyId: r.insertId, inviteUrl: await criaConvite(u.id) };
});

rota("GET", "/admin/companies/:id", "equipe", async ({ p }) => {
  const c = await um("SELECT * FROM portal_companies WHERE id = ?", [p.id]);
  if (!c) throw new Erro(404, "Empresa não encontrada.");
  return {
    id: c.id, name: c.name, cnpj: c.cnpj, website: c.website, instagram: c.instagram, plan: c.plan, planValue: numero(c.plan_value),
    websiteStatus: c.website_status, campaignsStatus: c.campaigns_status, onboarded: !!c.onboarded,
    whatsapp: c.whatsapp, billingDay: c.billing_day, billingStart: c.billing_start, billingActive: !!c.billing_active,
    users: (await todos("SELECT * FROM portal_users WHERE company_id = ? ORDER BY id", [p.id])).map(usuario),
    invoices: (await todos("SELECT * FROM portal_invoices WHERE company_id = ? ORDER BY due_date DESC", [p.id])).map(fatura),
    websites: (await todos("SELECT * FROM portal_websites WHERE company_id = ? ORDER BY id", [p.id])).map((s) => site(s)),
    updates: (await todos("SELECT * FROM portal_site_updates WHERE company_id = ? ORDER BY id DESC LIMIT 50", [p.id])).map(atualizacao),
    posts: (await todos("SELECT * FROM portal_posts WHERE company_id = ? ORDER BY scheduled_for DESC, id DESC LIMIT 50", [p.id])).map(post),
  };
});

rota("PATCH", "/admin/companies/:id", "equipe", async ({ p, corpo }) => {
  const campos = {
    name: ["name", (v) => texto(v, 200) || null], plan: ["plan", (v) => texto(v, 100) || null], planValue: ["plan_value", numero],
    websiteStatus: ["website_status", (v) => texto(v, 50) || null], campaignsStatus: ["campaigns_status", (v) => texto(v, 50) || null],
    whatsapp: ["whatsapp", (v) => texto(v, 40) || null],
    billingDay: ["billing_day", (v) => { const d = numero(v); return d >= 1 && d <= 31 ? d : null; }],
    billingStart: ["billing_start", data], billingActive: ["billing_active", (v) => (v ? 1 : 0)],
  };
  for (const [k, [col, conv]] of Object.entries(campos)) {
    if (k in corpo) await rodar(`UPDATE portal_companies SET ${col} = ? WHERE id = ?`, [conv(corpo[k]), p.id]);
  }
  if ("billingActive" in corpo || "billingDay" in corpo || "planValue" in corpo) await geraMensalidades();
  return { ok: true };
});

rota("DELETE", "/admin/companies/:id", "equipe", async ({ p }) => {
  await rodar("DELETE FROM portal_companies WHERE id = ?", [p.id]);
  return { ok: true };
});

// Novo link para um e-mail da empresa: reenvia o convite pendente ou convida mais alguém.
rota("POST", "/admin/companies/:id/invite", "equipe", async ({ p, corpo }) => {
  const u = await criaUsuario(p.id, email(corpo.email), texto(corpo.name, 200), corpo.role === "member" ? "member" : "admin");
  return { inviteUrl: await criaConvite(u.id) };
});

rota("POST", "/admin/companies/:id/invoices", "equipe", async ({ p, corpo }) => {
  const valor = numero(corpo.amount);
  if (!valor || !data(corpo.dueDate)) throw new Erro(400, "Informe valor e vencimento.");
  await rodar("INSERT INTO portal_invoices (company_id, description, amount, due_date, status, pay_url, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [p.id, texto(corpo.description) || null, valor, corpo.dueDate, corpo.status === "PAID" ? "PAID" : "PENDING", texto(corpo.payUrl, 500) || null,
      corpo.status === "PAID" ? new Date() : null]);
  await evento(p.id, "Nova fatura disponível", `${texto(corpo.description) || "Fatura"} de R$ ${valor.toFixed(2)}.`);
  return { ok: true };
});

rota("PATCH", "/admin/invoices/:id", "equipe", async ({ p, corpo }) => {
  const f = await um("SELECT * FROM portal_invoices WHERE id = ?", [p.id]);
  if (!f) throw new Erro(404, "Fatura não encontrada.");
  if (corpo.status === "PAID" && f.status !== "PAID") {
    await rodar("UPDATE portal_invoices SET status = 'PAID', paid_at = NOW() WHERE id = ?", [p.id]);
    await evento(f.company_id, "Pagamento confirmado", `${f.description || "Fatura"} de R$ ${Number(f.amount).toFixed(2)}. Obrigado!`);
  } else if (corpo.status === "PENDING") {
    // Desfaz a baixa ou recusa o "já paguei" do cliente.
    await rodar("UPDATE portal_invoices SET status = 'PENDING', paid_at = NULL, reported_at = NULL WHERE id = ?", [p.id]);
  }
  if ("payUrl" in corpo) await rodar("UPDATE portal_invoices SET pay_url = ? WHERE id = ?", [texto(corpo.payUrl, 500) || null, p.id]);
  return { ok: true };
});

rota("DELETE", "/admin/invoices/:id", "equipe", async ({ p }) => {
  await rodar("DELETE FROM portal_invoices WHERE id = ?", [p.id]);
  return { ok: true };
});

rota("POST", "/admin/billing/run", "equipe", async () => ({ created: await geraMensalidades() }));

rota("POST", "/admin/companies/:id/websites", "equipe", async ({ p, corpo }) => {
  const nome = texto(corpo.name, 200);
  if (!nome) throw new Erro(400, "Informe o nome do site.");
  let url = texto(corpo.url);
  if (url && !/^https?:\/\//.test(url)) url = `https://${url}`;
  const r = await rodar("INSERT INTO portal_websites (company_id, name, url, status) VALUES (?, ?, ?, ?)",
    [p.id, nome, url || null, url ? "Verificando" : "Em construção"]);
  await evento(p.id, "Site vinculado", nome);
  // Confere na hora; a nota do Google demora até um minuto e roda em segundo plano.
  if (url) {
    await confereSites();
    confereValidades().catch(() => {});
    const novo = await um("SELECT * FROM portal_websites WHERE id = ?", [r.insertId]);
    fotografaSite(novo).then(() => medeSite(novo)).catch(() => {});
  }
  return { ok: true };
});

rota("POST", "/admin/websites/:id/check", "equipe", async ({ p }) => {
  const s = await um("SELECT * FROM portal_websites WHERE id = ?", [p.id]);
  if (!s?.url) throw new Erro(404, "Site sem endereço.");
  await confereSites();
  await confereValidades();
  const [foto, medido] = await Promise.all([fotografaSite(s), medeSite(s)]);
  return { ok: true, pagespeed: medido, screenshot: foto };
});

rota("DELETE", "/admin/websites/:id", "equipe", async ({ p }) => {
  await rodar("DELETE FROM portal_websites WHERE id = ?", [p.id]);
  return { ok: true };
});

rota("POST", "/admin/companies/:id/updates", "equipe", async ({ p, corpo }) => {
  const titulo = texto(corpo.title, 200);
  if (!titulo) throw new Erro(400, "Diga o que foi feito.");
  await rodar("INSERT INTO portal_site_updates (company_id, website_id, title, description) VALUES (?, ?, ?, ?)",
    [p.id, numero(corpo.websiteId), titulo, texto(corpo.description, 2000) || null]);
  await evento(p.id, "Site atualizado", titulo);
  return { ok: true };
});

rota("DELETE", "/admin/updates/:id", "equipe", async ({ p }) => {
  await rodar("DELETE FROM portal_site_updates WHERE id = ?", [p.id]);
  return { ok: true };
});

rota("POST", "/admin/companies/:id/posts", "equipe", async ({ p, corpo }) => {
  const imagem = texto(corpo.imageUrl, 500);
  if (!imagem || !/^https?:\/\//.test(imagem)) throw new Erro(400, "Cole o link da imagem do post.");
  // O horário chega como o de Brasília (datetime-local); o banco guarda em UTC.
  const local = typeof corpo.scheduledFor === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(corpo.scheduledFor) ? corpo.scheduledFor.slice(0, 16) : null;
  const quando = local ? new Date(`${local}:00-03:00`).toISOString().slice(0, 19).replace("T", " ") : null;
  await rodar("INSERT INTO portal_posts (company_id, image_url, caption, scheduled_for, status) VALUES (?, ?, ?, ?, 'PENDING_APPROVAL')",
    [p.id, imagem, texto(corpo.caption, 5000) || null, quando]);
  await evento(p.id, "Post para aprovar", "Tem conteúdo novo esperando a sua aprovação.");
  return { ok: true };
});

rota("PATCH", "/admin/posts/:id", "equipe", async ({ p, corpo }) => {
  const sets = [];
  const vals = [];
  if (["PENDING_APPROVAL", "APPROVED", "PUBLISHED"].includes(corpo.status)) { sets.push("status = ?"); vals.push(corpo.status); }
  if ("imageUrl" in corpo) { sets.push("image_url = ?"); vals.push(texto(corpo.imageUrl, 500)); }
  if ("caption" in corpo) { sets.push("caption = ?"); vals.push(texto(corpo.caption, 5000)); }
  if (corpo.status === "PENDING_APPROVAL") sets.push("feedback = NULL");
  if (!sets.length) throw new Erro(400, "Nada para mudar.");
  await rodar(`UPDATE portal_posts SET ${sets.join(", ")} WHERE id = ?`, [...vals, p.id]);
  return { ok: true };
});

rota("DELETE", "/admin/posts/:id", "equipe", async ({ p }) => {
  await rodar("DELETE FROM portal_posts WHERE id = ?", [p.id]);
  return { ok: true };
});

rota("GET", "/admin/tickets", "equipe", async () =>
  (await todos(`${SQL_TICKETS} ORDER BY t.status = 'RESOLVED', t.id DESC LIMIT 200`)).map(ticket));

rota("PATCH", "/admin/tickets/:id", "equipe", async ({ p, corpo }) => {
  if (!["OPEN", "IN_PROGRESS", "RESOLVED"].includes(corpo.status)) throw new Erro(400, "Status inválido.");
  const t = await um("SELECT * FROM portal_tickets WHERE id = ?", [p.id]);
  if (!t) throw new Erro(404, "Solicitação não encontrada.");
  await rodar("UPDATE portal_tickets SET status = ? WHERE id = ?", [corpo.status, p.id]);
  if (corpo.status === "RESOLVED") await evento(t.company_id, "Solicitação concluída", t.title);
  return { ok: true };
});

// ---------- Servidor ----------

function cors(req, res) {
  const origem = req.headers.origin;
  if (origem && origens.includes(origem)) {
    res.setHeader("Access-Control-Allow-Origin", origem);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "600");
  }
}

function leCorpo(req) {
  return new Promise((ok, falha) => {
    let tam = 0;
    const partes = [];
    req.on("data", (c) => {
      tam += c.length;
      if (tam > 100_000) { falha(new Erro(413, "Envio grande demais.")); req.destroy(); }
      else partes.push(c);
    });
    req.on("end", () => {
      if (!partes.length) return ok({});
      try { ok(JSON.parse(Buffer.concat(partes).toString())); } catch { falha(new Erro(400, "JSON inválido.")); }
    });
    req.on("error", falha);
  });
}

const servidor = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  const url = new URL(req.url, "http://x");
  const responde = (status, dados) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(dados));
  };
  try {
    let achada = null;
    let p = {};
    for (const r of rotas) {
      const m = r.metodo === req.method && url.pathname.match(r.re);
      if (m) { achada = r; r.nomes.forEach((n, i) => (p[n] = Number(m[i + 1]))); break; }
    }
    if (!achada) throw new Erro(404, "Rota não encontrada.");

    let u = null;
    if (achada.acesso !== "publico") {
      u = await leSessao((req.headers.authorization || "").replace(/^Bearer /, ""));
      if (!u) throw new Erro(401, "Sessão expirada. Entre de novo.");
      if (achada.acesso === "cliente" && !u.company_id) throw new Erro(403, "Esta área é dos clientes.");
      if (achada.acesso === "equipe" && u.role !== "equipe") throw new Erro(403, "Esta área é da equipe.");
    }
    const corpo = ["POST", "PATCH"].includes(req.method) ? await leCorpo(req) : {};
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    responde(200, await achada.fn({ u, p, corpo, query: url.searchParams, ip }));
  } catch (e) {
    if (e instanceof Erro) return responde(e.status, { error: e.message });
    console.error(req.method, url.pathname, e);
    responde(500, { error: "Erro interno. Tente de novo em instantes." });
  }
});

// A conta da equipe nasce como convite: o link sai no log do servidor e a senha é escolhida nele.
async function preparaAdmin() {
  const e = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!e) return console.warn("ADMIN_EMAIL vazio: nenhuma conta da equipe foi criada.");
  let u = await um("SELECT * FROM portal_users WHERE email = ?", [e]);
  if (!u) {
    const nome = (process.env.ADMIN_NOME || "Equipe").trim().slice(0, 200);
    const r = await rodar("INSERT INTO portal_users (company_id, name, email, role) VALUES (NULL, ?, ?, 'equipe')", [nome, e]);
    u = await um("SELECT * FROM portal_users WHERE id = ?", [r.insertId]);
  }
  if (u.status !== "ACTIVE") console.log(`\n>>> Ative a conta da equipe (${e}) em: ${await criaConvite(u.id)}\n`);
}

await preparaBanco();
await carregaChave();
await preparaAdmin();
iniciaRotinas();
servidor.listen(PORTA, () => console.log(`API do portal em :${PORTA} (portal: ${urlPortal()}${pixConfigurado() ? ", Pix ligado" : ""})`));
