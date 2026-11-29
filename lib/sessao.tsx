"use client"

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import api from "@/lib/api"
import { CHAVE_SESSAO } from "@/config/marca"

export type Usuario = {
  id: number
  name: string | null
  email: string
  phone: string | null
  role: "equipe" | "admin" | "member"
  status: string
  companyId: number | null
}

type Sessao = {
  user: Usuario
  company: { id: number; name: string; plan: string | null; onboarded: boolean } | null
  recarrega: () => Promise<void>
}

const Contexto = createContext<Sessao | null>(null)

export function useSessao() {
  const s = useContext(Contexto)
  if (!s) throw new Error("useSessao fora do SessaoProvider")
  return s
}

export function sair() {
  localStorage.removeItem(CHAVE_SESSAO)
  window.location.href = "/"
}

/** Destino depois do login: a equipe vai para /admin, o cliente para /dashboard. */
export const inicio = (u: Pick<Usuario, "role">) => (u.role === "equipe" ? "/admin" : "/dashboard")

// Telas internas: sem sessão volta para o login; a equipe fica no /admin e o cliente fora dele.
export function SessaoProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const caminho = usePathname()
  const [sessao, setSessao] = useState<Omit<Sessao, "recarrega"> | null>(null)

  const recarrega = useCallback(async () => {
    const res = await api.get("/me")
    setSessao(res.data)
  }, [])

  useEffect(() => {
    if (!localStorage.getItem(CHAVE_SESSAO)) {
      router.replace("/")
      return
    }
    recarrega().catch(() => router.replace("/"))
  }, [recarrega, router])

  useEffect(() => {
    if (!sessao) return
    const naAdmin = caminho.startsWith("/admin")
    if (sessao.user.role === "equipe" && !naAdmin) router.replace("/admin")
    if (sessao.user.role !== "equipe" && naAdmin) router.replace("/dashboard")
  }, [sessao, caminho, router])

  if (!sessao) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <Loader2 className="w-6 h-6 text-slate-500 animate-spin" />
      </div>
    )
  }

  return <Contexto.Provider value={{ ...sessao, recarrega }}>{children}</Contexto.Provider>
}

/** Mensagem de erro que a API devolve, ou uma genérica. */
export function mensagemErro(err: unknown, padrao = "Erro de conexão. Tente de novo.") {
  const e = err as { response?: { data?: { error?: string } } }
  return e?.response?.data?.error || padrao
}
