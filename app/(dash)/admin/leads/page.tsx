"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import DashboardLayout from "@/components/dashboard-layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Eye, Loader2, MessageCircle, ExternalLink, Search, Globe, Hand, Mic } from "lucide-react"
import { toast } from "sonner"
import { ha, dataHora, whatsappLink } from "@/lib/formato"

// CRM da prospecção: as conversas do WhatsApp da empresa (Chatwoot) num quadro por etapa, atualizado sozinho.

type Lead = {
  id: number; conversa: number; empresa: string; telefone: string | null; prospeccao: boolean
  etapa: Etapa; etapaManual: boolean; etapaChatwoot: string | null; nota: string
  proposta: string | null; visitas: number; ultimaVisitaEm: string | null; aberturaEm: string | null
  retomadas: number; retomadaGravada: string | null; naoLidas: number; ultimaAtividadeEm: string | null
  suaVez: boolean; mensagensDela: number; mensagensNossas: number; ultimaDelaEm: string | null
  ultima: { de: "lead" | "equipe"; em: string; texto: string } | null; chatwoot: string
}
type Etapa = "sem_resposta" | "conversando" | "viu_proposta" | "negociando" | "cliente" | "perdido"
type Mensagem = { id: number; de: "lead" | "equipe"; em: string; texto: string; anexos: { tipo: string; url: string | null }[] }

const ETAPAS: { id: Etapa; rotulo: string; cor: string; dica: string }[] = [
  { id: "sem_resposta", rotulo: "Sem resposta", cor: "bg-slate-400", dica: "Recebeu a abertura e não respondeu" },
  { id: "conversando", rotulo: "Conversando", cor: "bg-sky-400", dica: "Respondeu, ainda não abriu a proposta" },
  { id: "viu_proposta", rotulo: "Viu a proposta", cor: "bg-violet-400", dica: "Abriu o link da proposta" },
  { id: "negociando", rotulo: "Negociando", cor: "bg-amber-400", dica: "Você marca: falando de preço ou reunião" },
  { id: "cliente", rotulo: "Cliente", cor: "bg-emerald-400", dica: "Você marca: fechou" },
  { id: "perdido", rotulo: "Perdido", cor: "bg-rose-400", dica: "Encerrada pela rotina ou marcada por você" },
]
const AUTOMATICA = "auto"
const INTERVALO = 20_000

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [configurado, setConfigurado] = useState(true)
  const [lidoEm, setLidoEm] = useState<string | null>(null)
  const [busca, setBusca] = useState("")
  const [soProspeccao, setSoProspeccao] = useState(true)
  const [soSuaVez, setSoSuaVez] = useState(false)
  const [aberto, setAberto] = useState<number | null>(null)
  const [novos, setNovos] = useState<Set<number>>(new Set())
  const [, setTique] = useState(0)
  const anterior = useRef<Map<number, string | null> | null>(null)

  const carrega = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/leads")
      setConfigurado(data.configurado)
      setLidoEm(data.lidoEm)
      const lista: Lead[] = data.leads
      // Quem teve mensagem nova do lead desde a última leitura acende e ganha um aviso.
      if (anterior.current) {
        const mudou = lista.filter((l) => l.ultimaDelaEm && l.ultimaDelaEm !== anterior.current!.get(l.id))
        if (mudou.length) {
          setNovos(new Set(mudou.map((l) => l.id)))
          for (const l of mudou.slice(0, 3)) toast(`${l.empresa} respondeu`, { description: l.ultima?.texto })
        }
      }
      anterior.current = new Map(lista.map((l) => [l.id, l.ultimaDelaEm]))
      setLeads(lista)
    } catch (e) {
      toast.error(mensagemErro(e))
    }
  }, [])

  useEffect(() => {
    const t0 = setTimeout(carrega, 0)
    const t = setInterval(() => { if (document.visibilityState === "visible") carrega() }, INTERVALO)
    const r = setInterval(() => setTique((n) => n + 1), 5000) // mantém o "atualizado há" em dia
    const volta = () => document.visibilityState === "visible" && carrega()
    document.addEventListener("visibilitychange", volta)
    return () => { clearTimeout(t0); clearInterval(t); clearInterval(r); document.removeEventListener("visibilitychange", volta) }
  }, [carrega])

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return (leads || [])
      .filter((l) => (!soProspeccao || l.prospeccao) && (!soSuaVez || l.suaVez))
      .filter((l) => !q || l.empresa.toLowerCase().includes(q) || (l.telefone || "").includes(q.replace(/\D/g, "") || "§"))
      .sort((a, b) => Number(b.suaVez) - Number(a.suaVez) || (b.ultimaAtividadeEm || "").localeCompare(a.ultimaAtividadeEm || ""))
  }, [leads, busca, soProspeccao, soSuaVez])

  const base = (leads || []).filter((l) => !soProspeccao || l.prospeccao)
  const suaVez = base.filter((l) => l.suaVez).length
  const lead = leads?.find((l) => l.id === aberto) || null

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Leads</h1>
            <p className="text-slate-400 flex items-center gap-2">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" />
              </span>
              Ao vivo do WhatsApp · {lidoEm ? `atualizado ${ha(lidoEm)}` : "carregando"}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Contador valor={suaVez} rotulo="sua vez" destaque={suaVez > 0} onClick={() => setSoSuaVez((v) => !v)} ativo={soSuaVez} />
            <Contador valor={base.filter((l) => l.etapa === "viu_proposta" || l.etapa === "negociando").length} rotulo="quentes" />
            <Contador valor={base.filter((l) => l.etapa === "cliente").length} rotulo="clientes" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-500" aria-hidden />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar empresa ou telefone" aria-label="Buscar lead"
              className="pl-9 bg-black/30 border-white/10 text-white" />
          </div>
          <Filtro ativo={soProspeccao} onClick={() => setSoProspeccao((v) => !v)}>Só prospecção</Filtro>
          <Filtro ativo={soSuaVez} onClick={() => setSoSuaVez((v) => !v)}>Só sua vez</Filtro>
        </div>

        {!configurado && (
          <p className="text-sm text-yellow-200 p-3 rounded-lg border border-yellow-900/50 bg-yellow-900/10">
            O Chatwoot ainda não está ligado ao portal. Preencha CHATWOOT_URL, CHATWOOT_TOKEN, CHATWOOT_CONTA e CHATWOOT_CAIXA nas variáveis de ambiente da API (veja api/.env.example).
          </p>
        )}

        {!leads ? (
          <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
        ) : (
          <div className="-mx-6 px-6 lg:-mx-8 lg:px-8 overflow-x-auto pb-4 snap-x snap-mandatory [scrollbar-color:rgb(255_255_255/0.15)_transparent]">
            <div className="flex gap-4 min-w-max">
              {ETAPAS.map((e) => {
                const coluna = visiveis.filter((l) => l.etapa === e.id)
                return (
                  <section key={e.id} aria-label={e.rotulo} className="w-[82vw] sm:w-72 shrink-0 snap-start">
                    <header className="flex items-center gap-2 px-1 pb-3" title={e.dica}>
                      <span className={`size-2 rounded-full ${e.cor}`} aria-hidden />
                      <h2 className="text-sm font-semibold text-white">{e.rotulo}</h2>
                      <span className="text-xs text-slate-500 tabular-nums">{coluna.length}</span>
                    </header>
                    <div className="space-y-2.5 max-h-[calc(100dvh-20rem)] overflow-y-auto pr-1 [scrollbar-color:rgb(255_255_255/0.15)_transparent]">
                      {coluna.map((l) => <Cartao key={l.id} l={l} novo={novos.has(l.id)} abrir={() => setAberto(l.id)} />)}
                      {!coluna.length && <p className="text-xs text-slate-600 px-1 py-6 text-center border border-dashed border-white/5 rounded-xl">Nada aqui</p>}
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <Sheet open={!!lead} onOpenChange={(v) => !v && setAberto(null)}>
        <SheetContent className="glass-panel w-full sm:max-w-lg p-0 flex flex-col text-slate-100">
          {lead && <Detalhe key={lead.id} lead={lead} salvo={carrega} />}
        </SheetContent>
      </Sheet>
    </DashboardLayout>
  )
}

function Contador({ valor, rotulo, destaque, onClick, ativo }: { valor: number; rotulo: string; destaque?: boolean; onClick?: () => void; ativo?: boolean }) {
  const Tag = onClick ? "button" : "div"
  return (
    <Tag onClick={onClick} className={`glass-card rounded-xl border px-4 py-2 min-w-20 ${destaque ? "border-amber-400/40" : ""} ${ativo ? "ring-1 ring-amber-400/60" : ""}`}>
      <p className={`text-xl font-semibold tabular-nums ${destaque ? "text-amber-300" : "text-white"}`}>{valor}</p>
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{rotulo}</p>
    </Tag>
  )
}

function Filtro({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={ativo}
      className={`h-9 rounded-full px-4 text-sm border transition-colors ${ativo ? "bg-white/10 border-white/20 text-white" : "border-white/10 text-slate-400 hover:text-white"}`}>
      {children}
    </button>
  )
}

function Cartao({ l, novo, abrir }: { l: Lead; novo: boolean; abrir: () => void }) {
  return (
    <button onClick={abrir}
      className={`w-full text-left glass-card rounded-xl border p-3.5 transition-[box-shadow,border-color] ${l.suaVez ? "border-amber-400/40" : ""} ${novo ? "ring-2 ring-emerald-400/70" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-white leading-snug line-clamp-2">{l.empresa}</p>
        {l.suaVez && <Badge className="shrink-0 bg-amber-400/15 text-amber-300 border-amber-400/30"><Hand className="size-3 mr-1" aria-hidden />Sua vez</Badge>}
      </div>
      {l.ultima && (
        <p className="mt-2 text-[13px] text-slate-400 line-clamp-2">
          <span className={l.ultima.de === "lead" ? "text-slate-200" : "text-slate-500"}>{l.ultima.de === "lead" ? "Lead: " : "Você: "}</span>
          {l.ultima.texto || "…"}
        </p>
      )}
      <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-500">
        <span>{ha(l.ultimaAtividadeEm)}</span>
        {l.visitas > 0 && <span className="flex items-center gap-1 text-violet-300" title={`Abriu a proposta ${l.visitas}x`}><Eye className="size-3" aria-hidden />{l.visitas}</span>}
        {l.naoLidas > 0 && <span className="flex items-center gap-1 text-emerald-300"><MessageCircle className="size-3" aria-hidden />{l.naoLidas}</span>}
        {l.nota && <span className="truncate" title={l.nota}>📝 {l.nota}</span>}
      </div>
    </button>
  )
}

function Detalhe({ lead, salvo }: { lead: Lead; salvo: () => Promise<void> }) {
  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null)
  const [etapa, setEtapa] = useState<string>(lead.etapaManual ? lead.etapa : AUTOMATICA)
  const [nota, setNota] = useState(lead.nota)
  const [salvando, setSalvando] = useState(false)
  const fim = useRef<HTMLDivElement>(null)

  // Recarrega a conversa quando chega mensagem nova no quadro.
  useEffect(() => {
    api.get(`/admin/leads/conversa/${lead.conversa}`).then((r) => setMensagens(r.data.mensagens)).catch((e) => toast.error(mensagemErro(e)))
  }, [lead.conversa, lead.ultimaAtividadeEm])
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }) }, [mensagens])

  const mudou = etapa !== (lead.etapaManual ? lead.etapa : AUTOMATICA) || nota !== lead.nota
  async function salva() {
    setSalvando(true)
    try {
      await api.patch(`/admin/leads/${lead.id}`, { etapa: etapa === AUTOMATICA ? "" : etapa, nota })
      toast.success("Lead atualizado")
      await salvo()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <SheetHeader className="p-5 border-b border-white/5 text-left">
        <SheetTitle className="text-white text-xl">{lead.empresa}</SheetTitle>
        <SheetDescription className="text-slate-400">
          {lead.telefone || "sem telefone"} · abordado {dataHora(lead.aberturaEm)}
          {lead.visitas > 0 && ` · abriu a proposta ${lead.visitas}x (última ${ha(lead.ultimaVisitaEm)})`}
        </SheetDescription>
        <div className="flex flex-wrap gap-2 pt-2">
          <a href={lead.chatwoot} target="_blank" rel="noopener"><Button size="sm" variant="outline" className="border-white/10 bg-transparent"><MessageCircle className="size-4 mr-1.5" />Chatwoot</Button></a>
          {lead.telefone && <a href={whatsappLink(lead.telefone)} target="_blank" rel="noopener"><Button size="sm" variant="outline" className="border-white/10 bg-transparent"><ExternalLink className="size-4 mr-1.5" />WhatsApp</Button></a>}
          {lead.proposta && <a href={`${lead.proposta}?eu=1`} target="_blank" rel="noopener"><Button size="sm" variant="outline" className="border-white/10 bg-transparent"><Globe className="size-4 mr-1.5" />Proposta</Button></a>}
        </div>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-5 space-y-2.5 [scrollbar-color:rgb(255_255_255/0.15)_transparent]">
        {!mensagens ? <Loader2 className="w-5 h-5 animate-spin text-slate-500" /> : mensagens.map((m) => (
          <div key={m.id} className={`flex ${m.de === "equipe" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${m.de === "equipe" ? "bg-emerald-900/40 text-emerald-50 rounded-br-md" : "bg-white/8 text-slate-100 rounded-bl-md"}`}>
              {m.anexos.map((a, i) =>
                a.tipo === "image" && a.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <a key={i} href={a.url} target="_blank" rel="noopener"><img src={a.url} alt="Imagem enviada na conversa" className="rounded-lg mb-1.5 max-h-56" loading="lazy" /></a>
                ) : a.tipo === "audio" && a.url ? (
                  <audio key={i} controls preload="none" src={a.url} className="mb-1.5 max-w-full"><Mic className="size-4" /></audio>
                ) : (
                  <p key={i} className="text-xs text-slate-400">📎 {a.tipo}</p>
                ),
              )}
              {m.texto && <p className="whitespace-pre-wrap break-words">{m.texto}</p>}
              <p className="mt-1 text-[10px] text-right opacity-50">{dataHora(m.em)}</p>
            </div>
          </div>
        ))}
        <div ref={fim} />
      </div>

      <div className="p-5 border-t border-white/5 space-y-3">
        <Select value={etapa} onValueChange={setEtapa}>
          <SelectTrigger className="bg-black/30 border-white/10 text-white" aria-label="Etapa do lead"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={AUTOMATICA}>Automática (pelas conversas)</SelectItem>
            {ETAPAS.map((e) => <SelectItem key={e.id} value={e.id}>{e.rotulo}</SelectItem>)}
          </SelectContent>
        </Select>
        <Textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Anotação (ex.: decide com o sócio, ligar na segunda)" rows={2}
          className="bg-black/30 border-white/10 text-white" aria-label="Anotação" />
        <Button onClick={salva} disabled={!mudou || salvando} className="w-full">{salvando ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}</Button>
      </div>
    </>
  )
}
