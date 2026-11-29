"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import { copiaLink } from "@/lib/utils"
import DashboardLayout from "@/components/dashboard-layout"
import { ConversaTicket } from "@/components/conversa-ticket"
import type { Site } from "@/components/cartao-site"
import type { Fatura } from "@/components/pagamento"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Copy, Plus, Building2, LifeBuoy, ArrowLeft, Link2, Check, LayoutDashboard, MessageCircle, RefreshCw,
  AlertTriangle, Globe, Loader2, Trash2, ExternalLink,
} from "lucide-react"
import { toast } from "sonner"
import { real, dataBR, dataHora, ha, diasAte, whatsappLink, STATUS_FATURA, STATUS_POST, STATUS_TICKET } from "@/lib/formato"
import { marca } from "@/config/marca"

// Área da equipe: dinheiro do mês, clientes, convites, cobrança, sites, posts e solicitações.

type Empresa = {
  id: number; name: string; plan: string | null; planValue: number | null; activeUsers: number; invitedUsers: number
  openTickets: number; overdueInvoices: number; sitesUp: boolean | null; billingActive: boolean
}
type Pendente = Fatura & { companyId: number; companyName: string; contact: string | null; whatsapp: string | null; daysLate: number }
type SiteEmpresa = Site & { companyId: number; companyName: string }
type Visao = {
  mrr: number; activeClients: number; receivedThisMonth: number; openAmount: number; openTickets: number
  postsWithChanges: number; pixEnabled: boolean; pending: Pendente[]; sitesDown: SiteEmpresa[]; expiring: SiteEmpresa[]
}

// Planos e valores sugeridos no cadastro de cliente (config/marca.ts).
const PLANOS: Record<string, number | null> = Object.fromEntries(marca.planos.map((p) => [p.nome, p.preco]))
const PLANO_PADRAO = marca.planos[0]
const campo = "bg-black/20 border-white/10 text-white"
const aba = "data-[state=active]:bg-white/10 data-[state=active]:text-white text-slate-400"

/** Roda uma ação da API com aviso de erro e, se der certo, recarrega a tela. */
async function age(fn: () => Promise<unknown>, depois: () => unknown, ok?: string) {
  try {
    await fn()
    if (ok) toast.success(ok)
    await depois()
    return true
  } catch (e) {
    toast.error(mensagemErro(e))
    return false
  }
}

export default function AdminPage() {
  const [aberta, setAberta] = useState<number | null>(null)
  const [versao, setVersao] = useState(0)
  const recarrega = () => setVersao((v) => v + 1)

  if (aberta) {
    return (
      <DashboardLayout>
        <DetalheEmpresa id={aberta} voltar={() => { setAberta(null); recarrega() }} />
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-6xl">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white mb-2">{marca.nome}</h1>
            <p className="text-slate-400">Clientes, cobrança, sites e solicitações num lugar só.</p>
          </div>
          <NovoCliente aoCriar={recarrega} />
        </div>

        <Tabs defaultValue="geral">
          <TabsList className="glass-card h-auto p-1 flex-wrap">
            <TabsTrigger value="geral" className={aba}><LayoutDashboard className="w-4 h-4 mr-2" /> Visão geral</TabsTrigger>
            <TabsTrigger value="clientes" className={aba}><Building2 className="w-4 h-4 mr-2" /> Clientes</TabsTrigger>
            <TabsTrigger value="tickets" className={aba}><LifeBuoy className="w-4 h-4 mr-2" /> Solicitações</TabsTrigger>
          </TabsList>
          <TabsContent value="geral" className="mt-6"><VisaoGeral versao={versao} abrir={setAberta} /></TabsContent>
          <TabsContent value="clientes" className="mt-6"><ListaClientes versao={versao} abrir={setAberta} /></TabsContent>
          <TabsContent value="tickets" className="mt-6"><Solicitacoes /></TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}

// ---------- Visão geral ----------

function Numero({ rotulo, valor, detalhe, cor = "text-white" }: { rotulo: string; valor: string; detalhe?: string; cor?: string }) {
  return (
    <Card className="glass-card">
      <CardContent className="p-5">
        <p className="text-sm text-slate-400">{rotulo}</p>
        <p className={`text-2xl font-semibold mt-1 ${cor}`}>{valor}</p>
        {detalhe && <p className="text-xs text-slate-500 mt-1">{detalhe}</p>}
      </CardContent>
    </Card>
  )
}

function VisaoGeral({ versao, abrir }: { versao: number; abrir: (id: number) => void }) {
  const [v, setV] = useState<Visao | null>(null)
  const carrega = () => api.get("/admin/overview").then((r) => setV(r.data)).catch((e) => toast.error(mensagemErro(e)))
  useEffect(() => { carrega() }, [versao])

  if (!v) return <Loader2 className="w-6 h-6 animate-spin text-slate-500" />

  const informados = v.pending.filter((f) => f.status === "REVIEW")
  const atrasados = v.pending.filter((f) => f.status === "OVERDUE")

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Numero rotulo="Receita mensal" valor={real(v.mrr)} detalhe={`${v.activeClients} ${v.activeClients === 1 ? "cliente pagante" : "clientes pagantes"}`} />
        <Numero rotulo="Recebido este mês" valor={real(v.receivedThisMonth)} cor="text-emerald-400" />
        <Numero rotulo="Em aberto" valor={real(v.openAmount)} detalhe={atrasados.length ? `${atrasados.length} atrasada(s)` : "nada atrasado"} cor={atrasados.length ? "text-red-400" : "text-white"} />
        <Numero rotulo="Solicitações abertas" valor={String(v.openTickets)} detalhe={v.postsWithChanges ? `${v.postsWithChanges} post(s) com ajuste pedido` : undefined} />
      </div>

      {!v.pixEnabled && (
        <p className="text-sm text-yellow-200 p-3 rounded-lg border border-yellow-900/50 bg-yellow-900/10">
          O Pix do portal está desligado: os clientes veem &quot;Combinar pelo WhatsApp&quot; no lugar do QR Code. Para ligar, preencha PIX_CHAVE, PIX_NOME e PIX_CIDADE nas variáveis de ambiente da API (veja api/.env.example).
        </p>
      )}

      {informados.length > 0 && (
        <Card className="glass-card">
          <CardHeader><CardTitle className="text-base">Pagamentos informados pelo cliente</CardTitle><CardDescription className="text-slate-500">Confira no extrato e confirme.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {informados.map((f) => (
              <LinhaCobranca key={f.id} f={f} abrir={abrir} depois={carrega}>
                <Button size="sm" className="bg-green-600 hover:bg-green-500" onClick={() => age(() => api.patch(`/admin/invoices/${f.id}`, { status: "PAID" }), carrega, "Baixa confirmada")}>
                  <Check className="w-4 h-4 mr-1" /> Confirmar
                </Button>
                <Button size="sm" variant="ghost" className="text-slate-400" onClick={() => age(() => api.patch(`/admin/invoices/${f.id}`, { status: "PENDING" }), carrega, "Voltou para em aberto")}>Não caiu</Button>
              </LinhaCobranca>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Atrasados</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {atrasados.length === 0 ? <p className="text-sm text-slate-500">Ninguém atrasado.</p> : atrasados.map((f) => (
            <LinhaCobranca key={f.id} f={f} abrir={abrir} depois={carrega}>
              {f.whatsapp && (
                <Button size="sm" variant="outline" className="border-white/10" asChild>
                  <a href={whatsappLink(f.whatsapp, `Olá${f.contact ? `, ${f.contact.split(" ")[0]}` : ""}! Tudo bem? Passando para lembrar da fatura de ${real(f.amount)} que venceu em ${dataBR(f.dueDate)}. Dá para pagar pelo Pix no portal: ${marca.urlPortal.replace(/^https?:\/\//, "")}`)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="w-4 h-4 mr-1" /> Cobrar
                  </a>
                </Button>
              )}
              <Button size="sm" variant="ghost" className="text-slate-400" onClick={() => age(() => api.patch(`/admin/invoices/${f.id}`, { status: "PAID" }), carrega, "Baixa dada")}>Marcar paga</Button>
            </LinhaCobranca>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="glass-card">
          <CardHeader><CardTitle className="text-base">Sites fora do ar</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {v.sitesDown.length === 0 ? <p className="text-sm text-slate-500">Todos no ar.</p> : v.sitesDown.map((s) => (
              <button key={s.id} onClick={() => abrir(s.companyId)} className="w-full text-left p-3 rounded-lg bg-red-900/10 border border-red-900/40 hover:bg-red-900/20">
                <p className="text-sm text-red-200 flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {s.companyName} · {s.url?.replace(/^https?:\/\//, "")}</p>
                <p className="text-xs text-slate-400">fora desde {dataHora(s.downSince)} · código {s.statusCode ?? "sem resposta"}</p>
              </button>
            ))}
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardHeader><CardTitle className="text-base">Vencendo em breve</CardTitle><CardDescription className="text-slate-500">Cadeado em até 15 dias, domínio em até 30.</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            {v.expiring.length === 0 ? <p className="text-sm text-slate-500">Nada vencendo.</p> : v.expiring.map((s) => (
              <button key={s.id} onClick={() => abrir(s.companyId)} className="w-full text-left p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10">
                <p className="text-sm text-slate-200">{s.companyName} · {s.url?.replace(/^https?:\/\//, "")}</p>
                <p className="text-xs text-orange-300">
                  {[s.sslExpiresAt && (diasAte(s.sslExpiresAt) ?? 99) < 15 ? `cadeado vence ${dataBR(s.sslExpiresAt)}` : null,
                    s.domainExpiresAt && (diasAte(s.domainExpiresAt) ?? 99) < 30 ? `domínio vence ${dataBR(s.domainExpiresAt)}` : null].filter(Boolean).join(" · ")}
                </p>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function LinhaCobranca({ f, abrir, children }: { f: Pendente; abrir: (id: number) => void; depois: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-lg bg-black/20 border border-white/5">
      <button className="text-left min-w-0" onClick={() => abrir(f.companyId)}>
        <p className="text-white truncate">{f.companyName} · {real(f.amount)}</p>
        <p className="text-xs text-slate-500">
          {f.description || "Fatura"} · venceu {dataBR(f.dueDate)}{f.status === "OVERDUE" ? ` · ${f.daysLate} dia(s) de atraso` : ""}
          {f.reportedAt ? ` · cliente avisou ${ha(f.reportedAt)}` : ""}
        </p>
      </button>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  )
}

// ---------- Clientes ----------

function ListaClientes({ versao, abrir }: { versao: number; abrir: (id: number) => void }) {
  const [empresas, setEmpresas] = useState<Empresa[] | null>(null)
  useEffect(() => { api.get("/admin/companies").then((r) => setEmpresas(r.data)).catch((e) => toast.error(mensagemErro(e))) }, [versao])

  if (!empresas) return <Loader2 className="w-6 h-6 animate-spin text-slate-500" />

  return (
    <Card className="glass-card">
      <CardContent className="pt-6 overflow-x-auto">
        {empresas.length === 0 ? (
          <p className="text-slate-500">Nenhum cliente ainda. Comece em “Novo cliente”.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5">
                <TableHead>Empresa</TableHead>
                <TableHead>Plano</TableHead>
                <TableHead>Acesso</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Cobrança</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {empresas.map((e) => (
                <TableRow key={e.id} className="border-white/5 hover:bg-white/5 cursor-pointer" onClick={() => abrir(e.id)}>
                  <TableCell className="font-medium text-white">{e.name}{e.openTickets > 0 && <Badge className="ml-2 bg-orange-500/10 text-orange-400">{e.openTickets} solicitação(ões)</Badge>}</TableCell>
                  <TableCell>{e.plan || "—"} <span className="text-slate-500">{real(e.planValue)}</span></TableCell>
                  <TableCell>
                    {e.activeUsers > 0 ? <Badge className="bg-green-500/10 text-green-500">{e.activeUsers} ativo(s)</Badge> : <Badge className="bg-yellow-500/10 text-yellow-500">Convite pendente</Badge>}
                  </TableCell>
                  <TableCell>
                    {e.sitesUp === null ? <span className="text-slate-500">—</span> : e.sitesUp ? <Badge className="bg-emerald-500/10 text-emerald-400">No ar</Badge> : <Badge className="bg-red-500/10 text-red-400">Fora do ar</Badge>}
                  </TableCell>
                  <TableCell>
                    {e.overdueInvoices > 0 ? <Badge className="bg-red-500/10 text-red-400">{e.overdueInvoices} atrasada(s)</Badge>
                      : e.billingActive ? <span className="text-slate-400 text-sm">automática</span> : <span className="text-slate-500 text-sm">manual</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function LinkConvite({ link, whatsapp, nome }: { link: string; whatsapp?: string; nome?: string }) {
  const temWhats = !!whatsapp?.replace(/\D/g, "")
  const msg = `Olá${nome ? `, ${nome.split(" ")[0]}` : ""}! Aqui é da ${marca.nome}. Este é o seu acesso ao portal, onde você acompanha o seu site: ${link}\nÉ só abrir, criar sua senha e pronto. O link vale por 7 dias.`
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">Mande este link para o cliente. Ele vale por 7 dias e só funciona uma vez.</p>
      <Input readOnly value={link} className={campo} onFocus={(e) => e.target.select()} />
      <div className="grid gap-2 sm:grid-cols-2">
        {temWhats && (
          <Button className="bg-green-600 hover:bg-green-500 text-white" asChild>
            <a href={whatsappLink(whatsapp!, msg)} target="_blank" rel="noopener noreferrer"><MessageCircle className="w-4 h-4 mr-2" /> Enviar no WhatsApp</a>
          </Button>
        )}
        <Button className={temWhats ? "" : "sm:col-span-2"} onClick={() => copiaLink(link)}><Copy className="w-4 h-4 mr-2" /> Copiar link</Button>
      </div>
    </div>
  )
}

function NovoCliente({ aoCriar }: { aoCriar: () => void }) {
  const vazio = { name: "", contactName: "", email: "", whatsapp: "", plan: PLANO_PADRAO?.nome || "", planValue: PLANO_PADRAO?.preco ? String(PLANO_PADRAO.preco) : "", billingDay: "10", billingStart: "", billingActive: true }
  const [aberto, setAberto] = useState(false)
  const [f, setF] = useState(vazio)
  const [link, setLink] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const cria = async () => {
    setEnviando(true)
    try {
      const r = await api.post("/admin/companies", { ...f, planValue: f.planValue ? Number(f.planValue) : null, billingDay: Number(f.billingDay) || null })
      setLink(r.data.inviteUrl)
      aoCriar()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); if (!v) { setF(vazio); setLink(null) } }}>
      <DialogTrigger asChild>
        <Button className="bg-white text-black hover:bg-slate-200"><Plus className="w-4 h-4 mr-2" /> Novo cliente</Button>
      </DialogTrigger>
      <DialogContent className="glass-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{link ? "Cliente cadastrado" : "Novo cliente"}</DialogTitle>
          {!link && <DialogDescription className="text-slate-400">O responsável recebe um convite para criar a senha.</DialogDescription>}
        </DialogHeader>
        {link ? <LinkConvite link={link} whatsapp={f.whatsapp} nome={f.contactName} /> : (
          <>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2"><Label>Empresa</Label><Input className={campo} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2"><Label>Responsável</Label><Input className={campo} value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} /></div>
                <div className="grid gap-2"><Label>WhatsApp</Label><Input className={campo} placeholder="(11) 90000-0000" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></div>
              </div>
              <div className="grid gap-2"><Label>E-mail do responsável (vira o login)</Label><Input type="email" className={campo} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Plano</Label>
                  <Select value={f.plan} onValueChange={(v) => setF({ ...f, plan: v, planValue: PLANOS[v] ? String(PLANOS[v]) : "" })}>
                    <SelectTrigger className={campo}><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                      {Object.keys(PLANOS).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2"><Label>Valor mensal (R$)</Label><Input type="number" className={campo} value={f.planValue} onChange={(e) => setF({ ...f, planValue: e.target.value })} /></div>
              </div>
              <div className="rounded-lg border border-white/10 p-3 space-y-3">
                <label className="flex items-center gap-2 text-sm text-slate-200">
                  <input type="checkbox" checked={f.billingActive} onChange={(e) => setF({ ...f, billingActive: e.target.checked })} /> Gerar a mensalidade sozinho todo mês
                </label>
                {f.billingActive && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2"><Label>Dia do vencimento</Label><Input type="number" min={1} max={28} className={campo} value={f.billingDay} onChange={(e) => setF({ ...f, billingDay: e.target.value })} /></div>
                    <div className="grid gap-2"><Label>Primeira cobrança a partir de</Label><Input type="date" className={campo} value={f.billingStart} onChange={(e) => setF({ ...f, billingStart: e.target.value })} /></div>
                    <p className="col-span-2 text-xs text-slate-500">Deixe a data vazia para cobrar já neste mês. Para dar o primeiro mês grátis, escolha uma data do mês que vem. A fatura aparece no portal 10 dias antes de vencer.</p>
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button disabled={enviando || !f.name || !f.email} onClick={cria}>Cadastrar e gerar convite</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ---------- Detalhe do cliente ----------

type Detalhe = {
  id: number; name: string; cnpj: string | null; website: string | null; instagram: string | null; onboarded: boolean
  plan: string | null; planValue: number | null; websiteStatus: string | null; campaignsStatus: string | null
  whatsapp: string | null; billingDay: number | null; billingStart: string | null; billingActive: boolean
  users: { id: number; name: string | null; email: string; role: string; status: string }[]
  invoices: (Fatura & { automatic: boolean })[]
  websites: Site[]
  updates: { id: number; websiteId: number | null; title: string; description: string | null; date: string }[]
  posts: { id: number; imageUrl: string; caption: string | null; status: string; feedback: string | null; scheduledFor: string | null }[]
}

function DetalheEmpresa({ id, voltar }: { id: number; voltar: () => void }) {
  const [d, setD] = useState<Detalhe | null>(null)

  const carrega = () => api.get(`/admin/companies/${id}`).then((r) => setD(r.data)).catch((e) => toast.error(mensagemErro(e)))
  useEffect(() => { carrega() }, [id])

  if (!d) return <Loader2 className="w-6 h-6 animate-spin text-slate-500" />

  const remove = async () => {
    if (!window.confirm(`Apagar ${d.name} e tudo dela (acessos, faturas, sites, posts)? Não dá para desfazer.`)) return
    if (await age(() => api.delete(`/admin/companies/${id}`), () => {}, "Cliente apagado")) voltar()
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Button variant="ghost" className="text-slate-400 -ml-3 mb-2" onClick={voltar}><ArrowLeft className="w-4 h-4 mr-2" /> Voltar</Button>
          <h1 className="text-3xl font-bold tracking-tight text-white">{d.name}</h1>
          <p className="text-slate-500 text-sm">{[d.plan && `Plano ${d.plan}`, d.cnpj, d.instagram].filter(Boolean).join(" · ") || (d.onboarded ? "" : "Cliente ainda não preencheu o cadastro.")}</p>
        </div>
        {d.whatsapp && (
          <Button variant="outline" className="border-white/10" asChild>
            <a href={whatsappLink(d.whatsapp)} target="_blank" rel="noopener noreferrer"><MessageCircle className="w-4 h-4 mr-2" /> WhatsApp</a>
          </Button>
        )}
      </div>

      <Tabs defaultValue="cobranca">
        <TabsList className="glass-card h-auto p-1 flex-wrap">
          <TabsTrigger value="cobranca" className={aba}>Cobrança</TabsTrigger>
          <TabsTrigger value="sites" className={aba}>Sites e histórico</TabsTrigger>
          <TabsTrigger value="posts" className={aba}>Posts</TabsTrigger>
          <TabsTrigger value="acessos" className={aba}>Acessos e dados</TabsTrigger>
        </TabsList>
        <TabsContent value="cobranca" className="mt-6"><AbaCobranca d={d} carrega={carrega} /></TabsContent>
        <TabsContent value="sites" className="mt-6"><AbaSites d={d} carrega={carrega} /></TabsContent>
        <TabsContent value="posts" className="mt-6"><AbaPosts d={d} carrega={carrega} /></TabsContent>
        <TabsContent value="acessos" className="mt-6"><AbaAcessos d={d} carrega={carrega} remove={remove} /></TabsContent>
      </Tabs>
    </div>
  )
}

function AbaCobranca({ d, carrega }: { d: Detalhe; carrega: () => void }) {
  const [plano, setPlano] = useState({
    plan: d.plan || "", planValue: d.planValue ? String(d.planValue) : "", billingDay: d.billingDay ? String(d.billingDay) : "",
    billingStart: d.billingStart || "", billingActive: d.billingActive,
  })
  const [fatura, setFatura] = useState({ description: "", amount: "", dueDate: "", payUrl: "" })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Plano e mensalidade</CardTitle></CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2"><Label>Plano</Label><Input className={campo} value={plano.plan} onChange={(e) => setPlano({ ...plano, plan: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Valor mensal (R$)</Label><Input type="number" className={campo} value={plano.planValue} onChange={(e) => setPlano({ ...plano, planValue: e.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={plano.billingActive} onChange={(e) => setPlano({ ...plano, billingActive: e.target.checked })} /> Gerar a mensalidade sozinho
          </label>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2"><Label>Dia do vencimento</Label><Input type="number" min={1} max={28} className={campo} value={plano.billingDay} onChange={(e) => setPlano({ ...plano, billingDay: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Cobrar a partir de</Label><Input type="date" className={campo} value={plano.billingStart} onChange={(e) => setPlano({ ...plano, billingStart: e.target.value })} /></div>
          </div>
          <Button variant="outline" className="border-white/10"
            onClick={() => age(() => api.patch(`/admin/companies/${d.id}`, { ...plano, planValue: plano.planValue ? Number(plano.planValue) : null, billingDay: Number(plano.billingDay) || null }), carrega, "Salvo")}>
            <Check className="w-4 h-4 mr-2" /> Salvar
          </Button>
          <p className="text-xs text-slate-500">Com a mensalidade automática, a fatura do mês aparece no portal 10 dias antes de vencer, com Pix.</p>
        </CardContent>
      </Card>

      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Faturas</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {d.invoices.length === 0 && <p className="text-sm text-slate-500">Nenhuma fatura ainda.</p>}
          {d.invoices.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 flex-wrap text-sm p-3 rounded-lg bg-black/20 border border-white/5">
              <div>
                <p className="text-slate-200">{f.description || "Fatura"} · {real(f.amount)}</p>
                <p className="text-xs text-slate-500">vence {dataBR(f.dueDate)}{f.paidAt ? ` · paga ${dataBR(f.paidAt)}` : ""}{f.automatic ? " · automática" : ""}</p>
              </div>
              <div className="flex items-center gap-1">
                <Badge className={STATUS_FATURA[f.status]?.cor}>{STATUS_FATURA[f.status]?.rotulo}</Badge>
                {f.status !== "PAID" ? (
                  <Button size="sm" variant="ghost" onClick={() => age(() => api.patch(`/admin/invoices/${f.id}`, { status: "PAID" }), carrega, "Baixa dada")}>Marcar paga</Button>
                ) : (
                  <Button size="sm" variant="ghost" className="text-slate-500" onClick={() => age(() => api.patch(`/admin/invoices/${f.id}`, { status: "PENDING" }), carrega)}>Desfazer</Button>
                )}
                <Button size="icon" variant="ghost" className="text-red-400" aria-label="Excluir fatura" onClick={() => age(() => api.delete(`/admin/invoices/${f.id}`), carrega)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/5">
            <Input className={campo} placeholder="Descrição (ex.: criação do site)" value={fatura.description} onChange={(e) => setFatura({ ...fatura, description: e.target.value })} />
            <Input type="number" className={campo} placeholder="Valor (R$)" value={fatura.amount} onChange={(e) => setFatura({ ...fatura, amount: e.target.value })} />
            <Input type="date" className={campo} value={fatura.dueDate} onChange={(e) => setFatura({ ...fatura, dueDate: e.target.value })} />
            <Input className={campo} placeholder="Link de pagamento (opcional)" value={fatura.payUrl} onChange={(e) => setFatura({ ...fatura, payUrl: e.target.value })} />
          </div>
          <Button variant="outline" className="border-white/10 w-full" disabled={!fatura.amount || !fatura.dueDate}
            onClick={() => age(async () => { await api.post(`/admin/companies/${d.id}/invoices`, fatura); setFatura({ description: "", amount: "", dueDate: "", payUrl: "" }) }, carrega, "Fatura lançada")}>
            <Plus className="w-4 h-4 mr-2" /> Lançar fatura avulsa
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function AbaSites({ d, carrega }: { d: Detalhe; carrega: () => void }) {
  const [site, setSite] = useState({ name: "", url: "" })
  const [nova, setNova] = useState({ title: "", description: "", websiteId: "" })
  const [conferindo, setConferindo] = useState<number | null>(null)
  const [vinculando, setVinculando] = useState(false)

  const confere = async (id: number) => {
    setConferindo(id)
    try {
      const r = await api.post(`/admin/websites/${id}/check`)
      toast.success(r.data.pagespeed ? "Conferido e medido no Google." : "Conferido. A nota do Google não veio (sem cota: configure PAGESPEED_KEY).")
      await carrega()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setConferindo(null)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Sites</CardTitle><CardDescription className="text-slate-500">Conferidos a cada 5 minutos; nota do Google toda semana.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {d.websites.map((s) => (
            <div key={s.id} className="p-3 rounded-lg bg-black/20 border border-white/5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-white truncate flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${s.isUp === null ? "bg-slate-500" : s.isUp ? "bg-emerald-500" : "bg-red-500"}`} /> {s.name}
                  </p>
                  {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-500 hover:text-white inline-flex items-center gap-1">{s.url.replace(/^https?:\/\//, "")} <ExternalLink className="w-3 h-3" /></a>}
                </div>
                <div className="flex items-center gap-1">
                  {s.url && <Button size="sm" variant="ghost" disabled={conferindo === s.id} onClick={() => confere(s.id)}>{conferindo === s.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}</Button>}
                  <Button size="icon" variant="ghost" className="text-red-400" aria-label="Excluir site" onClick={() => age(() => api.delete(`/admin/websites/${s.id}`), carrega)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                {s.responseMs ? `${s.responseMs} ms` : "—"} · conferido {ha(s.checkedAt)} · nota {s.performanceScore ?? "—"} · cadeado {dataBR(s.sslExpiresAt)} · domínio {dataBR(s.domainExpiresAt)}
              </p>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/5">
            <Input className={campo} placeholder="Nome (ex.: Site principal)" value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} />
            <Input className={campo} placeholder="endereco.com.br" value={site.url} onChange={(e) => setSite({ ...site, url: e.target.value })} />
          </div>
          <Button variant="outline" className="border-white/10 w-full" disabled={!site.name || vinculando}
            onClick={async () => { setVinculando(true); await age(async () => { await api.post(`/admin/companies/${d.id}/websites`, site); setSite({ name: "", url: "" }) }, carrega, "Site vinculado e conferido"); setVinculando(false) }}>
            {vinculando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Globe className="w-4 h-4 mr-2" />} Vincular site
          </Button>
        </CardContent>
      </Card>

      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Histórico de alterações</CardTitle><CardDescription className="text-slate-500">O cliente vê isto no painel. Registre cada mudança, até as pequenas.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3">
            <Input className={campo} placeholder="O que foi feito (ex.: trocamos o telefone do rodapé)" value={nova.title} onChange={(e) => setNova({ ...nova, title: e.target.value })} />
            <Textarea className={campo} placeholder="Detalhes (opcional)" value={nova.description} onChange={(e) => setNova({ ...nova, description: e.target.value })} />
            {d.websites.length > 1 && (
              <Select value={nova.websiteId} onValueChange={(v) => setNova({ ...nova, websiteId: v })}>
                <SelectTrigger className={campo}><SelectValue placeholder="Qual site?" /></SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                  {d.websites.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button variant="outline" className="border-white/10" disabled={!nova.title}
              onClick={() => age(async () => {
                await api.post(`/admin/companies/${d.id}/updates`, { ...nova, websiteId: nova.websiteId ? Number(nova.websiteId) : d.websites[0]?.id ?? null })
                setNova({ title: "", description: "", websiteId: "" })
              }, carrega, "Registrado")}>
              <Plus className="w-4 h-4 mr-2" /> Registrar alteração
            </Button>
          </div>
          <ul className="space-y-2 pt-3 border-t border-white/5">
            {d.updates.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-2 text-sm">
                <div><p className="text-slate-200">{a.title}</p><p className="text-xs text-slate-500">{dataBR(a.date)}</p></div>
                <Button size="icon" variant="ghost" className="text-red-400 shrink-0" aria-label="Apagar registro" onClick={() => age(() => api.delete(`/admin/updates/${a.id}`), carrega)}><Trash2 className="w-4 h-4" /></Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

function AbaPosts({ d, carrega }: { d: Detalhe; carrega: () => void }) {
  const [novo, setNovo] = useState({ imageUrl: "", caption: "", scheduledFor: "" })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <Card className="glass-card h-fit">
        <CardHeader><CardTitle className="text-base">Novo post para aprovar</CardTitle><CardDescription className="text-slate-500">Cole o link da imagem (Drive público, Canva, site…).</CardDescription></CardHeader>
        <CardContent className="grid gap-3">
          <Input className={campo} placeholder="https://… link da imagem" value={novo.imageUrl} onChange={(e) => setNovo({ ...novo, imageUrl: e.target.value })} />
          <Textarea className={`${campo} min-h-[120px]`} placeholder="Legenda" value={novo.caption} onChange={(e) => setNovo({ ...novo, caption: e.target.value })} />
          <div className="grid gap-2"><Label>Data de publicação</Label><Input type="datetime-local" className={campo} value={novo.scheduledFor} onChange={(e) => setNovo({ ...novo, scheduledFor: e.target.value })} /></div>
          <Button variant="outline" className="border-white/10" disabled={!novo.imageUrl}
            onClick={() => age(async () => { await api.post(`/admin/companies/${d.id}/posts`, novo); setNovo({ imageUrl: "", caption: "", scheduledFor: "" }) }, carrega, "Post enviado para aprovação")}>
            <Plus className="w-4 h-4 mr-2" /> Enviar para aprovação
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {d.posts.length === 0 && <p className="text-sm text-slate-500">Nenhum post ainda.</p>}
        {d.posts.map((p) => (
          <Card key={p.id} className="glass-card overflow-hidden">
            <div className="relative aspect-square bg-white/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.imageUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
              <Badge className={`absolute top-2 right-2 ${STATUS_POST[p.status]?.cor}`}>{p.status === "PENDING_APPROVAL" ? "Esperando o cliente" : STATUS_POST[p.status]?.rotulo}</Badge>
            </div>
            <CardContent className="p-3 space-y-2 text-sm">
              {p.scheduledFor && <p className="text-xs text-slate-500">{dataHora(p.scheduledFor)}</p>}
              <p className="text-slate-300 line-clamp-2">{p.caption}</p>
              {p.feedback && <p className="text-xs text-orange-300">Pedido do cliente: {p.feedback}</p>}
              <div className="flex gap-1 flex-wrap">
                {p.status === "CHANGES_REQUESTED" && (
                  <Button size="sm" variant="outline" className="border-white/10" onClick={() => {
                    const url = window.prompt("Link da imagem corrigida (deixe como está se mudou só a legenda):", p.imageUrl)
                    if (url === null) return
                    const legenda = window.prompt("Legenda:", p.caption || "")
                    if (legenda === null) return
                    age(() => api.patch(`/admin/posts/${p.id}`, { imageUrl: url, caption: legenda, status: "PENDING_APPROVAL" }), carrega, "Reenviado para aprovação")
                  }}>Corrigir e reenviar</Button>
                )}
                {p.status === "APPROVED" && <Button size="sm" variant="outline" className="border-white/10" onClick={() => age(() => api.patch(`/admin/posts/${p.id}`, { status: "PUBLISHED" }), carrega)}>Marcar publicado</Button>}
                <Button size="icon" variant="ghost" className="text-red-400" aria-label="Apagar post" onClick={() => age(() => api.delete(`/admin/posts/${p.id}`), carrega)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function AbaAcessos({ d, carrega, remove }: { d: Detalhe; carrega: () => void; remove: () => void }) {
  const [link, setLink] = useState<string | null>(null)
  const [dados, setDados] = useState({ name: d.name, whatsapp: d.whatsapp || "", websiteStatus: d.websiteStatus || "", campaignsStatus: d.campaignsStatus || "" })
  const [convite, setConvite] = useState({ name: "", email: "" })

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Acessos</CardTitle><CardDescription className="text-slate-400">Gere um link novo se o anterior venceu ou se perdeu.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {d.users.map((u) => (
            <div key={u.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-black/20 border border-white/5">
              <div className="min-w-0">
                <p className="text-white truncate">{u.name || "—"} <span className="text-xs text-slate-500">{u.role === "admin" ? "responsável" : "membro"}</span></p>
                <p className="text-sm text-slate-500 truncate">{u.email}</p>
              </div>
              {u.status === "ACTIVE"
                ? <Badge className="bg-green-500/10 text-green-500">Ativo</Badge>
                : <Button size="sm" variant="outline" className="border-white/10" onClick={() => age(async () => setLink((await api.post(`/admin/companies/${d.id}/invite`, { email: u.email, role: u.role === "admin" ? "admin" : "member" })).data.inviteUrl), carrega)}>
                    <Link2 className="w-4 h-4 mr-1" /> Novo link
                  </Button>}
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/5">
            <Input className={campo} placeholder="Nome" value={convite.name} onChange={(e) => setConvite({ ...convite, name: e.target.value })} />
            <Input type="email" className={campo} placeholder="E-mail" value={convite.email} onChange={(e) => setConvite({ ...convite, email: e.target.value })} />
          </div>
          <Button variant="outline" className="border-white/10 w-full" disabled={!convite.email}
            onClick={() => age(async () => { setLink((await api.post(`/admin/companies/${d.id}/invite`, { ...convite, role: "member" })).data.inviteUrl); setConvite({ name: "", email: "" }) }, carrega)}>
            <Plus className="w-4 h-4 mr-2" /> Convidar mais alguém da empresa
          </Button>
          {link && <LinkConvite link={link} />}
        </CardContent>
      </Card>

      <Card className="glass-card">
        <CardHeader><CardTitle className="text-base">Dados do cliente</CardTitle></CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2"><Label>Empresa</Label><Input className={campo} value={dados.name} onChange={(e) => setDados({ ...dados, name: e.target.value })} /></div>
          <div className="grid gap-2"><Label>WhatsApp (usado no botão Cobrar)</Label><Input className={campo} value={dados.whatsapp} onChange={(e) => setDados({ ...dados, whatsapp: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2"><Label>Status do site (sem site vinculado)</Label><Input className={campo} placeholder="Em construção" value={dados.websiteStatus} onChange={(e) => setDados({ ...dados, websiteStatus: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Campanhas</Label><Input className={campo} placeholder="2 ativas" value={dados.campaignsStatus} onChange={(e) => setDados({ ...dados, campaignsStatus: e.target.value })} /></div>
          </div>
          <Button variant="outline" className="border-white/10" onClick={() => age(() => api.patch(`/admin/companies/${d.id}`, dados), carrega, "Salvo")}><Check className="w-4 h-4 mr-2" /> Salvar</Button>
          <Button variant="ghost" className="text-red-400 hover:text-red-300 hover:bg-red-500/10 justify-start" onClick={remove}><Trash2 className="w-4 h-4 mr-2" /> Apagar cliente</Button>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------- Solicitações ----------

type TicketAdmin = { id: number; title: string; category: string; status: string; description: string | null; date: string; user: string; company: string; comments: number }

function Solicitacoes() {
  const [lista, setLista] = useState<TicketAdmin[] | null>(null)
  const carrega = () => api.get("/admin/tickets").then((r) => setLista(r.data)).catch((e) => toast.error(mensagemErro(e)))
  useEffect(() => { carrega() }, [])

  if (!lista) return <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
  if (lista.length === 0) return <p className="text-slate-500">Nenhuma solicitação dos clientes.</p>

  return (
    <div className="grid gap-3">
      {lista.map((t) => (
        <Card key={t.id} className="glass-card">
          <CardContent className="pt-6 flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1 min-w-0">
              <p className="text-white font-medium">{t.title}</p>
              <p className="text-xs text-slate-500">{t.company} · {t.user} · {t.date} · {t.category}{t.comments ? ` · ${t.comments} mensagem(ns)` : ""}</p>
            </div>
            <div className="flex items-center gap-2">
              <Dialog onOpenChange={(v) => { if (!v) carrega() }}>
                <DialogTrigger asChild><Button size="sm" variant="outline" className="border-white/10"><MessageCircle className="w-4 h-4 mr-1" /> Responder</Button></DialogTrigger>
                <DialogContent className="bg-[#0a0a0a] border-white/10 text-slate-100 sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{t.title}</DialogTitle>
                    <DialogDescription className="text-slate-400">{t.company} · {STATUS_TICKET[t.status]?.rotulo}</DialogDescription>
                  </DialogHeader>
                  <ConversaTicket ticketId={t.id} descricao={t.description} />
                </DialogContent>
              </Dialog>
              <Select value={t.status} onValueChange={(v) => age(() => api.patch(`/admin/tickets/${t.id}`, { status: v }), carrega)}>
                <SelectTrigger className={`${campo} w-40`}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                  <SelectItem value="OPEN">Aberto</SelectItem>
                  <SelectItem value="IN_PROGRESS">Em andamento</SelectItem>
                  <SelectItem value="RESOLVED">Concluído</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
