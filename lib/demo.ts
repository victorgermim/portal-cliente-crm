// Modo demonstração (NEXT_PUBLIC_DEMO=1): um "servidor" falso dentro do navegador que responde às mesmas
// rotas da API (api/src/server.mjs) com dados fictícios. Serve para mostrar o painel do cliente e o CRM
// preenchidos sem banco, sem Chatwoot e sem Pix. As mudanças ficam só na memória e somem ao recarregar.
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { marca } from "@/config/marca"

const SENHA_DEMO = "demo1234"
export const CONTAS_DEMO = {
  cliente: { email: "cliente@exemplo.com", password: SENHA_DEMO },
  equipe: { email: "equipe@exemplo.com", password: SENHA_DEMO },
}

// ---------- Datas relativas a agora ----------

const DIA = 864e5
const isoEm = (dias: number, horas = 0) => new Date(Date.now() + dias * DIA + horas * 36e5).toISOString()
const diaEm = (dias: number) => new Date(Date.now() + dias * DIA).toISOString().slice(0, 10)
const hoje = () => new Date().toISOString().slice(0, 10)

// ---------- Imagens geradas na hora (SVG), para não depender de nada externo ----------

const svg = (conteudo: string, w: number, h: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${conteudo}</svg>`)}`

function imagemPost(titulo: string, cor1: string, cor2: string) {
  return svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cor1}"/><stop offset="1" stop-color="${cor2}"/></linearGradient></defs>
     <rect width="600" height="600" fill="url(#g)"/>
     <text x="300" y="290" text-anchor="middle" font-family="Arial" font-size="42" font-weight="700" fill="#fff">${titulo}</text>
     <text x="300" y="350" text-anchor="middle" font-family="Arial" font-size="22" fill="#ffffffcc">Post de exemplo</text>`,
    600, 600,
  )
}

function fotoSite(nome: string, cor: string) {
  return svg(
    `<rect width="1280" height="800" fill="#0f172a"/>
     <rect width="1280" height="72" fill="#111827"/>
     <circle cx="60" cy="36" r="18" fill="${cor}"/>
     <rect x="900" y="24" width="90" height="24" rx="6" fill="#334155"/><rect x="1010" y="24" width="90" height="24" rx="6" fill="#334155"/>
     <rect x="1120" y="20" width="120" height="32" rx="8" fill="${cor}"/>
     <text x="96" y="46" font-family="Arial" font-size="26" font-weight="700" fill="#fff">${nome}</text>
     <text x="80" y="300" font-family="Arial" font-size="64" font-weight="700" fill="#fff">Bem-vindo à ${nome}</text>
     <text x="80" y="360" font-family="Arial" font-size="28" fill="#94a3b8">Página de exemplo gerada pelo modo demonstração</text>
     <rect x="80" y="410" width="240" height="60" rx="12" fill="${cor}"/>
     <rect x="80" y="540" width="350" height="200" rx="16" fill="#1e293b"/><rect x="465" y="540" width="350" height="200" rx="16" fill="#1e293b"/><rect x="850" y="540" width="350" height="200" rx="16" fill="#1e293b"/>`,
    1280, 800,
  )
}

// ---------- Tipos internos ----------

type Papel = "equipe" | "admin" | "member"
type Usuario = { id: number; name: string | null; email: string; phone: string | null; role: Papel; status: string; companyId: number | null }
type Empresa = {
  id: number; name: string; cnpj: string | null; website: string | null; instagram: string | null; plan: string | null
  planValue: number | null; websiteStatus: string | null; campaignsStatus: string | null; onboarded: boolean
  whatsapp: string | null; billingDay: number | null; billingStart: string | null; billingActive: boolean
}
type Fatura = {
  id: number; companyId: number; description: string | null; amount: number; dueDate: string; pago: boolean
  payUrl: string | null; paidAt: string | null; reportedAt: string | null; automatic: boolean
}
type Site = {
  id: number; companyId: number; name: string; url: string | null; status: string; performanceScore: number | null
  isUp: boolean | null; statusCode: number | null; responseMs: number | null; checkedAt: string | null; downSince: string | null
  sslExpiresAt: string | null; domainExpiresAt: string | null; pagespeedAt: string | null; screenshot: string | null
}
type Atualizacao = { id: number; companyId: number; websiteId: number | null; title: string; description: string | null; date: string }
type Post = { id: number; companyId: number; imageUrl: string; caption: string | null; status: string; feedback: string | null; scheduledFor: string | null }
type Ticket = { id: number; companyId: number; userId: number | null; title: string; category: string; priority: string; description: string | null; status: string; criado: string }
type Comentario = { id: number; ticketId: number; userId: number; body: string; date: string }
type Evento = { id: number; companyId: number; title: string; description: string | null; date: string }

type Etapa = "sem_resposta" | "conversando" | "viu_proposta" | "negociando" | "cliente" | "perdido"
type MsgLead = { id: number; de: "lead" | "equipe"; em: string; texto: string; anexos: { tipo: string; url: string | null }[] }
type Lead = {
  id: number; conversa: number; empresa: string; telefone: string; prospeccao: boolean; visitas: number
  ultimaVisitaEm: string | null; aberturaEm: string; proposta: string | null; retomadas: number; naoLidas: number
  etapaManual: Etapa | null; etapaChatwoot: string | null; nota: string; mensagens: MsgLead[]
}

// ---------- Dados fictícios ----------

function criaBase() {
  let seq = 1000
  const id = () => ++seq

  const empresas: Empresa[] = [
    { id: 1, name: "Padaria Exemplo", cnpj: "00.000.000/0001-00", website: "https://padaria.exemplo.com", instagram: "@padaria.exemplo",
      plan: "Profissional", planValue: 299, websiteStatus: null, campaignsStatus: "2 ativas", onboarded: true,
      whatsapp: "11900000001", billingDay: 10, billingStart: null, billingActive: true },
    { id: 2, name: "Clínica Sorriso Exemplo", cnpj: null, website: "https://clinica.exemplo.com", instagram: "@clinica.exemplo",
      plan: "Básico", planValue: 99, websiteStatus: null, campaignsStatus: null, onboarded: true,
      whatsapp: "11900000002", billingDay: 5, billingStart: null, billingActive: true },
    { id: 3, name: "Oficina Modelo", cnpj: null, website: null, instagram: null,
      plan: "Profissional", planValue: 299, websiteStatus: "Em construção", campaignsStatus: null, onboarded: false,
      whatsapp: "11900000003", billingDay: 20, billingStart: diaEm(25), billingActive: true },
    { id: 4, name: "Estúdio Fictício de Pilates", cnpj: null, website: "https://pilates.exemplo.com", instagram: null,
      plan: "Básico", planValue: 99, websiteStatus: null, campaignsStatus: null, onboarded: true,
      whatsapp: "11900000004", billingDay: 15, billingStart: null, billingActive: false },
  ]

  const usuarios: Usuario[] = [
    { id: 1, name: "Ana Exemplo", email: CONTAS_DEMO.cliente.email, phone: "(11) 90000-0001", role: "admin", status: "ACTIVE", companyId: 1 },
    { id: 2, name: "Bruno Teste", email: "bruno@exemplo.com", phone: null, role: "member", status: "ACTIVE", companyId: 1 },
    { id: 3, name: "Carla Modelo", email: "carla@exemplo.com", phone: null, role: "member", status: "INVITED", companyId: 1 },
    { id: 4, name: "Dra. Fulana Exemplo", email: "clinica@exemplo.com", phone: "(11) 90000-0002", role: "admin", status: "ACTIVE", companyId: 2 },
    { id: 5, name: "Seu Ciclano", email: "oficina@exemplo.com", phone: null, role: "admin", status: "INVITED", companyId: 3 },
    { id: 6, name: "Beltrana Teste", email: "pilates@exemplo.com", phone: null, role: "admin", status: "ACTIVE", companyId: 4 },
    { id: 10, name: "Equipe Exemplo", email: CONTAS_DEMO.equipe.email, phone: null, role: "equipe", status: "ACTIVE", companyId: null },
  ]

  const mes = (desloc: number) => {
    const d = new Date()
    d.setMonth(d.getMonth() + desloc)
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`
  }
  const faturas: Fatura[] = [
    { id: 1, companyId: 1, description: `Mensalidade Profissional ${mes(-2)}`, amount: 299, dueDate: diaEm(-58), pago: true, payUrl: null, paidAt: isoEm(-57), reportedAt: null, automatic: true },
    { id: 2, companyId: 1, description: `Mensalidade Profissional ${mes(-1)}`, amount: 299, dueDate: diaEm(-28), pago: true, payUrl: null, paidAt: isoEm(-28), reportedAt: null, automatic: true },
    { id: 3, companyId: 1, description: `Mensalidade Profissional ${mes(0)}`, amount: 299, dueDate: diaEm(6), pago: false, payUrl: null, paidAt: null, reportedAt: null, automatic: true },
    { id: 4, companyId: 1, description: "Criação do site", amount: 450, dueDate: diaEm(-75), pago: true, payUrl: null, paidAt: isoEm(-74), reportedAt: null, automatic: false },
    { id: 5, companyId: 2, description: `Mensalidade Básico ${mes(0)}`, amount: 99, dueDate: diaEm(-6), pago: false, payUrl: null, paidAt: null, reportedAt: null, automatic: true },
    { id: 6, companyId: 2, description: `Mensalidade Básico ${mes(-1)}`, amount: 99, dueDate: diaEm(-36), pago: true, payUrl: null, paidAt: isoEm(-35), reportedAt: null, automatic: true },
    { id: 7, companyId: 4, description: "Ajuste de layout", amount: 150, dueDate: diaEm(-2), pago: false, payUrl: null, paidAt: null, reportedAt: isoEm(0, -3), automatic: false },
    { id: 8, companyId: 4, description: `Mensalidade Básico ${mes(-1)}`, amount: 99, dueDate: diaEm(-15), pago: true, payUrl: null, paidAt: isoEm(-14), reportedAt: null, automatic: false },
  ]

  const site = (s: Omit<Site, "checkedAt" | "pagespeedAt" | "status" | "statusCode" | "downSince"> & Partial<Site>): Site => ({
    checkedAt: isoEm(0, -0.05), pagespeedAt: isoEm(-3), status: s.isUp === false ? "Fora do ar" : "Online",
    statusCode: s.isUp === false ? 503 : 200, downSince: null, ...s,
  })
  const sites: Site[] = [
    site({ id: 1, companyId: 1, name: "Site da padaria", url: "https://padaria.exemplo.com", performanceScore: 92, isUp: true, responseMs: 312,
      sslExpiresAt: isoEm(64), domainExpiresAt: diaEm(210), screenshot: fotoSite("Padaria Exemplo", "#f59e0b") }),
    site({ id: 2, companyId: 1, name: "Cardápio on-line", url: "https://cardapio.exemplo.com", performanceScore: 71, isUp: true, responseMs: 540,
      sslExpiresAt: isoEm(11), domainExpiresAt: diaEm(210), screenshot: fotoSite("Cardápio", "#ef4444") }),
    site({ id: 3, companyId: 2, name: "Site da clínica", url: "https://clinica.exemplo.com", performanceScore: 48, isUp: false, responseMs: null,
      downSince: isoEm(0, -1.5), sslExpiresAt: isoEm(80), domainExpiresAt: diaEm(22), screenshot: fotoSite("Clínica Sorriso", "#06b6d4") }),
    site({ id: 4, companyId: 4, name: "Site do estúdio", url: "https://pilates.exemplo.com", performanceScore: 88, isUp: true, responseMs: 280,
      sslExpiresAt: isoEm(120), domainExpiresAt: diaEm(300), screenshot: fotoSite("Estúdio de Pilates", "#a855f7") }),
  ]

  const atualizacoes: Atualizacao[] = [
    { id: 1, companyId: 1, websiteId: 1, title: "Trocamos o telefone do rodapé", description: "Agora aparece o (11) 90000-0001.", date: isoEm(-2) },
    { id: 2, companyId: 1, websiteId: 2, title: "Cardápio de fim de ano publicado", description: "Panetones e chocotones com foto e preço.", date: isoEm(-6) },
    { id: 3, companyId: 1, websiteId: 1, title: "Site mais rápido no celular", description: "Imagens otimizadas: a nota do Google subiu de 74 para 92.", date: isoEm(-12) },
    { id: 4, companyId: 2, websiteId: 3, title: "Página de convênios criada", description: null, date: isoEm(-9) },
  ]

  const posts: Post[] = [
    { id: 1, companyId: 1, imageUrl: imagemPost("Pão quentinho às 7h", "#f59e0b", "#b45309"), caption: "Fornada saindo agora! Passe aqui antes do trabalho. ☕🥖", status: "PENDING_APPROVAL", feedback: null, scheduledFor: isoEm(2) },
    { id: 2, companyId: 1, imageUrl: imagemPost("Bolo do dia", "#ec4899", "#9d174d"), caption: "Hoje tem bolo de cenoura com cobertura de chocolate.", status: "PENDING_APPROVAL", feedback: null, scheduledFor: isoEm(4) },
    { id: 3, companyId: 1, imageUrl: imagemPost("Encomendas de Natal", "#22c55e", "#15803d"), caption: "Encomende sua ceia até o dia 20.", status: "CHANGES_REQUESTED", feedback: "Trocar a data para dia 18.", scheduledFor: isoEm(6) },
    { id: 4, companyId: 1, imageUrl: imagemPost("Café da manhã", "#6366f1", "#3730a3"), caption: "Combo café + pão na chapa por um preço especial.", status: "PUBLISHED", feedback: null, scheduledFor: isoEm(-5) },
    { id: 5, companyId: 2, imageUrl: imagemPost("Clareamento", "#06b6d4", "#0e7490"), caption: "Agende uma avaliação gratuita.", status: "APPROVED", feedback: null, scheduledFor: isoEm(3) },
  ]

  const tickets: Ticket[] = [
    { id: 1, companyId: 1, userId: 1, title: "Colocar o horário de domingo no site", category: "CONTEUDO", priority: "MEDIUM", description: "Aos domingos abrimos das 7h às 12h.", status: "IN_PROGRESS", criado: isoEm(-1) },
    { id: 2, companyId: 1, userId: 2, title: "Foto do bolo de fubá está cortada", category: "SUPORTE", priority: "LOW", description: null, status: "OPEN", criado: isoEm(0, -4) },
    { id: 3, companyId: 1, userId: 1, title: "Segunda via da fatura de criação do site", category: "FINANCEIRO", priority: "LOW", description: null, status: "RESOLVED", criado: isoEm(-20) },
    { id: 4, companyId: 2, userId: 4, title: "Site fora do ar?", category: "SUPORTE", priority: "HIGH", description: "Pacientes disseram que o site não abre.", status: "OPEN", criado: isoEm(0, -1) },
  ]
  const comentarios: Comentario[] = [
    { id: 1, ticketId: 1, userId: 10, body: "Combinado! Atualizamos ainda hoje e avisamos por aqui.", date: isoEm(-1, 2) },
    { id: 2, ticketId: 1, userId: 1, body: "Obrigada! Se der, coloquem também o feriado.", date: isoEm(-1, 3) },
    { id: 3, ticketId: 3, userId: 10, body: "Pronto: a fatura está no Financeiro, já marcada como paga.", date: isoEm(-19) },
  ]

  const eventos: Evento[] = [
    { id: 1, companyId: 1, title: "Post para aprovar", description: "Tem conteúdo novo esperando a sua aprovação.", date: isoEm(0, -2) },
    { id: 2, companyId: 1, title: "Site atualizado", description: "Trocamos o telefone do rodapé", date: isoEm(-2) },
    { id: 3, companyId: 1, title: "Nova fatura disponível", description: `Mensalidade de ${mes(0)}.`, date: isoEm(-4) },
    { id: 4, companyId: 1, title: "Solicitação aberta", description: "Colocar o horário de domingo no site", date: isoEm(-1) },
    { id: 5, companyId: 1, title: "Pagamento confirmado", description: "Mensalidade de R$ 299,00. Obrigado!", date: isoEm(-28) },
  ]

  // Leads do CRM: mensagens em minutos atrás, da mais antiga para a mais nova.
  let msgSeq = 0
  const conversa = (itens: [de: "lead" | "equipe", minutosAtras: number, texto: string][]): MsgLead[] =>
    itens.map(([de, min, texto]) => ({ id: ++msgSeq, de, em: new Date(Date.now() - min * 6e4).toISOString(), texto, anexos: [] }))
  const abertura = (nome: string) => `Olá! Aqui é da ${marca.nome}. Montei uma prévia de site para a ${nome}, sem compromisso. Posso te mandar o link?`
  const lead = (l: Partial<Lead> & Pick<Lead, "id" | "empresa" | "mensagens">): Lead => ({
    conversa: 500 + l.id, telefone: `55119000001${String(l.id).padStart(2, "0")}`, prospeccao: true, visitas: 0, ultimaVisitaEm: null,
    aberturaEm: l.mensagens[0]?.em || isoEm(-1), proposta: `https://exemplo.com/proposta/${l.id}`, retomadas: 0, naoLidas: 0,
    etapaManual: null, etapaChatwoot: null, nota: "", ...l,
  })
  const leads: Lead[] = [
    lead({ id: 1, empresa: "Pizzaria Exemplo", naoLidas: 2, visitas: 3, ultimaVisitaEm: isoEm(0, -1), mensagens: conversa([
      ["equipe", 2880, abertura("Pizzaria Exemplo")], ["lead", 2800, "Pode mandar sim"], ["equipe", 2790, "Aqui está: exemplo.com/proposta/1"],
      ["lead", 50, "Gostei bastante! Quanto fica por mês?"], ["lead", 48, "E dá para colocar o cardápio?"]]) }),
    lead({ id: 2, empresa: "Barbearia Modelo", visitas: 1, ultimaVisitaEm: isoEm(-1), mensagens: conversa([
      ["equipe", 4000, abertura("Barbearia Modelo")], ["lead", 3900, "Oi, manda"], ["equipe", 3890, "Segue o link da prévia!"],
      ["equipe", 1400, "Conseguiu dar uma olhada?"]]) }),
    lead({ id: 3, empresa: "Pet Shop Fictício", mensagens: conversa([
      ["equipe", 300, abertura("Pet Shop Fictício")], ["lead", 240, "Quem passou meu número?"], ["equipe", 230, "Encontrei vocês no mapa da região 🙂"]]) }),
    lead({ id: 4, empresa: "Doceria Teste", naoLidas: 1, mensagens: conversa([
      ["equipe", 180, abertura("Doceria Teste")], ["lead", 12, "Bom dia! Tenho interesse sim"]]) }),
    lead({ id: 5, empresa: "Academia Exemplo", mensagens: conversa([["equipe", 1500, abertura("Academia Exemplo")]]) }),
    lead({ id: 6, empresa: "Floricultura Modelo", retomadas: 1, mensagens: conversa([
      ["equipe", 7000, abertura("Floricultura Modelo")], ["equipe", 2900, "Passando para saber se viu a mensagem 🌷"]]) }),
    lead({ id: 7, empresa: "Auto Center Fictício", visitas: 4, ultimaVisitaEm: isoEm(-2), etapaManual: "negociando", nota: "Quer fechar em janeiro, decide com o sócio.",
      mensagens: conversa([["equipe", 9000, abertura("Auto Center Fictício")], ["lead", 8800, "Manda"], ["equipe", 8790, "Link da prévia"],
        ["lead", 4300, "Ficou bom. Dá para parcelar a criação?"], ["equipe", 4200, "Dá sim, em até 3 vezes."]]) }),
    lead({ id: 8, empresa: "Restaurante Sabor Exemplo", visitas: 6, ultimaVisitaEm: isoEm(-5), etapaManual: "cliente", nota: "Fechou o Profissional.",
      mensagens: conversa([["equipe", 20000, abertura("Restaurante Sabor Exemplo")], ["lead", 19000, "Quero sim"],
        ["lead", 9000, "Fechado, pode começar!"], ["equipe", 8990, "Maravilha! Te mando o acesso ao portal hoje."]]) }),
    lead({ id: 9, empresa: "Loja de Roupas Teste", etapaChatwoot: "encerrada", mensagens: conversa([
      ["equipe", 15000, abertura("Loja de Roupas Teste")], ["lead", 14900, "Não tenho interesse, obrigado"], ["equipe", 14890, "Tudo bem, obrigado pelo retorno!"]]) }),
    lead({ id: 10, empresa: "Contato pessoal", prospeccao: false, proposta: null, mensagens: conversa([["lead", 600, "Oi! Tudo certo para amanhã?"]]) }),
  ]

  return { id, empresas, usuarios, faturas, sites, atualizacoes, posts, tickets, comentarios, eventos, leads }
}

let base: ReturnType<typeof criaBase> | null = null
const db = () => (base ??= criaBase())

// ---------- Formatos de saída (iguais aos da API) ----------

function statusFatura(f: Fatura) {
  if (f.pago) return "PAID"
  if (f.reportedAt) return "REVIEW"
  return f.dueDate < hoje() ? "OVERDUE" : "PENDING"
}
const fatura = (f: Fatura) => ({
  id: f.id, description: f.description, amount: f.amount, dueDate: `${f.dueDate}T12:00:00`, status: statusFatura(f),
  payUrl: f.payUrl, paidAt: f.paidAt, reportedAt: f.reportedAt, automatic: f.automatic,
})
const site = (s: Site, comFoto = false) => {
  const { companyId: _c, screenshot, ...resto } = s
  void _c
  return { ...resto, ...(comFoto && { screenshot }) }
}
const atualizacao = (a: Atualizacao) => ({ id: a.id, websiteId: a.websiteId, title: a.title, description: a.description, date: a.date })
const post = (p: Post) => ({ id: p.id, imageUrl: p.imageUrl, caption: p.caption, status: p.status, feedback: p.feedback, scheduledFor: p.scheduledFor })
const usuario = (u: Usuario) => u
const ticket = (t: Ticket) => {
  const d = db()
  return {
    id: t.id, title: t.title, category: t.category, priority: t.priority, description: t.description, status: t.status,
    date: new Date(t.criado).toLocaleDateString("pt-BR"), user: d.usuarios.find((u) => u.id === t.userId)?.name || "—",
    company: d.empresas.find((c) => c.id === t.companyId)?.name, companyId: t.companyId,
    comments: d.comentarios.filter((k) => k.ticketId === t.id).length,
  }
}

function leadSaida(l: Lead) {
  const msgs = l.mensagens
  const delas = msgs.filter((m) => m.de === "lead")
  const ultima = msgs.at(-1)
  const automatica: Etapa = !delas.length ? "sem_resposta" : l.visitas > 0 ? "viu_proposta" : "conversando"
  const etapa: Etapa = l.etapaManual || (l.etapaChatwoot === "encerrada" ? "perdido" : automatica)
  return {
    id: l.id, conversa: l.conversa, empresa: l.empresa, telefone: l.telefone, prospeccao: l.prospeccao,
    etapa, etapaManual: !!l.etapaManual, etapaChatwoot: l.etapaChatwoot, nota: l.nota, proposta: l.proposta,
    visitas: l.visitas, ultimaVisitaEm: l.ultimaVisitaEm, aberturaEm: l.aberturaEm, retomadas: l.retomadas, retomadaGravada: null,
    naoLidas: l.naoLidas, ultimaAtividadeEm: ultima?.em || l.aberturaEm,
    suaVez: ultima?.de === "lead" && !["cliente", "perdido"].includes(etapa),
    mensagensDela: delas.length, mensagensNossas: msgs.length - delas.length,
    primeiraRespostaEm: delas[0]?.em || null, ultimaDelaEm: delas.at(-1)?.em || null,
    ultima: ultima ? { de: ultima.de, em: ultima.em, texto: ultima.texto } : null,
    chatwoot: `https://chatwoot.exemplo.com/app/accounts/1/conversations/${l.conversa}`,
  }
}

function evento(companyId: number, title: string, description: string | null = null) {
  const d = db()
  d.eventos.push({ id: d.id(), companyId, title, description, date: new Date().toISOString() })
}

// ---------- Roteador ----------

class Falha extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem) }
}

type Corpo = Record<string, unknown>
type Contexto = { u: Usuario | null; p: Record<string, number>; corpo: Corpo; query: URLSearchParams }
type Acesso = "publico" | "logado" | "cliente" | "equipe"
const rotas: { metodo: string; re: RegExp; nomes: string[]; acesso: Acesso; fn: (c: Contexto) => unknown }[] = []
function rota(metodo: string, caminho: string, acesso: Acesso, fn: (c: Contexto) => unknown) {
  const nomes: string[] = []
  const re = new RegExp("^" + caminho.replace(/:(\w+)/g, (_, n) => (nomes.push(n), "(\\d+)")) + "$")
  rotas.push({ metodo, re, nomes, acesso, fn })
}

const txt = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "")
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v))
const eu = (c: Contexto) => c.u as Usuario
const minhaEmpresa = (c: Contexto) => eu(c).companyId as number
const acha = <T extends { id: number }>(lista: T[], id: number, msg = "Não encontrado.") => {
  const item = lista.find((x) => x.id === id)
  if (!item) throw new Falha(404, msg)
  return item
}
const tira = <T extends { id: number }>(lista: T[], id: number) => {
  const i = lista.findIndex((x) => x.id === id)
  if (i >= 0) lista.splice(i, 1)
  return { ok: true }
}
const linkConvite = () => `${typeof window !== "undefined" ? window.location.origin : marca.urlPortal}/convite?token=demo`
const tokenDe = (u: Usuario) => `demo-${u.id}`

// Acesso
rota("POST", "/auth/login", "publico", ({ corpo }) => {
  const u = db().usuarios.find((x) => x.email === txt(corpo.email, 254).toLowerCase() && x.status === "ACTIVE")
  if (!u || corpo.password !== SENHA_DEMO) throw new Falha(401, `E-mail ou senha incorretos. Na demonstração, use a senha ${SENHA_DEMO}.`)
  return { token: tokenDe(u), user: usuario(u) }
})
rota("GET", "/auth/invite", "publico", ({ query }) => {
  if (query.get("token") !== "demo") throw new Falha(404, "Convite inválido ou vencido. Na demonstração, use o link com token=demo.")
  return { email: "convidado@exemplo.com", name: "Pessoa Convidada", companyName: db().empresas[0].name }
})
rota("POST", "/auth/invite/accept", "publico", ({ corpo }) => {
  if (corpo.token !== "demo") throw new Falha(404, "Convite inválido ou vencido.")
  const u = db().usuarios[0]
  return { token: tokenDe(u), user: usuario(u) }
})
rota("GET", "/me", "logado", (c) => {
  const u = eu(c)
  const e = u.companyId ? db().empresas.find((x) => x.id === u.companyId) : null
  return { user: usuario(u), company: e && { id: e.id, name: e.name, plan: e.plan, onboarded: e.onboarded } }
})
rota("PATCH", "/me", "logado", (c) => {
  const u = eu(c)
  u.name = txt(c.corpo.name, 200) || u.name
  u.phone = txt(c.corpo.phone, 40) || null
  return usuario(u)
})

// Área do cliente
rota("GET", "/dashboard/summary", "cliente", (c) => {
  const d = db(), id = minhaEmpresa(c)
  const e = acha(d.empresas, id)
  const proxima = d.faturas.filter((f) => f.companyId === id && !f.pago).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  const sites = d.sites.filter((s) => s.companyId === id)
  return {
    companyName: e.name, plan: e.plan,
    site: sites[0] ? site(sites[0], true) : null,
    invoice: proxima ? fatura(proxima) : null,
    pendingPosts: d.posts.filter((p) => p.companyId === id && p.status === "PENDING_APPROVAL").length,
    updates: d.atualizacoes.filter((a) => a.companyId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3).map(atualizacao),
    timeline: d.eventos.filter((v) => v.companyId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
      .map((v) => ({ id: v.id, title: v.title, description: v.description, date: v.date })),
    alerts: d.tickets.filter((t) => t.companyId === id && t.status !== "RESOLVED").length,
  }
})
rota("GET", "/finance/invoices", "cliente", (c) =>
  db().faturas.filter((f) => f.companyId === minhaEmpresa(c)).sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map(fatura))
rota("GET", "/finance/subscription", "cliente", (c) => {
  const e = acha(db().empresas, minhaEmpresa(c))
  return { planName: e.plan, planValue: e.planValue, billingDay: e.billingDay, pixEnabled: true }
})
rota("GET", "/finance/invoices/:id/pix", "cliente", ({ p }) => {
  const f = acha(db().faturas, p.id, "Fatura não encontrada.")
  // Código propositalmente inválido: na demonstração ninguém deve conseguir pagar nada.
  return { code: `DEMONSTRACAO-PIX-FATURA-${f.id}-SEM-VALOR-NAO-PAGAR`, amount: f.amount, name: `${marca.nome} (demonstração)`, key: "chave-de-exemplo" }
})
rota("POST", "/finance/invoices/:id/report", "cliente", (c) => {
  const f = acha(db().faturas, c.p.id, "Fatura não encontrada.")
  if (!f.pago) f.reportedAt = new Date().toISOString()
  evento(f.companyId, "Pagamento informado", `${f.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} — aguardando a confirmação da equipe.`)
  return fatura(f)
})
rota("GET", "/services", "cliente", (c) => db().sites.filter((s) => s.companyId === minhaEmpresa(c)).map((s) => site(s, true)))
rota("GET", "/services/updates", "cliente", (c) =>
  db().atualizacoes.filter((a) => a.companyId === minhaEmpresa(c)).sort((a, b) => b.date.localeCompare(a.date)).map(atualizacao))
rota("GET", "/services/posts", "cliente", (c) =>
  db().posts.filter((x) => x.companyId === minhaEmpresa(c)).sort((a, b) => (b.scheduledFor || "").localeCompare(a.scheduledFor || "")).map(post))
rota("POST", "/services/posts/:id/approve", "cliente", (c) => {
  const x = acha(db().posts, c.p.id, "Post não encontrado.")
  x.status = "APPROVED"
  x.feedback = null
  evento(x.companyId, "Post aprovado", `${eu(c).name} aprovou um post.`)
  return { ok: true }
})
rota("POST", "/services/posts/:id/changes", "cliente", (c) => {
  const pedido = txt(c.corpo.feedback, 2000)
  if (!pedido) throw new Falha(400, "Conte o que precisa mudar.")
  const x = acha(db().posts, c.p.id, "Post não encontrado.")
  x.status = "CHANGES_REQUESTED"
  x.feedback = pedido
  return { ok: true }
})
rota("GET", "/tickets", "cliente", (c) => db().tickets.filter((t) => t.companyId === minhaEmpresa(c)).sort((a, b) => b.id - a.id).map(ticket))
rota("POST", "/tickets", "cliente", (c) => {
  const titulo = txt(c.corpo.title, 200)
  if (!titulo) throw new Falha(400, "Dê um título para a solicitação.")
  const d = db()
  const t: Ticket = { id: d.id(), companyId: minhaEmpresa(c), userId: eu(c).id, title: titulo, category: txt(c.corpo.category, 30) || "SUPORTE",
    priority: txt(c.corpo.priority, 20) || "MEDIUM", description: txt(c.corpo.description, 5000) || null, status: "OPEN", criado: new Date().toISOString() }
  d.tickets.push(t)
  evento(t.companyId, "Solicitação aberta", titulo)
  return ticket(t)
})
rota("GET", "/tickets/:id/comments", "logado", ({ p }) => {
  const d = db()
  return d.comentarios.filter((k) => k.ticketId === p.id).map((k) => {
    const autor = d.usuarios.find((u) => u.id === k.userId)
    const daEquipe = autor?.role === "equipe"
    return { id: k.id, body: k.body, date: k.date, author: daEquipe ? "Equipe" : autor?.name || "—", daEquipe }
  })
})
rota("POST", "/tickets/:id/comments", "logado", (c) => {
  const d = db()
  const t = acha(d.tickets, c.p.id, "Solicitação não encontrada.")
  const msg = txt(c.corpo.body, 5000)
  if (!msg) throw new Falha(400, "Escreva a mensagem.")
  d.comentarios.push({ id: d.id(), ticketId: t.id, userId: eu(c).id, body: msg, date: new Date().toISOString() })
  if (eu(c).role === "equipe" && t.status === "OPEN") t.status = "IN_PROGRESS"
  if (eu(c).role !== "equipe" && t.status === "RESOLVED") t.status = "OPEN"
  return { ok: true }
})
rota("GET", "/team", "cliente", (c) => db().usuarios.filter((u) => u.companyId === minhaEmpresa(c)).map(usuario))
rota("POST", "/team/invite", "cliente", (c) => {
  if (eu(c).role !== "admin") throw new Falha(403, "Só o responsável da conta pode convidar.")
  const d = db()
  const novo: Usuario = { id: d.id(), name: txt(c.corpo.name, 200) || null, email: txt(c.corpo.email, 254).toLowerCase(), phone: null,
    role: c.corpo.role === "admin" ? "admin" : "member", status: "INVITED", companyId: minhaEmpresa(c) }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novo.email)) throw new Falha(400, "E-mail inválido.")
  d.usuarios.push(novo)
  return { user: usuario(novo), inviteUrl: linkConvite() }
})
rota("DELETE", "/team/:id", "cliente", (c) => {
  if (c.p.id === eu(c).id) throw new Falha(400, "Você não pode remover a si mesmo.")
  return tira(db().usuarios, c.p.id)
})
rota("POST", "/onboarding/company", "cliente", () => ({ ok: true }))
rota("POST", "/onboarding/complete", "cliente", () => ({ ok: true }))

// Administração (equipe)
rota("GET", "/admin/overview", "equipe", () => {
  const d = db()
  const mes = hoje().slice(0, 7)
  const pagantes = d.empresas.filter((e) => (e.planValue || 0) > 0)
  const comEmpresa = <T extends { companyId: number }>(x: T) => ({ companyId: x.companyId, companyName: d.empresas.find((e) => e.id === x.companyId)?.name || "—" })
  return {
    mrr: pagantes.reduce((s, e) => s + (e.planValue || 0), 0), activeClients: pagantes.length,
    receivedThisMonth: d.faturas.filter((f) => f.pago && (f.paidAt || "").slice(0, 7) === mes).reduce((s, f) => s + f.amount, 0),
    openAmount: d.faturas.filter((f) => !f.pago).reduce((s, f) => s + f.amount, 0),
    openTickets: d.tickets.filter((t) => t.status !== "RESOLVED").length,
    postsWithChanges: d.posts.filter((x) => x.status === "CHANGES_REQUESTED").length,
    pixEnabled: true,
    pending: d.faturas.filter((f) => !f.pago && (f.dueDate < hoje() || f.reportedAt)).map((f) => {
      const e = d.empresas.find((x) => x.id === f.companyId)
      const contato = d.usuarios.find((u) => u.companyId === f.companyId && u.role === "admin")
      return { ...fatura(f), ...comEmpresa(f), contact: contato?.name || null, whatsapp: e?.whatsapp?.replace(/\D/g, "") || null,
        daysLate: Math.max(0, Math.floor((Date.now() - new Date(`${f.dueDate}T12:00:00Z`).getTime()) / DIA)) }
    }),
    sitesDown: d.sites.filter((s) => s.isUp === false).map((s) => ({ ...site(s), ...comEmpresa(s) })),
    expiring: d.sites.filter((s) => (s.sslExpiresAt && s.sslExpiresAt < isoEm(15)) || (s.domainExpiresAt && s.domainExpiresAt < diaEm(30)))
      .map((s) => ({ ...site(s), ...comEmpresa(s) })),
  }
})
rota("GET", "/admin/leads", "equipe", () => ({ configurado: true, leads: db().leads.map(leadSaida), lidoEm: new Date().toISOString() }))
rota("GET", "/admin/leads/conversa/:id", "equipe", ({ p }) => ({ mensagens: db().leads.find((l) => l.conversa === p.id)?.mensagens || [] }))
rota("PATCH", "/admin/leads/:id", "equipe", ({ p, corpo }) => {
  const l = acha(db().leads, p.id, "Lead não encontrado.")
  const etapa = txt(corpo.etapa, 30) as Etapa
  l.etapaManual = ["sem_resposta", "conversando", "viu_proposta", "negociando", "cliente", "perdido"].includes(etapa) ? etapa : null
  l.nota = txt(corpo.nota, 2000)
  l.naoLidas = 0
  return { ok: true }
})
rota("GET", "/admin/companies", "equipe", () => {
  const d = db()
  return [...d.empresas].sort((a, b) => a.name.localeCompare(b.name)).map((e) => {
    const sites = d.sites.filter((s) => s.companyId === e.id && s.isUp !== null)
    return {
      id: e.id, name: e.name, plan: e.plan, planValue: e.planValue, websiteStatus: e.websiteStatus, campaignsStatus: e.campaignsStatus,
      activeUsers: d.usuarios.filter((u) => u.companyId === e.id && u.status === "ACTIVE").length,
      invitedUsers: d.usuarios.filter((u) => u.companyId === e.id && u.status === "INVITED").length,
      openTickets: d.tickets.filter((t) => t.companyId === e.id && t.status !== "RESOLVED").length,
      overdueInvoices: d.faturas.filter((f) => f.companyId === e.id && !f.pago && f.dueDate < hoje()).length,
      sitesUp: sites.length ? sites.every((s) => s.isUp) : null, billingActive: e.billingActive,
    }
  })
})
rota("POST", "/admin/companies", "equipe", ({ corpo }) => {
  const d = db()
  const nome = txt(corpo.name, 200)
  if (!nome) throw new Falha(400, "Informe o nome da empresa.")
  const email = txt(corpo.email, 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Falha(400, "E-mail inválido.")
  const dia = num(corpo.billingDay)
  const e: Empresa = { id: d.id(), name: nome, cnpj: null, website: null, instagram: null, plan: txt(corpo.plan, 100) || null, planValue: num(corpo.planValue),
    websiteStatus: txt(corpo.websiteStatus, 50) || null, campaignsStatus: null, onboarded: false, whatsapp: txt(corpo.whatsapp, 40) || null,
    billingDay: dia && dia >= 1 && dia <= 31 ? dia : null, billingStart: txt(corpo.billingStart, 10) || null, billingActive: !!corpo.billingActive && !!dia }
  d.empresas.push(e)
  d.usuarios.push({ id: d.id(), name: txt(corpo.contactName, 200) || null, email, phone: e.whatsapp, role: "admin", status: "INVITED", companyId: e.id })
  evento(e.id, "Bem-vindo ao portal", "Conta criada no portal.")
  return { companyId: e.id, inviteUrl: linkConvite() }
})
rota("GET", "/admin/companies/:id", "equipe", ({ p }) => {
  const d = db()
  const e = acha(d.empresas, p.id, "Empresa não encontrada.")
  return {
    ...e,
    users: d.usuarios.filter((u) => u.companyId === e.id).map(usuario),
    invoices: d.faturas.filter((f) => f.companyId === e.id).sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map(fatura),
    websites: d.sites.filter((s) => s.companyId === e.id).map((s) => site(s)),
    updates: d.atualizacoes.filter((a) => a.companyId === e.id).sort((a, b) => b.date.localeCompare(a.date)).map(atualizacao),
    posts: d.posts.filter((x) => x.companyId === e.id).map(post),
  }
})
rota("PATCH", "/admin/companies/:id", "equipe", ({ p, corpo }) => {
  const e = acha(db().empresas, p.id, "Empresa não encontrada.")
  if ("name" in corpo) e.name = txt(corpo.name, 200) || e.name
  if ("plan" in corpo) e.plan = txt(corpo.plan, 100) || null
  if ("planValue" in corpo) e.planValue = num(corpo.planValue)
  if ("websiteStatus" in corpo) e.websiteStatus = txt(corpo.websiteStatus, 50) || null
  if ("campaignsStatus" in corpo) e.campaignsStatus = txt(corpo.campaignsStatus, 50) || null
  if ("whatsapp" in corpo) e.whatsapp = txt(corpo.whatsapp, 40) || null
  if ("billingDay" in corpo) e.billingDay = num(corpo.billingDay)
  if ("billingStart" in corpo) e.billingStart = txt(corpo.billingStart, 10) || null
  if ("billingActive" in corpo) e.billingActive = !!corpo.billingActive
  return { ok: true }
})
rota("DELETE", "/admin/companies/:id", "equipe", ({ p }) => tira(db().empresas, p.id))
rota("POST", "/admin/companies/:id/invite", "equipe", ({ p, corpo }) => {
  const d = db()
  const email = txt(corpo.email, 254).toLowerCase()
  if (!d.usuarios.some((u) => u.email === email))
    d.usuarios.push({ id: d.id(), name: txt(corpo.name, 200) || null, email, phone: null, role: corpo.role === "member" ? "member" : "admin", status: "INVITED", companyId: p.id })
  return { inviteUrl: linkConvite() }
})
rota("POST", "/admin/companies/:id/invoices", "equipe", ({ p, corpo }) => {
  const d = db()
  const valor = num(corpo.amount)
  const vence = txt(corpo.dueDate, 10)
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(vence)) throw new Falha(400, "Informe valor e vencimento.")
  const pago = corpo.status === "PAID"
  d.faturas.push({ id: d.id(), companyId: p.id, description: txt(corpo.description) || null, amount: valor, dueDate: vence, pago,
    payUrl: txt(corpo.payUrl, 500) || null, paidAt: pago ? new Date().toISOString() : null, reportedAt: null, automatic: false })
  return { ok: true }
})
rota("PATCH", "/admin/invoices/:id", "equipe", ({ p, corpo }) => {
  const f = acha(db().faturas, p.id, "Fatura não encontrada.")
  if (corpo.status === "PAID" && !f.pago) { f.pago = true; f.paidAt = new Date().toISOString() }
  else if (corpo.status === "PENDING") { f.pago = false; f.paidAt = null; f.reportedAt = null }
  if ("payUrl" in corpo) f.payUrl = txt(corpo.payUrl, 500) || null
  return { ok: true }
})
rota("DELETE", "/admin/invoices/:id", "equipe", ({ p }) => tira(db().faturas, p.id))
rota("POST", "/admin/billing/run", "equipe", () => ({ created: 0 }))
rota("POST", "/admin/companies/:id/websites", "equipe", ({ p, corpo }) => {
  const d = db()
  const nome = txt(corpo.name, 200)
  if (!nome) throw new Falha(400, "Informe o nome do site.")
  let url = txt(corpo.url)
  if (url && !/^https?:\/\//.test(url)) url = `https://${url}`
  d.sites.push({ id: d.id(), companyId: p.id, name: nome, url: url || null, status: url ? "Online" : "Em construção", performanceScore: url ? 85 : null,
    isUp: url ? true : null, statusCode: url ? 200 : null, responseMs: url ? 350 : null, checkedAt: url ? new Date().toISOString() : null, downSince: null,
    sslExpiresAt: url ? isoEm(90) : null, domainExpiresAt: url ? diaEm(365) : null, pagespeedAt: url ? new Date().toISOString() : null,
    screenshot: url ? fotoSite(nome, marca.cores.primaria) : null })
  return { ok: true }
})
rota("POST", "/admin/websites/:id/check", "equipe", ({ p }) => {
  const s = acha(db().sites, p.id, "Site sem endereço.")
  s.checkedAt = new Date().toISOString()
  return { ok: true, pagespeed: true, screenshot: true }
})
rota("DELETE", "/admin/websites/:id", "equipe", ({ p }) => tira(db().sites, p.id))
rota("POST", "/admin/companies/:id/updates", "equipe", ({ p, corpo }) => {
  const titulo = txt(corpo.title, 200)
  if (!titulo) throw new Falha(400, "Diga o que foi feito.")
  const d = db()
  d.atualizacoes.push({ id: d.id(), companyId: p.id, websiteId: num(corpo.websiteId), title: titulo, description: txt(corpo.description, 2000) || null, date: new Date().toISOString() })
  evento(p.id, "Site atualizado", titulo)
  return { ok: true }
})
rota("DELETE", "/admin/updates/:id", "equipe", ({ p }) => tira(db().atualizacoes, p.id))
rota("POST", "/admin/companies/:id/posts", "equipe", ({ p, corpo }) => {
  const imagem = txt(corpo.imageUrl, 500)
  if (!/^https?:\/\//.test(imagem)) throw new Falha(400, "Cole o link da imagem do post.")
  const d = db()
  const quando = txt(corpo.scheduledFor, 16)
  d.posts.push({ id: d.id(), companyId: p.id, imageUrl: imagem, caption: txt(corpo.caption, 5000) || null, status: "PENDING_APPROVAL", feedback: null,
    scheduledFor: quando ? new Date(quando).toISOString() : null })
  return { ok: true }
})
rota("PATCH", "/admin/posts/:id", "equipe", ({ p, corpo }) => {
  const x = acha(db().posts, p.id, "Post não encontrado.")
  if (typeof corpo.status === "string" && ["PENDING_APPROVAL", "APPROVED", "PUBLISHED"].includes(corpo.status)) x.status = corpo.status
  if ("imageUrl" in corpo) x.imageUrl = txt(corpo.imageUrl, 500)
  if ("caption" in corpo) x.caption = txt(corpo.caption, 5000)
  if (corpo.status === "PENDING_APPROVAL") x.feedback = null
  return { ok: true }
})
rota("DELETE", "/admin/posts/:id", "equipe", ({ p }) => tira(db().posts, p.id))
rota("GET", "/admin/tickets", "equipe", () =>
  [...db().tickets].sort((a, b) => Number(a.status === "RESOLVED") - Number(b.status === "RESOLVED") || b.id - a.id).map(ticket))
rota("PATCH", "/admin/tickets/:id", "equipe", ({ p, corpo }) => {
  if (typeof corpo.status !== "string" || !["OPEN", "IN_PROGRESS", "RESOLVED"].includes(corpo.status)) throw new Falha(400, "Status inválido.")
  const t = acha(db().tickets, p.id, "Solicitação não encontrada.")
  t.status = corpo.status
  return { ok: true }
})

// ---------- Adaptador do axios ----------

function leCorpo(data: unknown): Corpo {
  if (!data) return {}
  if (typeof data === "string") {
    try { return JSON.parse(data) as Corpo } catch { return {} }
  }
  return data as Corpo
}

/** Responde à chamada como a API responderia, com um pequeno atraso para parecer rede. */
export async function adaptadorDemo(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  await new Promise((ok) => setTimeout(ok, 150))
  const metodo = (config.method || "get").toUpperCase()
  const url = new URL(config.url || "/", "http://demo")
  const query = new URLSearchParams(url.search)
  for (const [k, v] of Object.entries((config.params || {}) as Record<string, unknown>)) query.set(k, String(v))

  const responde = (status: number, data: unknown): AxiosResponse => ({ data, status, statusText: String(status), headers: {}, config, request: {} })
  const falha = (status: number, error: string) => {
    const resposta = responde(status, { error })
    throw new AxiosError(error, String(status), config, {}, resposta)
  }

  try {
    let achada: (typeof rotas)[number] | null = null
    const p: Record<string, number> = {}
    for (const r of rotas) {
      const m = r.metodo === metodo && url.pathname.match(r.re)
      if (m) { achada = r; r.nomes.forEach((n, i) => (p[n] = Number(m[i + 1]))); break }
    }
    if (!achada) throw new Falha(404, "Rota não encontrada na demonstração.")

    let u: Usuario | null = null
    if (achada.acesso !== "publico") {
      const auth = AxiosHeaders.from(config.headers).get("Authorization")
      const token = String(auth || "").replace(/^Bearer /, "")
      u = db().usuarios.find((x) => tokenDe(x) === token && x.status === "ACTIVE") || null
      if (!u) throw new Falha(401, "Sessão expirada. Entre de novo.")
      if (achada.acesso === "cliente" && !u.companyId) throw new Falha(403, "Esta área é dos clientes.")
      if (achada.acesso === "equipe" && u.role !== "equipe") throw new Falha(403, "Esta área é da equipe.")
    }
    return responde(200, achada.fn({ u, p, corpo: leCorpo(config.data), query }))
  } catch (e) {
    if (e instanceof Falha) return falha(e.status, e.message)
    throw e
  }
}
