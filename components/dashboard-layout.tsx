import Image from "next/image"
import { AppSidebar } from "@/components/app-sidebar"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import BotaoContato from "./marca/BotaoContato"
import CartaoContato from "./marca/CartaoContato"
import { Canvas } from "@react-three/fiber"
import FundoEstrelado from "./marca/FundoEstrelado"
import { marca } from "@/config/marca"
import { Suspense } from "react"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <SidebarProvider>
            {/* Fundo estrelado fixo atrás de todas as telas */}
            <div className="fixed inset-0 z-0 pointer-events-none">
                <Canvas gl={{ antialias: false, alpha: true }}>
                    <Suspense fallback={null}>
                       <FundoEstrelado />
                    </Suspense>
                </Canvas>
            </div>

            <AppSidebar />
            
            <SidebarInset className="bg-transparent z-10 relative flex flex-col h-full overflow-hidden">
                <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 border-b border-white/5 bg-black/20 backdrop-blur-md lg:hidden">
                    <div className="flex items-center gap-2 px-4">
                        <SidebarTrigger className="-ml-1 text-slate-200 hover:text-white" />
                        <Separator orientation="vertical" className="mr-2 h-4 bg-white/10" />
                        <Image src={marca.logos.completo} alt={marca.nome} width={118} height={27} priority />
                    </div>
                </header>

                <main className="flex-1 overflow-auto p-6 pb-24 lg:p-8 lg:pb-32">
                    {children}
                </main>

                <BotaoContato />
                <CartaoContato />
            </SidebarInset>
        </SidebarProvider>
    )
}
