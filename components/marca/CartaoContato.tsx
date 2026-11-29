"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useInterface } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { LifeBuoy, MessageCircle, X } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { whatsappLink } from "@/lib/formato"
import { marca } from "@/config/marca"

// O mascote abre este cartão de contato: o cliente fala com a equipe pelo WhatsApp ou abre uma solicitação.
export default function CartaoContato() {
    const { contatoAberto, setContatoAberto } = useInterface()
    if (usePathname().startsWith("/admin")) return null

    return (
        <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-4 pointer-events-none">
            <AnimatePresence>
                {contatoAberto && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="pointer-events-auto"
                    >
                        <Card className="w-[min(20rem,calc(100vw-2rem))] glass-card shadow-2xl mb-20 lg:mb-28 p-0 gap-0">
                            <div className="flex items-center justify-between p-3 border-b border-white/5">
                                <span className="font-semibold text-white">Fale com a {marca.nome}</span>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-white" onClick={() => setContatoAberto(false)} aria-label="Fechar">
                                    <X className="w-4 h-4" />
                                </Button>
                            </div>
                            <div className="p-4 space-y-3">
                                <p className="text-sm text-slate-300">Dúvida, ideia ou algo para mudar? Chame a equipe direto.</p>
                                <Button className="w-full bg-green-600 hover:bg-green-500 text-white" asChild>
                                    <a href={whatsappLink(marca.contato.whatsapp, "Olá! Vim pelo portal do cliente.")} target="_blank" rel="noopener noreferrer">
                                        <MessageCircle className="w-4 h-4 mr-2" /> Conversar no WhatsApp
                                    </a>
                                </Button>
                                <Button variant="outline" className="w-full border-white/10" asChild onClick={() => setContatoAberto(false)}>
                                    <Link href="/requests">
                                        <LifeBuoy className="w-4 h-4 mr-2" /> Abrir uma solicitação
                                    </Link>
                                </Button>
                            </div>
                        </Card>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
