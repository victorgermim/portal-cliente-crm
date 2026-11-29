"use client"

import { useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { Check, Copy, Loader2, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import { real, dataBR, whatsappLink } from "@/lib/formato"
import { marca } from "@/config/marca"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export type Fatura = {
  id: number; description: string | null; amount: number; dueDate: string; status: string
  payUrl: string | null; paidAt: string | null; reportedAt: string | null
}

/**
 * Pagar uma fatura: link de pagamento quando a equipe lançou um; senão Pix copia e cola com QR Code
 * e o botão "Já paguei", que avisa a equipe para dar a baixa. Sem Pix configurado, vai para o WhatsApp.
 */
export function PagarFatura({ fatura, aoInformar, tamanho = "sm" }: { fatura: Fatura; aoInformar?: () => void; tamanho?: "sm" | "default" }) {
  const [aberto, setAberto] = useState(false)
  const [pix, setPix] = useState<{ code: string; name: string } | null>(null)
  const [semPix, setSemPix] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [informando, setInformando] = useState(false)
  const [copiado, setCopiado] = useState(false)

  if (fatura.status === "PAID") return null
  if (fatura.payUrl) {
    return (
      <Button size={tamanho} className="bg-green-600 hover:bg-green-500" asChild>
        <a href={fatura.payUrl} target="_blank" rel="noopener noreferrer">Pagar</a>
      </Button>
    )
  }

  const abre = async (v: boolean) => {
    setAberto(v)
    if (!v || pix || semPix) return
    setCarregando(true)
    try {
      const r = await api.get(`/finance/invoices/${fatura.id}/pix`)
      setPix(r.data)
    } catch {
      setSemPix(true)
    } finally {
      setCarregando(false)
    }
  }

  const copia = async () => {
    if (!pix) return
    await navigator.clipboard.writeText(pix.code)
    setCopiado(true)
    toast.success("Código Pix copiado. Cole no app do seu banco, em Pix copia e cola.")
    setTimeout(() => setCopiado(false), 3000)
  }

  const informa = async () => {
    setInformando(true)
    try {
      await api.post(`/finance/invoices/${fatura.id}/report`, {})
      toast.success(`Obrigado! A ${marca.nome} vai conferir e dar baixa na fatura.`)
      setAberto(false)
      aoInformar?.()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setInformando(false)
    }
  }

  const emAnalise = fatura.status === "REVIEW"

  return (
    <Dialog open={aberto} onOpenChange={abre}>
      <DialogTrigger asChild>
        <Button size={tamanho} variant={emAnalise ? "outline" : "default"} className={emAnalise ? "border-white/10" : "bg-green-600 hover:bg-green-500"}>
          {emAnalise ? "Ver Pix" : "Pagar"}
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#0a0a0a] border-white/10 text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pagar {real(fatura.amount)}</DialogTitle>
          <DialogDescription className="text-slate-400">
            {fatura.description || "Fatura"} · vence em {dataBR(fatura.dueDate)}
          </DialogDescription>
        </DialogHeader>

        {carregando ? (
          <Loader2 className="w-6 h-6 animate-spin text-slate-400 mx-auto my-10" />
        ) : pix ? (
          <div className="space-y-4">
            <div className="bg-white p-3 rounded-xl w-fit mx-auto">
              <QRCodeSVG value={pix.code} size={200} />
            </div>
            <p className="text-xs text-center text-slate-500">Pagamento para {pix.name}. Aponte a câmera do app do banco ou copie o código.</p>
            <div className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 break-all font-mono max-h-20 overflow-auto">{pix.code}</div>
            <Button className="w-full" onClick={copia}>
              {copiado ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />} Copiar código Pix
            </Button>
            {emAnalise ? (
              <p className="text-sm text-blue-300 text-center">Você já avisou que pagou. A {marca.nome} está conferindo.</p>
            ) : (
              <Button variant="outline" className="w-full border-white/10" disabled={informando} onClick={informa}>
                Já paguei, avisar a {marca.nome}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <p className="text-sm text-slate-400">Para pagar esta fatura, fale com a gente que mandamos a chave Pix ou o boleto.</p>
            <Button className="w-full bg-green-600 hover:bg-green-500" asChild>
              <a href={whatsappLink(marca.contato.whatsapp, `Olá! Quero pagar a fatura de ${real(fatura.amount)} (vence em ${dataBR(fatura.dueDate)}).`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="w-4 h-4 mr-2" /> Combinar pelo WhatsApp
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
