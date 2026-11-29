import { toast } from "sonner"
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Copia um link de convite e avisa o que fazer com ele. */
export function copiaLink(link: string) {
  navigator.clipboard.writeText(link).then(
    () => toast.success("Link copiado. Mande para a pessoa pelo WhatsApp ou e-mail."),
    () => toast.error("Não deu para copiar; selecione o link e copie à mão."),
  )
}
