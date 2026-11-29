"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { mensagemErro } from "@/lib/sessao"
import DashboardLayout from "@/components/dashboard-layout"
import { CartaoSite, type Site } from "@/components/cartao-site"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Calendar as CalendarIcon, Check, Globe, Loader2, PenLine } from "lucide-react"
import { toast } from "sonner"
import { dataBR, dataHora, STATUS_POST } from "@/lib/formato"
import { marca } from "@/config/marca"

type Atualizacao = { id: number; websiteId: number | null; title: string; description: string | null; date: string }
type Post = { id: number; imageUrl: string; caption: string | null; status: string; feedback: string | null; scheduledFor: string | null }

export default function ServicesPage() {
  const [sites, setSites] = useState<Site[]>([])
  const [historico, setHistorico] = useState<Atualizacao[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState("site")

  const carregaPosts = () => api.get("/services/posts").then((r) => setPosts(r.data))

  useEffect(() => {
    // O painel manda para ?aba=posts quando há post esperando aprovação.
    if (new URLSearchParams(window.location.search).get("aba") === "posts") setAba("posts")
    Promise.all([api.get("/services"), api.get("/services/updates"), carregaPosts()])
      .then(([s, h]) => { setSites(s.data); setHistorico(h.data) })
      .catch((e) => toast.error(mensagemErro(e, "Erro ao carregar seus serviços.")))
      .finally(() => setCarregando(false))
  }, [])

  const pendentes = posts.filter((p) => p.status === "PENDING_APPROVAL").length

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-6xl">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Meu site e posts</h1>
          <p className="text-slate-400">Como está o seu site, o que mudamos nele e os posts para aprovar.</p>
        </div>

        {carregando ? (
          <div className="flex items-center justify-center h-[40vh]"><Loader2 className="h-8 w-8 animate-spin text-white" /></div>
        ) : (
          <Tabs value={aba} onValueChange={setAba} className="w-full">
            <TabsList className="bg-black/40 border border-white/10">
              <TabsTrigger value="site" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-slate-400">Site</TabsTrigger>
              <TabsTrigger value="posts" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-slate-400">
                Posts {pendentes > 0 && <span className="ml-2 rounded-full bg-yellow-500/20 text-yellow-300 text-xs px-2">{pendentes}</span>}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="site" className="mt-6 space-y-6">
              {sites.length === 0 ? (
                <Card className="glass-card"><CardContent className="p-8 text-center text-slate-400">
                  <Globe className="w-8 h-8 mx-auto mb-2 text-slate-600" /> Seu site ainda está sendo preparado. Assim que entrar no ar, ele aparece aqui.
                </CardContent></Card>
              ) : sites.map((s) => <CartaoSite key={s.id} site={s} />)}

              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Histórico de alterações</CardTitle>
                  <CardDescription className="text-slate-500">Tudo o que a {marca.nome} mudou nos seus sites.</CardDescription>
                </CardHeader>
                <CardContent>
                  {historico.length === 0 ? (
                    <p className="text-sm text-slate-500">Nenhuma alteração registrada ainda.</p>
                  ) : (
                    <ol className="relative border-l border-white/10 ml-1 space-y-6">
                      {historico.map((a) => (
                        <li key={a.id} className="ml-5">
                          <span className="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full bg-blue-500/70" />
                          <p className="text-xs text-slate-500">{dataBR(a.date)}{a.websiteId && sites.length > 1 ? ` · ${sites.find((s) => s.id === a.websiteId)?.name || ""}` : ""}</p>
                          <p className="text-slate-200">{a.title}</p>
                          {a.description && <p className="text-sm text-slate-400 whitespace-pre-wrap">{a.description}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="posts" className="mt-6">
              {posts.length === 0 ? (
                <p className="text-slate-500">Nenhum post por aqui ainda. Quando a {marca.nome} preparar os posts do mês, você aprova aqui.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {posts.map((p) => <CartaoPost key={p.id} post={p} aoMudar={carregaPosts} />)}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </DashboardLayout>
  )
}

function CartaoPost({ post, aoMudar }: { post: Post; aoMudar: () => void }) {
  const [aberto, setAberto] = useState(false)
  const [pedido, setPedido] = useState("")
  const [enviando, setEnviando] = useState(false)
  const st = STATUS_POST[post.status] || STATUS_POST.PENDING_APPROVAL

  const age = async (fn: () => Promise<unknown>, ok: string) => {
    setEnviando(true)
    try {
      await fn()
      toast.success(ok)
      setAberto(false)
      setPedido("")
      aoMudar()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card className="glass-card overflow-hidden">
      <div className="relative aspect-square bg-white/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={post.imageUrl} alt="Prévia do post" className="object-cover w-full h-full" loading="lazy" />
        <Badge className={`absolute top-2 right-2 backdrop-blur-md ${st.cor}`}>{st.rotulo}</Badge>
      </div>
      <CardContent className="p-4 space-y-2">
        {post.scheduledFor && <p className="flex items-center text-xs text-slate-500 gap-2"><CalendarIcon className="w-3 h-3" /> {dataHora(post.scheduledFor)}</p>}
        <p className="text-sm text-slate-300 line-clamp-3 whitespace-pre-wrap">{post.caption}</p>
        {post.feedback && <p className="text-xs text-orange-300">Seu pedido: {post.feedback}</p>}
      </CardContent>
      <CardFooter className="p-4 pt-0">
        <Dialog open={aberto} onOpenChange={setAberto}>
          <DialogTrigger asChild>
            <Button size="sm" className={post.status === "PENDING_APPROVAL" ? "w-full bg-white text-black hover:bg-slate-200" : "w-full"} variant={post.status === "PENDING_APPROVAL" ? "default" : "outline"}>
              {post.status === "PENDING_APPROVAL" ? "Revisar" : "Ver post"}
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#0a0a0a] border-white/10 text-slate-100 sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Post {post.scheduledFor ? `de ${dataHora(post.scheduledFor)}` : ""}</DialogTitle>
              <DialogDescription className="text-slate-400">{st.rotulo}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.imageUrl} alt="Post" className="w-full rounded-lg" />
              <p className="p-3 bg-white/5 rounded-md text-sm text-slate-300 whitespace-pre-wrap border border-white/10">{post.caption}</p>
              {post.status !== "PUBLISHED" && (
                <Textarea placeholder="Quer mudar algo? Escreva aqui." className="bg-black/30 border-white/10" value={pedido} onChange={(e) => setPedido(e.target.value)} />
              )}
            </div>
            {post.status !== "PUBLISHED" && (
              <DialogFooter className="gap-2">
                <Button variant="outline" className="border-white/10" disabled={enviando || !pedido.trim()}
                  onClick={() => age(() => api.post(`/services/posts/${post.id}/changes`, { feedback: pedido }), "Pedido de ajuste enviado.")}>
                  <PenLine className="w-4 h-4 mr-2" /> Pedir ajuste
                </Button>
                <Button className="bg-green-600 hover:bg-green-500" disabled={enviando || post.status === "APPROVED"}
                  onClick={() => age(() => api.post(`/services/posts/${post.id}/approve`), "Post aprovado!")}>
                  <Check className="w-4 h-4 mr-2" /> Aprovar
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      </CardFooter>
    </Card>
  )
}
