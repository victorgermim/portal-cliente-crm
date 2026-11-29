import { create } from "zustand"

// Estado da interface compartilhado entre telas: humor do mascote 3D e o cartão de contato aberto.
type Tema = "crescimento" | "automacao" | "design" | "neutro"
type EstadoMascote = "DORMINDO" | "ACORDADO" | "COMANDO" | "PROJETANDO"

interface EstadoApp {
  tema: Tema
  estadoMascote: EstadoMascote
  contatoAberto: boolean

  setTema: (tema: Tema) => void
  setEstadoMascote: (estado: EstadoMascote) => void
  setContatoAberto: (aberto: boolean) => void
  alternaContato: () => void
}

export const useInterface = create<EstadoApp>((set) => ({
  tema: "neutro",
  estadoMascote: "ACORDADO",
  contatoAberto: false,

  setTema: (tema) => set({ tema }),
  setEstadoMascote: (estadoMascote) => set({ estadoMascote }),
  setContatoAberto: (contatoAberto) => set({ contatoAberto }),
  alternaContato: () => set((s) => ({ contatoAberto: !s.contatoAberto })),
}))
