"use client"

import { Canvas } from "@react-three/fiber"
import { Environment } from "@react-three/drei"
import { Suspense } from "react"
import { usePathname } from "next/navigation"
import Mascote3D from "./Mascote3D"
import { useInterface } from "@/lib/store"
import { marca } from "@/config/marca"

// O mascote do canto abre o cartão de contato. Pequeno para não cobrir o conteúdo,
// e fora do /admin, onde quem está logado já é a própria equipe.
export default function BotaoContato() {
  const { alternaContato, contatoAberto } = useInterface()
  if (usePathname().startsWith("/admin")) return null
  const rotulo = contatoAberto ? "Fechar contato" : `Fale com a ${marca.nome}`

  return (
    <div className="fixed bottom-3 right-3 w-16 h-16 lg:bottom-5 lg:right-5 lg:w-24 lg:h-24 z-50 pointer-events-none">
      <button
        type="button"
        className="w-full h-full pointer-events-auto cursor-pointer hover:scale-105 transition-transform duration-300 rounded-full"
        onClick={() => alternaContato()}
        aria-label={rotulo}
        title={rotulo}
      >
        <Canvas camera={{ position: [0, 0, 3.4], fov: 45 }} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={0.5} />
          <pointLight position={[10, 10, 10]} />
          <Suspense fallback={null}>
            <Mascote3D />
            <Environment preset="city" />
          </Suspense>
        </Canvas>
      </button>
    </div>
  )
}
