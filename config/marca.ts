// Marca do portal (white label). Troque os valores deste arquivo para usar o portal com a sua empresa:
// nome, logos, cores, contato e os planos que aparecem para o cliente. Nada mais no front precisa mudar.
//
// Os logos ficam em public/marca/ (troque os SVGs mantendo o nome ou aponte para outros arquivos aqui).
// O ícone da aba do navegador é app/icon.svg.

export type Plano = {
  id: string
  nome: string
  /** Valor mensal em reais; null mostra "Sob medida". */
  preco: number | null
  descricao: string
  recursos: string[]
  recomendado?: boolean
}

export const marca = {
  /** Nome que aparece no título da página, no menu e nos textos ("Fale com a Empresa Exemplo"). */
  nome: "Empresa Exemplo",
  /** Como o portal se apresenta no título da aba e nos textos de boas-vindas. */
  descricao: "Portal do cliente da Empresa Exemplo",
  /** Endereço público do portal, usado nas mensagens prontas de cobrança. */
  urlPortal: "https://portal.exemplo.com",

  logos: {
    /** Logo completo, para fundo escuro (login, convite, topo no celular). */
    completo: "/marca/logo.svg",
    /** Só o símbolo, para o menu lateral. */
    icone: "/marca/icone.svg",
  },

  /** Cores da marca. A primária vira as classes `bg-marca`/`text-marca` e o brilho do fundo estrelado. */
  cores: {
    primaria: "#4f8cff",
    secundaria: "#c06cff",
    fundo: "#050505",
  },

  contato: {
    /** WhatsApp com DDI e DDD, só números. */
    whatsapp: "5511900000000",
    email: "contato@exemplo.com",
  },

  /** Planos mostrados em /plans e oferecidos no cadastro de cliente do /admin. */
  planos: [
    {
      id: "basico",
      nome: "Básico",
      preco: 99,
      descricao: "O essencial para estar on-line.",
      recursos: ["Site de uma página", "Hospedagem e domínio inclusos", "Certificado de segurança (SSL)", "Botão do WhatsApp", "Manutenção mensal"],
    },
    {
      id: "profissional",
      nome: "Profissional",
      preco: 299,
      recomendado: true,
      descricao: "Site completo, atendimento e posts.",
      recursos: ["Tudo do Básico", "Site com várias páginas", "Atendimento automático no WhatsApp", "4 posts por mês", "Relatório mensal de resultados"],
    },
    {
      id: "sob-medida",
      nome: "Sob medida",
      preco: null,
      descricao: "Projeto pensado para a sua operação.",
      recursos: ["Tudo do Profissional", "Loja virtual ou sistema web", "Integrações com o seu sistema", "Atendimento dedicado"],
    },
  ] as Plano[],
}

/** Chave do token de sessão no localStorage. */
export const CHAVE_SESSAO = "portal_token"

/** Modo demonstração: o front responde sozinho com dados fictícios, sem API nem banco (veja lib/demo.ts). */
export const MODO_DEMO = process.env.NEXT_PUBLIC_DEMO === "1" || process.env.NEXT_PUBLIC_DEMO === "true"
