// Senhas com scrypt, sessão em token assinado (HMAC-SHA256) e convites de uso único.
import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { um, rodar } from "./db.mjs";

const DURACAO_SESSAO = 60 * 60 * 24 * 30; // 30 dias
const DURACAO_CONVITE_DIAS = 7;

// A chave nasce na primeira subida e fica no banco: ninguém precisa criar nem copiar segredo.
let chave;
export async function carregaChave() {
  await rodar("INSERT IGNORE INTO portal_config (k, v) VALUES ('chave_sessao', ?)", [randomBytes(48).toString("hex")]);
  chave = (await um("SELECT v FROM portal_config WHERE k = 'chave_sessao'")).v;
}

const b64 = (b) => Buffer.from(b).toString("base64url");
const agoraSql = () => new Date().toISOString().slice(0, 19).replace("T", " ");

export function hashSenha(senha) {
  const sal = randomBytes(16);
  return `${sal.toString("hex")}:${scryptSync(senha, sal, 64).toString("hex")}`;
}

export function confereSenha(senha, guardado) {
  if (!guardado) return false;
  const [sal, hash] = guardado.split(":");
  const calculado = scryptSync(senha, Buffer.from(sal, "hex"), 64);
  return timingSafeEqual(calculado, Buffer.from(hash, "hex"));
}

export function criaSessao(userId) {
  const corpo = b64(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + DURACAO_SESSAO }));
  const assinatura = createHmac("sha256", chave).update(corpo).digest("base64url");
  return `${corpo}.${assinatura}`;
}

export async function leSessao(token) {
  if (!token || !token.includes(".")) return null;
  const [corpo, assinatura] = token.split(".");
  const esperado = createHmac("sha256", chave).update(corpo).digest("base64url");
  if (assinatura.length !== esperado.length || !timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperado))) return null;
  const dados = JSON.parse(Buffer.from(corpo, "base64url").toString());
  if (dados.exp < Date.now() / 1000) return null;
  return um("SELECT * FROM portal_users WHERE id = ? AND status = 'ACTIVE'", [dados.sub]);
}

const hashConvite = (t) => createHash("sha256").update(t).digest("hex");

export const urlPortal = () => (process.env.PORTAL_URL || "http://localhost:3000").split(",")[0].trim().replace(/\/$/, "");

/** Gera um link novo para o usuário e invalida os anteriores. */
export async function criaConvite(userId) {
  await rodar("DELETE FROM portal_invites WHERE user_id = ?", [userId]);
  const token = randomBytes(24).toString("base64url");
  const expira = new Date(Date.now() + DURACAO_CONVITE_DIAS * 864e5).toISOString().slice(0, 19).replace("T", " ");
  await rodar("INSERT INTO portal_invites (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [hashConvite(token), userId, expira]);
  return `${urlPortal()}/convite?token=${token}`;
}

export function leConvite(token) {
  if (!token) return null;
  return um(
    `SELECT i.token_hash, u.id AS user_id, u.email, u.name, c.name AS company_name
     FROM portal_invites i JOIN portal_users u ON u.id = i.user_id LEFT JOIN portal_companies c ON c.id = u.company_id
     WHERE i.token_hash = ? AND i.used_at IS NULL AND i.expires_at > ?`,
    [hashConvite(token), agoraSql()],
  );
}

export async function usaConvite(tokenHash) {
  await rodar("UPDATE portal_invites SET used_at = ? WHERE token_hash = ?", [agoraSql(), tokenHash]);
}

// Trava simples contra tentativa de senha: 10 erros em 15 minutos por e-mail ou IP.
const tentativas = new Map();
export function bloqueado(chaves) {
  const agora = Date.now();
  return chaves.some((k) => {
    const t = tentativas.get(k);
    return t && t.n >= 10 && agora - t.desde < 15 * 60e3;
  });
}
export function registraErro(chaves) {
  const agora = Date.now();
  for (const k of chaves) {
    const t = tentativas.get(k);
    if (!t || agora - t.desde > 15 * 60e3) tentativas.set(k, { n: 1, desde: agora });
    else t.n++;
  }
}
export function limpaErros(chaves) {
  for (const k of chaves) tentativas.delete(k);
}
