"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import DashboardLayout from "@/components/dashboard-layout"
import { PagarFatura, type Fatura } from "@/components/pagamento"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Loader2, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { real, dataBR, whatsappLink, STATUS_FATURA } from "@/lib/formato"
import { marca } from "@/config/marca"

type Assinatura = { planName: string | null; planValue: number | null; billingDay: number | null; pixEnabled: boolean }

export default function FinancePage() {
  const [faturas, setFaturas] = useState<Fatura[]>([])
  const [plano, setPlano] = useState<Assinatura | null>(null)
  const [carregando, setCarregando] = useState(true)

  const carrega = () =>
    Promise.all([api.get("/finance/invoices"), api.get("/finance/subscription")])
      .then(([f, s]) => { setFaturas(f.data); setPlano(s.data) })
      .catch((e) => toast.error(mensagemErro(e, "Erro ao carregar o financeiro.")))
      .finally(() => setCarregando(false))

  useEffect(() => { carrega() }, [])

  const abertas = faturas.filter((f) => f.status !== "PAID")
  const totalAberto = abertas.reduce((s, f) => s + f.amount, 0)

  if (carregando) {
    return <DashboardLayout><div className="flex items-center justify-center h-[50vh]"><Loader2 className="h-8 w-8 animate-spin text-white" /></div></DashboardLayout>
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-6xl">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Financeiro</h1>
          <p className="text-slate-400">Seu plano, as faturas e o pagamento por Pix.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="glass-card">
            <CardHeader className="pb-2"><CardDescription className="text-slate-400">Plano</CardDescription></CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-white">{plano?.planName || "Personalizado"}</p>
              <p className="text-sm text-slate-400">{plano?.planValue ? `${real(plano.planValue)}/mês` : "—"}{plano?.billingDay ? ` · vence todo dia ${plano.billingDay}` : ""}</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardHeader className="pb-2"><CardDescription className="text-slate-400">Em aberto</CardDescription></CardHeader>
            <CardContent>
              <p className={`text-2xl font-semibold ${totalAberto ? "text-white" : "text-emerald-400"}`}>{totalAberto ? real(totalAberto) : "Tudo em dia"}</p>
              <p className="text-sm text-slate-400">{abertas.length ? `${abertas.length} ${abertas.length === 1 ? "fatura" : "faturas"}` : "Nenhuma fatura pendente"}</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardHeader className="pb-2"><CardDescription className="text-slate-400">Dúvida sobre cobrança?</CardDescription></CardHeader>
            <CardContent>
              <Button variant="outline" className="border-white/10" asChild>
                <a href={whatsappLink(marca.contato.whatsapp, "Olá! Tenho uma dúvida sobre a minha fatura.")} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="w-4 h-4 mr-2" /> Falar com a {marca.nome}
                </a>
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Faturas</CardTitle>
            <CardDescription className="text-slate-400">
              {plano?.pixEnabled ? `Pague pelo Pix direto aqui. Depois toque em "Já paguei" para a ${marca.nome} dar a baixa.` : `Para pagar, toque em Pagar e combine com a ${marca.nome}.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableHead className="text-slate-400">Vencimento</TableHead>
                  <TableHead className="text-slate-400">Descrição</TableHead>
                  <TableHead className="text-slate-400">Valor</TableHead>
                  <TableHead className="text-slate-400">Situação</TableHead>
                  <TableHead className="text-right text-slate-400"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {faturas.length > 0 ? faturas.map((f) => (
                  <TableRow key={f.id} className="border-white/5 hover:bg-white/5">
                    <TableCell className="text-slate-300">{dataBR(f.dueDate)}</TableCell>
                    <TableCell className="text-slate-300">{f.description || "Fatura"}</TableCell>
                    <TableCell className="text-white">{real(f.amount)}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_FATURA[f.status]?.cor}>{STATUS_FATURA[f.status]?.rotulo || f.status}</Badge>
                      {f.paidAt && <span className="block text-xs text-slate-500 mt-1">paga em {dataBR(f.paidAt)}</span>}
                    </TableCell>
                    <TableCell className="text-right"><PagarFatura fatura={f} aoInformar={carrega} /></TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-slate-500">Nenhuma fatura ainda.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
