"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Loader2 } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Canvas } from "@react-three/fiber"
import { Environment } from "@react-three/drei"
import Mascote3D from "@/components/marca/Mascote3D"
import FundoEstrelado from "@/components/marca/FundoEstrelado"
import { marca, CHAVE_SESSAO, MODO_DEMO } from "@/config/marca"
import { whatsappLink } from "@/lib/formato"
import { CONTAS_DEMO } from "@/lib/demo"
import { Suspense } from "react"
import { inicio, mensagemErro } from "@/lib/sessao"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Quem já tem sessão vai direto para dentro.
  useEffect(() => {
    if (!localStorage.getItem(CHAVE_SESSAO)) return
    api.get('/me').then((res) => router.replace(inicio(res.data.user))).catch(() => {})
  }, [router])

  const entra = async (credenciais: { email: string; password: string }) => {
    setLoading(true)
    setError(null)

    try {
      const res = await api.post('/auth/login', credenciais)
      localStorage.setItem(CHAVE_SESSAO, res.data.token)
      router.push(inicio(res.data.user))
    } catch (err) {
      setError(mensagemErro(err))
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    entra({ email, password })
  }

  return (
    <div className="relative min-h-screen text-white lg:grid lg:grid-cols-2">
      
      {/* Global Galaxy Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <Canvas gl={{ antialias: false }}>
            <FundoEstrelado />
        </Canvas>
      </div>

      {/* Coluna da esquerda (desktop) / topo (celular): mascote 3D */}
      <div className="relative z-10 flex h-[26vh] w-full flex-col items-center justify-center overflow-hidden lg:h-full lg:sticky lg:top-0">
         {/* Mascote grande e centralizado */}
         <div className="relative w-full h-full max-w-[800px] aspect-square"> 
            <Canvas camera={{ position: [0, 0, 5.5], fov: 45 }} gl={{ antialias: true, alpha: true }}>
                <ambientLight intensity={0.5} />
                <pointLight position={[10, 10, 10]} />
                <Suspense fallback={null}>
                    <Mascote3D />
                    <Environment preset="city" />
                </Suspense>
            </Canvas>
         </div>
      </div>

      {/* Right Column (Desktop) / Bottom (Mobile) - Login Form */}
      <div className="relative z-10 flex flex-col items-center justify-center p-8 lg:p-16 lg:h-screen lg:overflow-y-auto">
        <div className="w-full max-w-sm space-y-8">
            <div className="text-center space-y-2 lg:text-left">
                <Image src={marca.logos.completo} alt={marca.nome} width={175} height={40} priority className="mx-auto mb-6 lg:mx-0" />
                <h1 className="text-3xl font-bold tracking-tight text-white">Bem-vindo(a)</h1>
                <p className="text-sm text-neutral-400">Entre com o e-mail e a senha do seu acesso.</p>
            </div>

            {MODO_DEMO && (
                <div className="space-y-3 p-4 rounded-lg border border-white/10 bg-white/5">
                    <p className="text-sm text-neutral-300">Modo demonstração: os dados são fictícios e nada sai do navegador.</p>
                    <div className="grid grid-cols-2 gap-2">
                        <Button type="button" variant="outline" className="border-white/10" disabled={loading} onClick={() => entra(CONTAS_DEMO.cliente)}>Entrar como cliente</Button>
                        <Button type="button" variant="outline" className="border-white/10" disabled={loading} onClick={() => entra(CONTAS_DEMO.equipe)}>Entrar como equipe</Button>
                    </div>
                </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="email" className="text-neutral-300">E-mail</Label>
                    <Input 
                        id="email" 
                        type="email" 
                        placeholder="nome@empresa.com" 
                        required 
                        className="bg-neutral-900/50 border-white/10 text-white placeholder:text-neutral-700 h-11 focus-visible:ring-blue-500/50 transition-all"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </div>
                <div className="space-y-2">
                <Label htmlFor="password" className="text-neutral-300">Senha</Label>
                <Input 
                    id="password" 
                    type="password" 
                    required 
                    className="bg-neutral-900/50 border-white/10 text-white placeholder:text-neutral-700 h-11 focus-visible:ring-blue-500/50 transition-all"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                </div>

                {error && (
                    <Alert variant="destructive" className="bg-red-900/20 border-red-900/50 text-red-200">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Erro</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                <Button 
                    type="submit" 
                    className="w-full bg-white text-black hover:bg-neutral-200 hover:scale-[1.02] transition-all font-semibold h-11"
                    disabled={loading}
                >
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Entrar"}
                </Button>
            </form>

            <div className="pt-4 border-t border-white/10 text-center lg:text-left">
                <p className="text-xs text-neutral-600">
                Ainda não tem acesso? O portal é para clientes da {marca.nome}: o acesso chega por um link de convite.
                Esqueceu a senha? Fale com a gente no{" "}
                <a href={whatsappLink(marca.contato.whatsapp)} className="underline hover:text-white transition-colors">WhatsApp</a>.
                </p>
            </div>
        </div>
      </div>
    </div>
  )
}
