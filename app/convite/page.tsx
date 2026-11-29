"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Image from "next/image"
import { AlertCircle, Loader2 } from "lucide-react"
import api from "@/lib/api"
import { inicio, mensagemErro } from "@/lib/sessao"
import { marca, CHAVE_SESSAO } from "@/config/marca"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"

type Convite = { email: string; name: string | null; companyName: string | null }

// Quem recebe o link escolhe nome e senha aqui; depois entra pela página inicial.
function AceitaConvite() {
  const token = useSearchParams().get("token") || ""
  const router = useRouter()
  const [convite, setConvite] = useState<Convite | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [nome, setNome] = useState("")
  const [senha, setSenha] = useState("")
  const [confirma, setConfirma] = useState("")
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!token) {
      setErro("Link de convite incompleto.")
      return
    }
    api
      .get("/auth/invite", { params: { token } })
      .then((res) => {
        setConvite(res.data)
        setNome(res.data.name || "")
      })
      .catch((err) => setErro(mensagemErro(err)))
  }, [token])

  const envia = async (e: React.FormEvent) => {
    e.preventDefault()
    if (senha !== confirma) {
      setErro("As duas senhas não são iguais.")
      return
    }
    setEnviando(true)
    setErro(null)
    try {
      const res = await api.post("/auth/invite/accept", { token, name: nome, password: senha })
      localStorage.setItem(CHAVE_SESSAO, res.data.token)
      router.replace(inicio(res.data.user))
    } catch (err) {
      setErro(mensagemErro(err))
      setEnviando(false)
    }
  }

  if (!convite && !erro) return <Loader2 className="w-6 h-6 text-slate-500 animate-spin mx-auto" />

  if (!convite) {
    return (
      <div className="text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
        <p className="text-red-300">{erro}</p>
        <a href="/" className="text-sm text-slate-400 underline hover:text-white">Ir para o login</a>
      </div>
    )
  }

  return (
    <form onSubmit={envia} className="space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-white">Crie seu acesso</h1>
        <p className="text-sm text-slate-400">
          {convite.companyName ? <>Portal de <span className="text-white">{convite.companyName}</span> na {marca.nome}. </> : null}
          Seu login será <span className="text-white">{convite.email}</span>.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="nome" className="text-neutral-300">Seu nome</Label>
        <Input id="nome" required autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)}
          className="bg-neutral-900/50 border-white/10 text-white h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="senha" className="text-neutral-300">Senha (mínimo de 8 caracteres)</Label>
        <Input id="senha" type="password" required minLength={8} autoComplete="new-password" value={senha}
          onChange={(e) => setSenha(e.target.value)} className="bg-neutral-900/50 border-white/10 text-white h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirma" className="text-neutral-300">Repita a senha</Label>
        <Input id="confirma" type="password" required minLength={8} autoComplete="new-password" value={confirma}
          onChange={(e) => setConfirma(e.target.value)} className="bg-neutral-900/50 border-white/10 text-white h-11" />
      </div>
      {erro && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-200">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={enviando} className="w-full bg-white text-black hover:bg-neutral-200 font-semibold h-11">
        {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar no portal"}
      </Button>
    </form>
  )
}

export default function ConvitePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] p-6">
      <div className="w-full max-w-sm space-y-8">
        <Image src={marca.logos.completo} alt={marca.nome} width={175} height={40} />
        <Suspense fallback={null}>
          <AceitaConvite />
        </Suspense>
      </div>
    </div>
  )
}
