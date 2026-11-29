// Banco do portal: MySQL 8 ou MariaDB (DATABASE_URL). Todas as tabelas levam o prefixo
// portal_ para conviver com o que já existir no mesmo banco.
import mysql from "mysql2/promise";

if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL (mysql://usuario:senha@host:3306/banco)");

export const pool = mysql.createPool({
  uri: process.env.DATABASE_URL,
  connectionLimit: 5,
  dateStrings: true,
  timezone: "Z",
});

export const um = async (sql, p = []) => (await pool.query(sql, p))[0][0] ?? null;
export const todos = async (sql, p = []) => (await pool.query(sql, p))[0];
export const rodar = async (sql, p = []) => (await pool.query(sql, p))[0];

const tabelas = [
  `CREATE TABLE IF NOT EXISTS portal_config (
    k VARCHAR(64) PRIMARY KEY,
    v TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS portal_companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    cnpj VARCHAR(32),
    website VARCHAR(300),
    instagram VARCHAR(200),
    plan VARCHAR(100),
    plan_value DECIMAL(10,2),
    website_status VARCHAR(50),
    campaigns_status VARCHAR(50),
    onboarded TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  // role: 'equipe' é quem presta o serviço (vê /admin); 'admin' e 'member' são do cliente.
  `CREATE TABLE IF NOT EXISTS portal_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NULL,
    name VARCHAR(200),
    email VARCHAR(254) NOT NULL UNIQUE,
    phone VARCHAR(40),
    role VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'INVITED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS portal_invites (
    token_hash CHAR(64) PRIMARY KEY,
    user_id INT NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS portal_invoices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    description VARCHAR(300),
    amount DECIMAL(10,2) NOT NULL,
    due_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    pay_url VARCHAR(500),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS portal_websites (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    name VARCHAR(200) NOT NULL,
    url VARCHAR(300),
    status VARCHAR(30) NOT NULL DEFAULT 'Online',
    performance_score INT NULL,
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS portal_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    image_url VARCHAR(500),
    caption TEXT,
    scheduled_for DATETIME NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS portal_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    user_id INT NULL,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(30),
    priority VARCHAR(20),
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL
  )`,
  // Linha do tempo da página inicial do cliente.
  `CREATE TABLE IF NOT EXISTS portal_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE
  )`,
];

tabelas.push(
  // Histórico do que a equipe mudou em cada site ("trocamos o telefone em 12/11").
  `CREATE TABLE IF NOT EXISTS portal_site_updates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    website_id INT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES portal_companies(id) ON DELETE CASCADE,
    FOREIGN KEY (website_id) REFERENCES portal_websites(id) ON DELETE SET NULL
  )`,
  // CRM da prospecção: o que a equipe muda no quadro de leads, por contato do Chatwoot (veja leads.mjs).
  `CREATE TABLE IF NOT EXISTS portal_leads (
    contact_id INT PRIMARY KEY,
    stage VARCHAR(30) NULL,
    note TEXT,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS portal_ticket_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    user_id INT NULL,
    body TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES portal_tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL
  )`,
);

// Colunas que entraram depois da primeira versão; ALTER só quando faltam.
const colunas = {
  portal_companies: {
    whatsapp: "VARCHAR(40) NULL",
    billing_day: "TINYINT NULL",            // dia do vencimento da mensalidade
    billing_start: "DATE NULL",             // primeira mensalidade (o mês grátis fica antes)
    billing_active: "TINYINT NOT NULL DEFAULT 0",
  },
  portal_invoices: {
    ref_month: "CHAR(7) NULL",              // AAAA-MM das mensalidades geradas sozinhas
    paid_at: "DATETIME NULL",
    reported_at: "DATETIME NULL",           // cliente avisou que pagou
  },
  portal_websites: {
    is_up: "TINYINT NULL",
    status_code: "INT NULL",
    response_ms: "INT NULL",
    checked_at: "DATETIME NULL",
    down_since: "DATETIME NULL",
    ssl_expires_at: "DATETIME NULL",
    domain_expires_at: "DATE NULL",
    pagespeed_at: "DATETIME NULL",
    screenshot: "MEDIUMTEXT NULL",
    screenshot_at: "DATETIME NULL",
  },
  portal_posts: {
    feedback: "TEXT NULL",
    created_at: "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP",
  },
};

const indices = [
  ["portal_invoices", "uq_mensalidade", "UNIQUE (company_id, ref_month)"],
];

export async function preparaBanco() {
  for (const sql of tabelas) await pool.query(sql);
  const [existentes] = await pool.query(
    "SELECT TABLE_NAME t, COLUMN_NAME c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'portal\\_%'");
  const tem = new Set(existentes.map((r) => `${r.t}.${r.c}`));
  for (const [tabela, cols] of Object.entries(colunas)) {
    for (const [col, tipo] of Object.entries(cols)) {
      if (!tem.has(`${tabela}.${col}`)) await pool.query(`ALTER TABLE ${tabela} ADD COLUMN ${col} ${tipo}`);
    }
  }
  const [idx] = await pool.query(
    "SELECT DISTINCT INDEX_NAME n FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'portal\\_%'");
  const temIdx = new Set(idx.map((r) => r.n));
  for (const [tabela, nome, def] of indices) {
    if (!temIdx.has(nome)) await pool.query(`ALTER TABLE ${tabela} ADD CONSTRAINT ${nome} ${def}`);
  }
}

export async function evento(companyId, title, description = null) {
  await rodar("INSERT INTO portal_events (company_id, title, description) VALUES (?, ?, ?)", [companyId, title, description]);
}
