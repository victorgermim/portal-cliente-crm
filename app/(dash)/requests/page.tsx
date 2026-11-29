"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import DashboardLayout from "@/components/dashboard-layout"
import { ConversaTicket } from "@/components/conversa-ticket"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, MessageSquare, Send, LifeBuoy } from "lucide-react"
import { toast } from "sonner"
import { STATUS_TICKET } from "@/lib/formato"
import { marca } from "@/config/marca"

type Ticket = { id: number; title: string; category: string; status: string; description: string | null; date: string; user: string; comments: number }

const CATEGORIAS: Record<string, string> = { SUPORTE: "Suporte técnico", CONTEUDO: "Conteúdo / alteração", FINANCEIRO: "Financeiro" }

export default function RequestsPage() {
    const [tickets, setTickets] = useState<Ticket[]>([])
    const [loading, setLoading] = useState(true)

    const carrega = () =>
        api.get('/tickets')
            .then((res) => setTickets(res.data))
            .catch((err) => toast.error(mensagemErro(err)))
            .finally(() => setLoading(false))

    useEffect(() => { carrega() }, [])

    return (
        <DashboardLayout>
            <div>
                <div className="flex items-center justify-between gap-4 flex-wrap mb-8">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Solicitações</h1>
                        <p className="text-slate-400">Peça mudanças no site ou nos posts e converse com a equipe.</p>
                    </div>
                    <NewTicketDialog aoCriar={carrega} />
                </div>

                <div className="grid gap-3">
                    {!loading && tickets.length === 0 && (
                        <Card className="glass-card">
                            <CardHeader className="items-center text-center py-10 gap-2">
                                <LifeBuoy className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                                <CardTitle className="text-base">Nenhuma solicitação ainda</CardTitle>
                                <p className="text-sm text-slate-400">Precisa trocar um texto, uma foto ou o telefone do site? Toque em Nova solicitação e a equipe responde por aqui.</p>
                            </CardHeader>
                        </Card>
                    )}
                    {tickets.map((t) => <CartaoTicket key={t.id} ticket={t} aoMudar={carrega} />)}
                </div>
            </div>
        </DashboardLayout>
    )
}

function CartaoTicket({ ticket, aoMudar }: { ticket: Ticket; aoMudar: () => void }) {
    const st = STATUS_TICKET[ticket.status] || STATUS_TICKET.OPEN
    return (
        <Dialog onOpenChange={(v) => { if (!v) aoMudar() }}>
            <DialogTrigger asChild>
                <Card className="glass-card hover:bg-white/5 transition-colors cursor-pointer">
                    <CardHeader className="flex flex-row items-center justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                            <CardTitle className="text-base font-medium truncate">{ticket.title}</CardTitle>
                            <p className="text-xs text-slate-500">#{ticket.id} · {ticket.date} · {CATEGORIAS[ticket.category] || ticket.category} · {ticket.user}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                            {ticket.comments > 0 && <span className="flex items-center gap-1 text-xs text-slate-400"><MessageSquare className="w-3.5 h-3.5" /> {ticket.comments}</span>}
                            <Badge className={st.cor}>{st.rotulo}</Badge>
                        </div>
                    </CardHeader>
                </Card>
            </DialogTrigger>
            <DialogContent className="bg-[#0a0a0a] border-white/10 text-slate-100 sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{ticket.title}</DialogTitle>
                    <DialogDescription className="text-slate-400">#{ticket.id} · {st.rotulo}</DialogDescription>
                </DialogHeader>
                <ConversaTicket ticketId={ticket.id} descricao={ticket.description} />
            </DialogContent>
        </Dialog>
    )
}

function NewTicketDialog({ aoCriar }: { aoCriar: () => void }) {
    const [aberto, setAberto] = useState(false)
    const [categoria, setCategoria] = useState("SUPORTE")
    const [titulo, setTitulo] = useState("")
    const [descricao, setDescricao] = useState("")
    const [enviando, setEnviando] = useState(false)

    const envia = async () => {
        setEnviando(true)
        try {
            await api.post('/tickets', { title: titulo, category: categoria, description: descricao })
            toast.success(`Solicitação enviada para a ${marca.nome}.`)
            setTitulo("")
            setDescricao("")
            setAberto(false)
            aoCriar()
        } catch (err) {
            toast.error(mensagemErro(err))
        } finally {
            setEnviando(false)
        }
    }

    return (
        <Dialog open={aberto} onOpenChange={setAberto}>
            <DialogTrigger asChild>
                <Button className="bg-white text-black hover:bg-slate-200">
                    <Plus className="w-4 h-4 mr-2" /> Nova solicitação
                </Button>
            </DialogTrigger>
            <DialogContent className="glass-card sm:max-w-md bg-black/80">
                <DialogHeader>
                    <DialogTitle>Nova solicitação</DialogTitle>
                    <DialogDescription className="text-slate-400">
                        Descreva o que você precisa. A equipe responde por aqui.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Label>Categoria</Label>
                        <Select value={categoria} onValueChange={setCategoria}>
                            <SelectTrigger className="bg-slate-950 border-slate-800"><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                                {Object.entries(CATEGORIAS).map(([v, r]) => <SelectItem key={v} value={v}>{r}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>Título</Label>
                        <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: trocar o telefone do rodapé" className="bg-slate-950 border-slate-800" />
                    </div>
                    <div className="space-y-2">
                        <Label>Descrição</Label>
                        <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Conte os detalhes. Se tiver foto ou arquivo, mande o link." className="bg-slate-950 border-slate-800 min-h-[100px]" />
                    </div>
                </div>
                <DialogFooter>
                    <Button className="w-full bg-white text-black hover:bg-slate-200" disabled={enviando || !titulo.trim()} onClick={envia}>
                        Enviar <Send className="w-4 h-4 ml-2" />
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
