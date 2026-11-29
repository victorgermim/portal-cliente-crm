"use client"

import * as React from "react"
import Image from "next/image"
import {
  BookOpen,
  Bot,
  Frame,
  Map,
  PieChart,
  Settings2,
  SquareTerminal,
  Users,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

import { useSessao } from "@/lib/sessao"
import { marca } from "@/config/marca"

// Menu do cliente.
const data = {
  navMain: [
    {
      title: "Início",
      url: "/dashboard",
      icon: SquareTerminal,
      isActive: true,
      items: [], // Single items for now, logic in NavMain handles sub-items
    },
    {
      title: "Meu site e posts",
      url: "/services",
      icon: Bot,
      items: [],
    },
    {
      title: "Solicitações",
      url: "/requests",
      icon: BookOpen,
      items: [],
    },
    {
      title: "Financeiro",
      url: "/finance",
      icon: PieChart,
      items: [],
    },
    {
      title: "Planos",
      url: "/plans",
      icon: Map,
      items: [],
    },
    {
      title: "Configurações",
      url: "/settings",
      icon: Settings2,
      items: [],
    },
  ],
}

// Menu da equipe.
const navEquipe = [
  { title: "Clientes", url: "/admin", icon: Frame, isActive: true, items: [] },
  { title: "Leads", url: "/admin/leads", icon: Users, items: [] },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, company } = useSessao()
  const equipe = user.role === "equipe"
  return (
    <Sidebar collapsible="icon" {...props} className="border-r border-white/5">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-2">
            <Image src={marca.logos.icone} alt={marca.nome} width={32} height={32} className="size-8 shrink-0" priority />
            <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate font-bold text-white">{equipe ? marca.nome : company?.name || marca.nome}</span>
              <span className="truncate text-xs text-slate-400">{equipe ? "Equipe" : company?.plan ? `Plano ${company.plan}` : "Portal do cliente"}</span>
            </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={equipe ? navEquipe : company?.plan ? data.navMain : data.navMain.filter((i) => i.url !== "/plans")} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={{ name: user.name || user.email, email: user.email, avatar: "" }} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
