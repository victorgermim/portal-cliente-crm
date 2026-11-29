import { redirect } from "next/navigation"

// O cadastro guiado ainda não está pronto (o upload de arquivos não existe):
// por enquanto o cliente vai direto para o painel.
export default function Onboarding() {
  redirect("/dashboard")
}
