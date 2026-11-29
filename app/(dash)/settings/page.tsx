"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { mensagemErro, useSessao, type Usuario } from "@/lib/sessao"
import DashboardLayout from "@/components/dashboard-layout"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { iniciais, whatsappLink } from "@/lib/formato"
import { marca } from "@/config/marca"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { User, Users, CreditCard, Copy, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { copiaLink } from "@/lib/utils"

const WHATSAPP = whatsappLink(marca.contato.whatsapp, "Olá! Quero mudar o meu plano.")

export default function SettingsPage() {
    return (
        <DashboardLayout>
            <div className="space-y-6">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Configurações</h1>
                    <p className="text-slate-400">Gerencie seu perfil, equipe e assinatura.</p>
                </div>

                <Tabs defaultValue="profile" className="w-full">
                    <TabsList className="glass-card h-auto p-1">
                        <TabsTrigger value="profile" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-slate-400"> <User className="w-4 h-4 mr-2"/> Perfil</TabsTrigger>
                        <TabsTrigger value="team" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-slate-400"> <Users className="w-4 h-4 mr-2"/> Equipe</TabsTrigger>
                        <TabsTrigger value="subscription" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-slate-400"> <CreditCard className="w-4 h-4 mr-2"/> Assinatura</TabsTrigger>
                    </TabsList>

                    <TabsContent value="profile" className="mt-6">
                        <ProfileTab />
                    </TabsContent>

                    <TabsContent value="team" className="mt-6">
                        <TeamTab />
                    </TabsContent>

                    <TabsContent value="subscription" className="mt-6">
                        <SubscriptionTab />
                    </TabsContent>
                </Tabs>
            </div>
        </DashboardLayout>
    )
}

function ProfileTab() {
    const { user, recarrega } = useSessao()
    const [nome, setNome] = useState(user.name || "")
    const [telefone, setTelefone] = useState(user.phone || "")
    const [senhaAtual, setSenhaAtual] = useState("")
    const [senhaNova, setSenhaNova] = useState("")
    const [salvando, setSalvando] = useState(false)

    const salva = async () => {
        setSalvando(true)
        try {
            await api.patch('/me', { name: nome, phone: telefone, ...(senhaNova && { password: senhaNova, currentPassword: senhaAtual }) })
            await recarrega()
            setSenhaAtual("")
            setSenhaNova("")
            toast.success("Perfil atualizado")
        } catch (err) {
            toast.error(mensagemErro(err))
        } finally {
            setSalvando(false)
        }
    }

    return (
        <Card className="glass-card max-w-2xl">
            <CardHeader>
                <CardTitle>Informações pessoais</CardTitle>
                <CardDescription className="text-slate-400">Seus dados de acesso e contato.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center gap-4 mb-6">
                    <Avatar className="h-20 w-20 border-2 border-white/5">
                        <AvatarFallback className="text-2xl bg-white/10">{iniciais(user.name || user.email)}</AvatarFallback>
                    </Avatar>
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="name">Nome completo</Label>
                    <Input id="name" value={nome} onChange={(e) => setNome(e.target.value)} className="bg-black/20 border-white/5 text-white" />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input id="email" value={user.email} readOnly className="bg-black/40 border-white/5 text-slate-400 cursor-not-allowed" />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="phone">Telefone</Label>
                    <Input id="phone" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 90000-0000" className="bg-black/20 border-white/5 text-white" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 pt-4 border-t border-white/5">
                    <div className="grid gap-2">
                        <Label htmlFor="senha-atual">Senha atual</Label>
                        <Input id="senha-atual" type="password" autoComplete="current-password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} className="bg-black/20 border-white/5 text-white" />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="senha-nova">Nova senha</Label>
                        <Input id="senha-nova" type="password" autoComplete="new-password" value={senhaNova} onChange={(e) => setSenhaNova(e.target.value)} placeholder="Deixe vazio para manter" className="bg-black/20 border-white/5 text-white" />
                    </div>
                </div>
            </CardContent>
            <CardFooter className="border-t border-white/5 pt-4 flex justify-end">
                <Button className="bg-white text-black hover:bg-slate-200" disabled={salvando} onClick={salva}>Salvar alterações</Button>
            </CardFooter>
        </Card>
    )
}

function TeamTab() {
    const { user } = useSessao()
    const [membros, setMembros] = useState<Usuario[]>([])
    const responsavel = user.role === "admin"

    const carrega = () => api.get('/team').then((res) => setMembros(res.data)).catch((err) => toast.error(mensagemErro(err)))
    useEffect(() => { carrega() }, [])

    const remove = async (id: number) => {
        try {
            await api.delete(`/team/${id}`)
            carrega()
        } catch (err) {
            toast.error(mensagemErro(err))
        }
    }

    return (
        <Card className="glass-card">
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>Membros da Equipe</CardTitle>
                    <CardDescription className="text-slate-400">Gerencie quem tem acesso à plataforma.</CardDescription>
                </div>
                {responsavel && <ConvidaMembro aoConvidar={carrega} />}
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {membros.map(m => (
                        <div key={m.id} className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-white/5">
                            <div className="flex items-center gap-4">
                                <Avatar>
                                    <AvatarFallback>{iniciais(m.name || m.email)}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <p className="font-medium text-white">{m.name || "—"}</p>
                                    <p className="text-sm text-slate-500">{m.email}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <Badge variant="outline" className="border-white/5 text-slate-400">{m.role === "admin" ? "Responsável" : "Membro"}</Badge>
                                <Badge className={m.status === 'ACTIVE' ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'}>
                                    {m.status === 'ACTIVE' ? 'Ativo' : 'Convidado'}
                                </Badge>
                                {responsavel && m.id !== user.id && (
                                    <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300 hover:bg-red-500/10" onClick={() => remove(m.id)}>Remover</Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    )
}

function ConvidaMembro({ aoConvidar }: { aoConvidar: () => void }) {
    const [aberto, setAberto] = useState(false)
    const [nome, setNome] = useState("")
    const [email, setEmail] = useState("")
    const [link, setLink] = useState<string | null>(null)

    const convida = async () => {
        try {
            const res = await api.post('/team/invite', { name: nome, email })
            setLink(res.data.inviteUrl)
            aoConvidar()
        } catch (err) {
            toast.error(mensagemErro(err))
        }
    }

    return (
        <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); if (!v) { setLink(null); setNome(""); setEmail("") } }}>
            <DialogTrigger asChild>
                <Button className="bg-white/5 hover:bg-white/10 text-white border border-white/5">
                    <Users className="w-4 h-4 mr-2" /> Convidar Membro
                </Button>
            </DialogTrigger>
            <DialogContent className="glass-card">
                <DialogHeader>
                    <DialogTitle>Convidar para o portal</DialogTitle>
                    <DialogDescription className="text-slate-400">
                        Gera um link de acesso, válido por 7 dias, para mandar à pessoa.
                    </DialogDescription>
                </DialogHeader>
                {link ? (
                    <div className="space-y-3">
                        <Input readOnly value={link} className="bg-black/20 border-white/5 text-white" onFocus={(e) => e.target.select()} />
                        <Button className="w-full" onClick={() => copiaLink(link)}><Copy className="w-4 h-4 mr-2" /> Copiar link</Button>
                    </div>
                ) : (
                    <>
                        <div className="space-y-4 py-2">
                            <div className="grid gap-2">
                                <Label>Nome</Label>
                                <Input value={nome} onChange={(e) => setNome(e.target.value)} className="bg-black/20 border-white/5 text-white" />
                            </div>
                            <div className="grid gap-2">
                                <Label>E-mail</Label>
                                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-black/20 border-white/5 text-white" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button disabled={!email} onClick={convida}>Gerar convite</Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    )
}

function SubscriptionTab() {
    const [plano, setPlano] = useState<{ planName: string | null; planValue: number | null } | null>(null)
    useEffect(() => { api.get('/finance/subscription').then((res) => setPlano(res.data)).catch(() => {}) }, [])

    return (
        <div className="space-y-6 max-w-2xl">
            <Card className="glass-card">
                <CardHeader>
                    <CardTitle>Plano atual</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex justify-between items-center p-4 bg-gradient-to-r from-blue-900/10 to-purple-900/10 border border-white/5 rounded-lg">
                        <div>
                            <p className="text-sm text-slate-400">Plano Ativo</p>
                            <p className="text-2xl font-bold text-white">{plano?.planName || "Personalizado"}</p>
                        </div>
                        <div className="text-right">
                             <p className="text-sm text-slate-400">Valor</p>
                             <p className="text-xl font-medium text-white">
                                {plano?.planValue ? `${plano.planValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês` : "—"}
                             </p>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="justify-between">
                    <Button variant="outline" className="border-white/5 hover:bg-white/5 text-white" asChild>
                        <a href="/finance">Ver faturas</a>
                    </Button>
                    <Button variant="ghost" className="text-slate-300 hover:text-white" asChild>
                        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle className="w-4 h-4 mr-2" /> Mudar ou cancelar o plano</a>
                    </Button>
                </CardFooter>
            </Card>
        </div>
    )
}
