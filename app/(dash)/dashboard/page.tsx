"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import api from "@/lib/api"
import { useSessao } from "@/lib/sessao"
import DashboardLayout from "@/components/dashboard-layout"
import { CartaoSite, type Site } from "@/components/cartao-site"
import { PagarFatura, type Fatura } from "@/components/pagamento"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AlertCircle, ArrowRight, Image as ImageIcon, LifeBuoy, Sparkles, Wallet } from "lucide-react"
import { real, dataBR, dataHora, STATUS_FATURA } from "@/lib/formato"
import { marca } from "@/config/marca"

type Resumo = {
  companyName: string
  plan: string | null
  site: Site | null
  invoice: Fatura | null
  pendingPosts: number
  alerts: number
  updates: { id: number; title: string; description: string | null; date: string }[]
  timeline: { id: number; title: string; description: string | null; date: string }[]
}

export default function DashboardPage() {
  const { user } = useSessao()
  const [d, setD] = useState<Resumo | null>(null)
  const [erro, setErro] = useState(false)

  const carrega = () => api.get("/dashboard/summary").then((r) => setD(r.data)).catch(() => setErro(true))
  useEffect(() => { carrega() }, [])

  const primeiroNome = (user.name || "").split(" ")[0]

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-6xl">
        <div>
          <p className="text-slate-400 text-sm">{primeiroNome ? `Olá, ${primeiroNome}` : "Olá"}</p>
          <h1 className="text-3xl font-bold tracking-tight text-white">{d?.companyName || <Skeleton className="h-9 w-56 bg-white/5" />}</h1>
          {d?.plan && <p className="text-slate-500 text-sm mt-1">Plano {d.plan}</p>}
        </div>

        {erro ? (
          <div className="p-4 rounded-lg border border-red-900/50 bg-red-900/10 text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> Não foi possível carregar o resumo da conta. Tente recarregar a página.
          </div>
        ) : !d ? (
          <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-xl bg-white/5" />)}</div>
        ) : (
          <>
            {/* O que pede ação do cliente vem primeiro. */}
            {(d.pendingPosts > 0 || d.invoice?.status === "OVERDUE") && (
              <div className="space-y-3">
                {d.invoice?.status === "OVERDUE" && (
                  <Aviso cor="red" texto={`A fatura de ${real(d.invoice.amount)} venceu em ${dataBR(d.invoice.dueDate)}.`}>
                    <PagarFatura fatura={d.invoice} aoInformar={carrega} />
                  </Aviso>
                )}
                {d.pendingPosts > 0 && (
                  <Aviso cor="yellow" texto={`${d.pendingPosts} ${d.pendingPosts === 1 ? "post espera" : "posts esperam"} a sua aprovação.`}>
                    <Button size="sm" variant="outline" className="border-white/10" asChild><Link href="/services?aba=posts">Ver posts</Link></Button>
                  </Aviso>
                )}
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-6">
                {d.site ? (
                  <CartaoSite site={d.site} />
                ) : (
                  <Card className="glass-card">
                    <CardContent className="p-8 text-center space-y-2">
                      <Sparkles className="w-8 h-8 text-slate-500 mx-auto" />
                      <p className="text-white font-medium">Seu site está sendo preparado</p>
                      <p className="text-sm text-slate-400">Quando ele entrar no ar, você acompanha aqui se está funcionando, a nota do Google e tudo o que mudamos.</p>
                    </CardContent>
                  </Card>
                )}

                <Card className="glass-card">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>O que mudou no seu site</CardTitle>
                      <CardDescription className="text-slate-500">Tudo o que a {marca.nome} fez por você.</CardDescription>
                    </div>
                    <Button variant="ghost" size="sm" className="text-slate-400" asChild><Link href="/services">Ver tudo <ArrowRight className="w-4 h-4 ml-1" /></Link></Button>
                  </CardHeader>
                  <CardContent>
                    {d.updates.length ? (
                      <ul className="space-y-4">
                        {d.updates.map((a) => (
                          <li key={a.id} className="flex gap-3">
                            <span className="mt-1.5 w-2 h-2 rounded-full bg-marca/70 shrink-0" />
                            <div>
                              <p className="text-sm text-slate-200">{a.title}</p>
                              {a.description && <p className="text-xs text-slate-400">{a.description}</p>}
                              <p className="text-xs text-slate-600">{dataBR(a.date)}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">Nada por aqui ainda. Precisa mudar algo? <Link href="/requests" className="underline">Abra uma solicitação</Link>.</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-6">
                <Card className="glass-card">
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Wallet className="w-4 h-4 text-slate-400" /> Próxima fatura</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {d.invoice ? (
                      <>
                        <p className="text-2xl font-semibold text-white">{real(d.invoice.amount)}</p>
                        <div className="flex items-center gap-2 text-sm text-slate-400">
                          Vence em {dataBR(d.invoice.dueDate)}
                          <Badge className={STATUS_FATURA[d.invoice.status]?.cor}>{STATUS_FATURA[d.invoice.status]?.rotulo}</Badge>
                        </div>
                        <div className="flex gap-2">
                          <PagarFatura fatura={d.invoice} aoInformar={carrega} />
                          <Button size="sm" variant="ghost" className="text-slate-400" asChild><Link href="/finance">Histórico</Link></Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-slate-400">Tudo em dia. Nenhuma fatura em aberto.</p>
                    )}
                  </CardContent>
                </Card>

                <div className="grid grid-cols-2 gap-4">
                  <Link href="/requests" className="glass-card rounded-xl p-4 hover:bg-white/5 transition-colors">
                    <LifeBuoy className="w-4 h-4 text-slate-400 mb-2" />
                    <p className="text-xl font-semibold text-white">{d.alerts}</p>
                    <p className="text-xs text-slate-500">{d.alerts === 1 ? "solicitação aberta" : "solicitações abertas"}</p>
                  </Link>
                  <Link href="/services?aba=posts" className="glass-card rounded-xl p-4 hover:bg-white/5 transition-colors">
                    <ImageIcon className="w-4 h-4 text-slate-400 mb-2" />
                    <p className="text-xl font-semibold text-white">{d.pendingPosts}</p>
                    <p className="text-xs text-slate-500">{d.pendingPosts === 1 ? "post para aprovar" : "posts para aprovar"}</p>
                  </Link>
                </div>

                <Card className="glass-card">
                  <CardHeader className="pb-2"><CardTitle className="text-base">Atividade recente</CardTitle></CardHeader>
                  <CardContent>
                    {d.timeline.length ? (
                      <ul className="space-y-4">
                        {d.timeline.map((e) => (
                          <li key={e.id}>
                            <p className="text-sm text-slate-200">{e.title}</p>
                            {e.description && <p className="text-xs text-slate-400">{e.description}</p>}
                            <p className="text-xs text-slate-600">{dataHora(e.date)}</p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">Nenhuma atividade ainda.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}

function Aviso({ cor, texto, children }: { cor: "red" | "yellow"; texto: string; children: React.ReactNode }) {
  const estilo = cor === "red" ? "border-red-900/50 bg-red-900/10 text-red-200" : "border-yellow-900/50 bg-yellow-900/10 text-yellow-100"
  return (
    <div className={`flex items-center justify-between gap-4 flex-wrap p-4 rounded-lg border ${estilo}`}>
      <p className="text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {texto}</p>
      {children}
    </div>
  )
}
