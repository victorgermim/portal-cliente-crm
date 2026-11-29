import { redirect } from "next/navigation"

// Links antigos de acesso por e-mail: o portal agora entra com senha.
export default function Verify() {
  redirect("/")
}
