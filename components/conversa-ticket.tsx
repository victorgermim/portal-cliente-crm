"use client"

import { useEffect, useRef, useState } from "react"
import { Send } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import { dataHora } from "@/lib/formato"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

type Comentario = { id: number; body: string; date: string; author: string; daEquipe: boolean }

/** Conversa de uma solicitação, a mesma para o cliente e para a equipe. */
export function ConversaTicket({ ticketId, descricao, aoResponder }: { ticketId: number; descricao?: string | null; aoResponder?: () => void }) {
  const [lista, setLista] = useState<Comentario[]>([])
  const [msg, setMsg] = useState("")
  const [enviando, setEnviando] = useState(false)
  const fim = useRef<HTMLDivElement>(null)

  const carrega = () =>
    api.get(`/tickets/${ticketId}/comments`).then((r) => setLista(r.data)).catch((e) => toast.error(mensagemErro(e)))

  useEffect(() => { carrega() }, [ticketId])
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }) }, [lista])

  const envia = async () => {
    setEnviando(true)
    try {
      await api.post(`/tickets/${ticketId}/comments`, { body: msg })
      setMsg("")
      await carrega()
      aoResponder?.()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="max-h-[50vh] overflow-y-auto space-y-3 pr-1">
        {descricao && <p className="text-sm text-slate-300 whitespace-pre-wrap p-3 rounded-lg bg-white/5 border border-white/5">{descricao}</p>}
        {lista.length === 0 && !descricao && <p className="text-sm text-slate-500">Nenhuma mensagem ainda.</p>}
        {lista.map((c) => (
          <div key={c.id} className={`max-w-[85%] p-3 rounded-lg text-sm ${c.daEquipe ? "bg-marca/10 border border-marca/25 mr-auto" : "bg-white/5 border border-white/10 ml-auto"}`}>
            <p className="text-xs text-slate-500 mb-1">{c.author} · {dataHora(c.date)}</p>
            <p className="text-slate-200 whitespace-pre-wrap">{c.body}</p>
          </div>
        ))}
        <div ref={fim} />
      </div>
      <div className="flex gap-2 items-end">
        <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Escreva uma mensagem…" className="bg-black/30 border-white/10 min-h-[44px]" />
        <Button disabled={enviando || !msg.trim()} onClick={envia} aria-label="Enviar"><Send className="w-4 h-4" /></Button>
      </div>
    </div>
  )
}
