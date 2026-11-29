// CRM da prospecção: lê as conversas de uma caixa de WhatsApp no Chatwoot e monta um quadro de leads.
// Só faz GET no Chatwoot: não envia, não marca, não muda nada lá. O que a equipe muda no portal (etapa e
// anotação) fica na tabela portal_leads, por contato do Chatwoot.
//
// Variáveis de ambiente (veja api/.env.example): CHATWOOT_URL, CHATWOOT_TOKEN, CHATWOOT_CONTA (id da conta),
// CHATWOOT_CAIXA (id da caixa de entrada do WhatsApp) e, opcional, CHATWOOT_IGNORAR (ids de contatos que não
// são lead, separados por vírgula, por exemplo o seu próprio número).
//
// Atributos personalizados lidos do contato, se existirem: prospeccao_empresa, prospeccao_etapa,
// prospeccao_proposta, prospeccao_visitas, prospeccao_visita_em, prospeccao_enviada_em,
// prospeccao_retomadas e prospeccao_retomar.
import { todos, rodar } from "./db.mjs";

const URL_CW = (process.env.CHATWOOT_URL || "").replace(/\/+$/, "");
const TOKEN = process.env.CHATWOOT_TOKEN || "";
const CONTA = Number(process.env.CHATWOOT_CONTA || 0);
const CAIXA = Number(process.env.CHATWOOT_CAIXA || 0);
const IGNORAR = new Set((process.env.CHATWOOT_IGNORAR || "").split(",").map((n) => Number(n.trim())).filter(Boolean));
const API = `${URL_CW}/api/v1/accounts/${CONTA}`;

export const chatwootConfigurado = () => !!(URL_CW && TOKEN && CONTA && CAIXA);

/** Etapas do quadro, na ordem das colunas. As três primeiras saem sozinhas das conversas; as outras, só pela mão da equipe
 * (menos "perdido", que também vem da rotina quando ela encerra a conversa). */
export const ETAPAS = ["sem_resposta", "conversando", "viu_proposta", "negociando", "cliente", "perdido"];

async function ler(caminho) {
  const r = await fetch(API + caminho, { headers: { api_access_token: TOKEN, accept: "application/json" } });
  if (!r.ok) throw new Error(`Chatwoot ${caminho} -> ${r.status}`);
  return r.json();
}

const seg = (s) => (s ? new Date(Number(s) * 1000).toISOString() : null);
const real = (m) => (m.message_type === 0 || m.message_type === 1) && !m.private;

function textoCurto(m) {
  const anexos = (m.attachments || []).map((a) => (a.file_type === "audio" ? "🎤 áudio" : a.file_type === "image" ? "📷 imagem" : `📎 ${a.file_type}`));
  return [String(m.content || "").replace(/\s+/g, " ").trim(), ...anexos].filter(Boolean).join(" · ").slice(0, 240);
}

// Resumo das mensagens de cada conversa, refeito só quando a conversa teve atividade nova.
const cache = new Map(); // conversa -> { atividade, resumo }
let ultimaLista = { em: 0, dados: null, promessa: null };

async function resumoMensagens(c) {
  const guardado = cache.get(c.id);
  if (guardado && guardado.atividade === c.last_activity_at) return guardado.resumo;
  const msgs = ((await ler(`/conversations/${c.id}/messages`)).payload || []).filter(real).sort((a, b) => a.created_at - b.created_at);
  const delas = msgs.filter((m) => m.message_type === 0);
  const ultima = msgs.at(-1);
  const resumo = {
    mensagensDela: delas.length,
    mensagensNossas: msgs.length - delas.length,
    primeiraRespostaEm: seg(delas[0]?.created_at),
    ultimaDelaEm: seg(delas.at(-1)?.created_at),
    ultima: ultima ? { de: ultima.message_type === 0 ? "lead" : "equipe", em: seg(ultima.created_at), texto: textoCurto(ultima) } : null,
  };
  cache.set(c.id, { atividade: c.last_activity_at, resumo });
  return resumo;
}

/** Roda fn em cada item, no máximo n de cada vez (para não martelar o Chatwoot). */
async function emLotes(itens, n, fn) {
  const saida = new Array(itens.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, async () => {
    while (i < itens.length) { const k = i++; saida[k] = await fn(itens[k]); }
  }));
  return saida;
}

async function montaLista() {
  const conversas = [];
  for (let pagina = 1; pagina < 40; pagina++) {
    const j = await ler(`/conversations?status=all&assignee_type=all&inbox_id=${CAIXA}&page=${pagina}`);
    const lote = j.data?.payload || [];
    conversas.push(...lote);
    if (lote.length < 25) break;
  }
  const leads = conversas.filter((c) => !IGNORAR.has(c.meta?.sender?.id));
  const resumos = await emLotes(leads, 6, resumoMensagens);
  const marcas = new Map((await todos("SELECT * FROM portal_leads")).map((l) => [l.contact_id, l]));

  return leads.map((c, i) => {
    const contato = c.meta?.sender || {};
    const a = contato.custom_attributes || {};
    const r = resumos[i];
    const marca = marcas.get(contato.id);
    const visitas = Number(a.prospeccao_visitas || 0);
    const automatica = !r.mensagensDela ? "sem_resposta" : visitas > 0 ? "viu_proposta" : "conversando";
    const etapa = marca?.stage || (a.prospeccao_etapa === "encerrada" ? "perdido" : automatica);
    return {
      id: contato.id,
      conversa: c.id,
      empresa: a.prospeccao_empresa || contato.name || contato.phone_number || "Sem nome",
      telefone: contato.phone_number || null,
      prospeccao: !!a.prospeccao_empresa,
      etapa,
      etapaManual: !!marca?.stage,
      etapaChatwoot: a.prospeccao_etapa || null,
      nota: marca?.note || "",
      proposta: a.prospeccao_proposta || null,
      visitas,
      ultimaVisitaEm: seg(a.prospeccao_visita_em),
      aberturaEm: seg(a.prospeccao_enviada_em) || seg(c.created_at),
      retomadas: Number(a.prospeccao_retomadas || 0),
      retomadaGravada: a.prospeccao_retomar || null,
      naoLidas: c.unread_count || 0,
      ultimaAtividadeEm: seg(c.last_activity_at),
      // A vez é da equipe: a última mensagem foi do lead e a conversa não está fechada nem perdida.
      suaVez: r.ultima?.de === "lead" && !["cliente", "perdido"].includes(etapa),
      ...r,
      chatwoot: `${URL_CW}/app/accounts/${CONTA}/conversations/${c.id}`,
    };
  });
}

/** Lista de leads. Guarda o resultado por 15 segundos: várias abas abertas não multiplicam as chamadas ao Chatwoot. */
export async function listaLeads() {
  if (!chatwootConfigurado()) return { configurado: false, leads: [], lidoEm: null };
  const agora = Date.now();
  if (ultimaLista.dados && agora - ultimaLista.em < 15_000) return ultimaLista.dados;
  if (!ultimaLista.promessa) {
    ultimaLista.promessa = montaLista()
      .then((leads) => {
        ultimaLista = { em: Date.now(), dados: { configurado: true, leads, lidoEm: new Date().toISOString() }, promessa: null };
        return ultimaLista.dados;
      })
      .catch((e) => { ultimaLista.promessa = null; throw e; });
  }
  return ultimaLista.promessa;
}

/** A conversa inteira de um lead, para o painel lateral. */
export async function conversaLead(conversa) {
  if (!chatwootConfigurado()) return [];
  const msgs = ((await ler(`/conversations/${conversa}/messages`)).payload || []).filter(real).sort((a, b) => a.created_at - b.created_at);
  return msgs.map((m) => ({
    id: m.id,
    de: m.message_type === 0 ? "lead" : "equipe",
    em: seg(m.created_at),
    texto: m.content || "",
    anexos: (m.attachments || []).map((x) => ({ tipo: x.file_type, url: x.data_url || null })),
  }));
}

/** Etapa e anotação que a equipe muda no portal. etapa vazia devolve a etapa automática. */
export async function marcaLead(contato, { etapa, nota }) {
  const stage = etapa && ETAPAS.includes(etapa) ? etapa : null;
  await rodar(
    `INSERT INTO portal_leads (contact_id, stage, note) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE stage = VALUES(stage), note = VALUES(note), updated_at = CURRENT_TIMESTAMP`,
    [contato, stage, typeof nota === "string" ? nota.slice(0, 2000) : ""],
  );
  ultimaLista.em = 0; // a próxima leitura já mostra a mudança
}
