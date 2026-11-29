"use client"

import { Stars, Sparkles } from "@react-three/drei"
import { marca } from "@/config/marca"

/** Fundo animado das telas, com o brilho nas cores da marca (config/marca.ts). */
export default function FundoEstrelado() {
  return (
    <>
      <color attach="background" args={[marca.cores.fundo]} />
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      <Sparkles count={500} scale={10} size={2} speed={0.4} opacity={0.5} noise={0.2} color={marca.cores.primaria} />
      <Sparkles count={200} scale={15} size={4} speed={0.2} opacity={0.3} noise={0.1} color={marca.cores.secundaria} />
    </>
  )
}
