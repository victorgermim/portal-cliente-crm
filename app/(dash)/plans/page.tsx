"use client"

import DashboardLayout from "@/components/dashboard-layout"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, MessageCircle } from "lucide-react"
import { useSessao } from "@/lib/sessao"
import { real, whatsappLink } from "@/lib/formato"
import { marca } from "@/config/marca"

// Os planos vêm de config/marca.ts; o atual é o que está no cadastro da empresa.
export default function PlansPage() {
    const { company } = useSessao()
    const atual = (company?.plan || "").toLowerCase()

    return (
        <DashboardLayout>
            <div className="space-y-12">
                <div className="text-center max-w-2xl mx-auto">
                    <h1 className="text-3xl font-bold tracking-tight text-white mb-4">Planos da {marca.nome}</h1>
                    <p className="text-slate-400">
                        Quando quiser mais do que o site, é só trocar de plano. A gente cuida da mudança.
                    </p>
                </div>

                <div className="grid gap-8 md:grid-cols-3">
                    {marca.planos.map((plano) => {
                        const ehAtual = atual === plano.nome.toLowerCase()
                        return (
                            <Card
                                key={plano.id}
                                className={`relative flex flex-col ${
                                    plano.recomendado ? "glass-card border-white/30 shadow-2xl shadow-white/5" : "glass-card"
                                } text-slate-100 transition-all hover:-translate-y-1`}
                            >
                                {plano.recomendado && (
                                    <div className="absolute -top-4 left-0 right-0 flex justify-center">
                                        <Badge className="bg-white text-black hover:bg-white border-0 px-3 py-1">Recomendado</Badge>
                                    </div>
                                )}

                                <CardHeader>
                                    <CardTitle className="flex justify-between items-center text-xl">
                                        {plano.nome}
                                        {ehAtual && <Badge variant="outline" className="border-green-500/50 text-green-400">Atual</Badge>}
                                    </CardTitle>
                                    <CardDescription className="text-slate-400 min-h-[40px]">{plano.descricao}</CardDescription>
                                </CardHeader>
                                <CardContent className="flex-1 space-y-6">
                                    <div className="text-3xl font-bold">
                                        {plano.preco !== null ? (
                                            <span>{real(plano.preco)} <span className="text-sm font-normal text-slate-500">/mês</span></span>
                                        ) : (
                                            <span>Sob medida</span>
                                        )}
                                    </div>
                                    <ul className="space-y-3">
                                        {plano.recursos.map((recurso) => (
                                            <li key={recurso} className="flex items-start gap-2 text-sm text-slate-300">
                                                <Check className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                                                {recurso}
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>
                                <CardFooter>
                                    {ehAtual ? (
                                        <Button disabled className="w-full bg-white/5 text-slate-400 border-white/5">Seu plano</Button>
                                    ) : (
                                        <Button
                                            className={`w-full ${plano.recomendado ? "bg-white text-black hover:bg-slate-200" : "bg-transparent border border-white/15 text-white hover:bg-white/10"}`}
                                            asChild
                                        >
                                            <a href={whatsappLink(marca.contato.whatsapp, `Olá! Quero saber mais sobre o plano ${plano.nome}.`)} target="_blank" rel="noopener noreferrer">
                                                {plano.preco === null ? `Falar com a ${marca.nome}` : `Quero o ${plano.nome}`}
                                            </a>
                                        </Button>
                                    )}
                                </CardFooter>
                            </Card>
                        )
                    })}
                </div>

                <div className="rounded-2xl bg-gradient-to-r from-marca/10 to-marca-secundaria/10 p-8 text-center border border-white/5">
                    <h3 className="text-xl font-semibold text-white mb-2">Dúvidas sobre qual plano escolher?</h3>
                    <p className="text-slate-400 mb-6">A equipe analisa o seu momento e indica o melhor caminho.</p>
                    <Button className="glass-card hover:bg-white/10" asChild>
                        <a href={whatsappLink(marca.contato.whatsapp, "Olá! Quero ajuda para escolher o plano certo.")} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-4 w-4 mr-2" /> Conversar no WhatsApp
                        </a>
                    </Button>
                </div>
            </div>
        </DashboardLayout>
    )
}
