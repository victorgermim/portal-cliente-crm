// Formatos usados nas telas do cliente e da equipe.

/** "Maria Teste" -> "MT"; uma palavra só -> duas primeiras letras. */
export function iniciais(nome: string) {
  const p = nome.replace(/@.*/, "").trim().split(/\s+/).filter(Boolean)
  if (!p.length) return "?"
  return (p.length > 1 ? p[0][0] + p[p.length - 1][0] : p[0].slice(0, 2)).toUpperCase()
}

export const real = (v: number | null | undefined) =>
  v || v === 0 ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"

export const dataBR = (d: string | null | undefined) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR") : "—")

export const dataHora = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"

/** "há 5 min", "há 3 dias": para o "conferido há" do monitor. */
export function ha(d: string | null | undefined) {
  if (!d) return "—"
  const s = (Date.now() - new Date(d).getTime()) / 1000
  if (s < 60) return "agora"
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  const dias = Math.floor(s / 86400)
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`
}

/** Dias até a data (negativo se já passou). */
export const diasAte = (d: string | null | undefined) =>
  d ? Math.ceil((new Date(d.length === 10 ? `${d}T12:00:00` : d).getTime() - Date.now()) / 864e5) : null

/** Link do WhatsApp; número com DDD e sem o 55 ganha o código do Brasil. */
export function whatsappLink(numero: string, texto?: string) {
  const n = numero.replace(/\D/g, "")
  return `https://wa.me/${n.length <= 11 ? `55${n}` : n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`
}

export const STATUS_FATURA: Record<string, { rotulo: string; cor: string }> = {
  PAID: { rotulo: "Paga", cor: "bg-green-500/10 text-green-400 border-green-500/20" },
  PENDING: { rotulo: "Em aberto", cor: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" },
  OVERDUE: { rotulo: "Atrasada", cor: "bg-red-500/10 text-red-400 border-red-500/20" },
  REVIEW: { rotulo: "Pagamento em análise", cor: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
}

export const STATUS_POST: Record<string, { rotulo: string; cor: string }> = {
  PENDING_APPROVAL: { rotulo: "Aguardando sua aprovação", cor: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" },
  APPROVED: { rotulo: "Aprovado", cor: "bg-green-500/10 text-green-400 border-green-500/20" },
  CHANGES_REQUESTED: { rotulo: "Ajuste pedido", cor: "bg-orange-500/10 text-orange-400 border-orange-500/20" },
  PUBLISHED: { rotulo: "Publicado", cor: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
}

export const STATUS_TICKET: Record<string, { rotulo: string; cor: string }> = {
  OPEN: { rotulo: "Aberto", cor: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  IN_PROGRESS: { rotulo: "Em andamento", cor: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" },
  RESOLVED: { rotulo: "Concluído", cor: "bg-green-500/10 text-green-400 border-green-500/20" },
}
