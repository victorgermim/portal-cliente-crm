"use client"

import { ExternalLink, Gauge, Globe, Lock, CalendarClock, Activity } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ha, dataBR, diasAte } from "@/lib/formato"
import { marca } from "@/config/marca"

export type Site = {
  id: number; name: string; url: string | null; status: string; performanceScore: number | null
  isUp: boolean | null; statusCode: number | null; responseMs: number | null; checkedAt: string | null; downSince: string | null
  sslExpiresAt: string | null; domainExpiresAt: string | null; pagespeedAt: string | null; screenshot?: string | null
}

const corNota = (n: number) => (n >= 90 ? "text-emerald-400" : n >= 50 ? "text-yellow-400" : "text-red-400")

function Validade({ icone: Icone, rotulo, data }: { icone: typeof Lock; rotulo: string; data: string | null }) {
  const dias = diasAte(data)
  const alerta = dias !== null && dias < 30
  return (
    <div className="flex items-center gap-3">
      <Icone className={`w-4 h-4 ${alerta ? "text-orange-400" : "text-slate-500"}`} />
      <div className="text-sm">
        <p className="text-slate-400">{rotulo}</p>
        <p className={alerta ? "text-orange-300" : "text-slate-200"}>
          {data ? `${dataBR(data)}${dias !== null && dias >= 0 ? ` · ${dias} dias` : ""}` : "Verificando"}
        </p>
      </div>
    </div>
  )
}

/** O site do cliente com o que o monitor do portal mede sozinho. */
export function CartaoSite({ site, compacto = false }: { site: Site; compacto?: boolean }) {
  const foto = site.screenshot
  const status =
    site.isUp === null ? { texto: site.url ? "Verificando" : "Em construção", cor: "bg-slate-500" }
    : site.isUp ? { texto: "No ar", cor: "bg-emerald-500" }
    : { texto: "Fora do ar", cor: "bg-red-500" }

  return (
    <Card className="glass-card overflow-hidden">
      <div className={`grid ${compacto ? "" : "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"}`}>
        <div className="relative aspect-[16/10] bg-white/5 border-b md:border-b-0 md:border-r border-white/5 overflow-hidden">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt={`Página inicial de ${site.name}`} className="w-full h-full object-cover object-top" loading="lazy" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-600">
              <Globe className="w-10 h-10" />
              {site.url && <span className="text-xs">A foto do site aparece em instantes</span>}
            </div>
          )}
          <span className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-black/70 backdrop-blur px-3 py-1 text-xs text-white">
            <span className={`w-2 h-2 rounded-full ${status.cor} ${site.isUp ? "animate-pulse" : ""}`} /> {status.texto}
          </span>
        </div>

        <CardContent className="p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-lg font-semibold text-white truncate">{site.name}</p>
              <p className="text-sm text-slate-500 truncate">{site.url?.replace(/^https?:\/\//, "") || "Endereço ainda não definido"}</p>
            </div>
            {site.url && (
              <Button size="sm" variant="outline" className="border-white/10 shrink-0" asChild>
                <a href={site.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4 mr-1" /> Abrir</a>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Activity className="w-4 h-4 text-slate-500" />
              <div className="text-sm">
                <p className="text-slate-400">Resposta</p>
                <p className="text-slate-200">{site.responseMs ? `${site.responseMs} ms` : "—"} <span className="text-slate-500 text-xs">{ha(site.checkedAt)}</span></p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Gauge className="w-4 h-4 text-slate-500" />
              <div className="text-sm">
                <p className="text-slate-400">Nota do Google</p>
                <p className={site.performanceScore !== null ? corNota(site.performanceScore) : "text-slate-500"}>
                  {site.performanceScore !== null ? `${site.performanceScore}/100` : "Aguardando medição"}
                </p>
              </div>
            </div>
            {!compacto && <Validade icone={Lock} rotulo="Cadeado (SSL) válido até" data={site.sslExpiresAt} />}
            {!compacto && <Validade icone={CalendarClock} rotulo="Domínio renovado até" data={site.domainExpiresAt} />}
          </div>

          {site.isUp === false && site.downSince && (
            <p className="text-sm text-red-300">Fora do ar desde {ha(site.downSince).replace("há ", "")} atrás. A equipe da {marca.nome} já foi avisada.</p>
          )}
          {!compacto && (
            <p className="text-xs text-slate-600">O site é conferido a cada 5 minutos. A nota do Google é medida no celular, uma vez por semana.</p>
          )}
        </CardContent>
      </div>
    </Card>
  )
}
