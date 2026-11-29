import { SessaoProvider } from "@/lib/sessao"

export default function DashLayout({ children }: { children: React.ReactNode }) {
  return <SessaoProvider>{children}</SessaoProvider>
}
