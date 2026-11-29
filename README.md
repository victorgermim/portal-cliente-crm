# Portal do cliente + CRM de leads (white label)

Modelo open source de **portal do cliente** para quem presta serviço recorrente (agências, estúdios,
desenvolvedores de site, social media) com um **CRM de leads** que lê as conversas do WhatsApp pelo Chatwoot.
A marca inteira (nome, logos, cores, contato e planos) fica em um arquivo só: `config/marca.ts`.

## Para quem é

- Quem vende site, manutenção ou conteúdo por mensalidade e quer que o cliente acompanhe tudo sozinho.
- Quem prospecta pelo WhatsApp e quer ver as conversas num quadro por etapa, sem planilha.

## Recursos

**Para o cliente**

- Login por e-mail e senha; acesso por link de convite (uso único, vale 7 dias).
- Painel com o site no ar ou fora, tempo de resposta, nota do PageSpeed, validade do SSL e do domínio.
- Histórico do que foi mudado no site e linha do tempo da conta.
- Posts para aprovar ou pedir ajuste.
- Financeiro: faturas, Pix copia e cola com QR Code e botão "Já paguei".
- Solicitações com conversa entre cliente e equipe.
- Planos, configurações da conta e convite da própria equipe.

**Para a equipe (`/admin`)**

- Visão geral: receita mensal, recebido no mês, em aberto, atrasados e pagamentos informados.
- Cadastro de clientes, convites, mensalidades automáticas, faturas avulsas, sites, posts e histórico.
- Sites fora do ar e cadeado ou domínio vencendo.
- CRM de leads (`/admin/leads`): conversas do Chatwoot num quadro por etapa, atualizado a cada 20 segundos,
  com destaque para "sua vez", anotações e etapa manual.

**Rotinas da API**: monitor dos sites a cada 5 minutos, validade de SSL e domínio (RDAP), nota do PageSpeed e
foto do site uma vez por semana, e geração das mensalidades 10 dias antes do vencimento.

## Stack

- Front: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, React Three Fiber.
- API (`api/`): Node.js 22+ sem framework (`node:http`) e MySQL 8 ou MariaDB (`mysql2`).
- Integrações opcionais: Pix estático (BR Code, sem gateway), Chatwoot (só leitura), PageSpeed e Microlink.

## Como rodar

### Só para ver (modo demonstração, sem banco)

```bash
npm install
cp .env.example .env.local        # e troque NEXT_PUBLIC_DEMO para 1
npm run dev
```

Abra http://localhost:3000 e use os botões **Entrar como cliente** ou **Entrar como equipe**
(ou `cliente@exemplo.com` / `equipe@exemplo.com`, senha `demo1234`). Tudo é fictício, fica na memória do
navegador e volta ao estado inicial quando a página recarrega. O código do modo demo está em `lib/demo.ts`.

### Com a API e o banco

```bash
# API
cd api
npm install
cp .env.example .env              # preencha DATABASE_URL, PORTAL_URL e ADMIN_EMAIL
npm run dev                       # cria as tabelas portal_* e imprime o link para criar a senha da equipe

# Front, em outro terminal
cd ..
cp .env.example .env.local        # NEXT_PUBLIC_API_URL=http://localhost:3001 e NEXT_PUBLIC_DEMO=0
npm run dev
```

Na primeira subida a API cria a conta de `ADMIN_EMAIL` e escreve no log um link de convite. Abra o link,
escolha a senha e você cai no `/admin`. Lá você cadastra os clientes e manda o convite de cada um.

A API também tem um `Dockerfile` (`api/Dockerfile`) para subir em qualquer serviço que rode contêiner.

### Variáveis de ambiente

| Onde | Variável | Para quê |
| --- | --- | --- |
| front | `NEXT_PUBLIC_API_URL` | Endereço da API |
| front | `NEXT_PUBLIC_DEMO` | `1` liga o modo demonstração |
| api | `DATABASE_URL` | `mysql://usuario:senha@host:3306/banco` |
| api | `PORTAL_URL` | Endereço do front (CORS e links de convite) |
| api | `ADMIN_EMAIL`, `ADMIN_NOME` | Conta da equipe criada na primeira subida |
| api | `PIX_CHAVE`, `PIX_NOME`, `PIX_CIDADE`, `PIX_PREFIXO` | Pix copia e cola (opcional) |
| api | `CHATWOOT_URL`, `CHATWOOT_TOKEN`, `CHATWOOT_CONTA`, `CHATWOOT_CAIXA`, `CHATWOOT_IGNORAR` | CRM de leads (opcional) |
| api | `PAGESPEED_KEY`, `MONITOR_USER_AGENT`, `ROTINAS` | Rotinas e monitor (opcional) |

Os modelos com valores fictícios estão em `.env.example` e `api/.env.example`. Nunca suba o `.env` de verdade.

## Como personalizar a marca

Tudo fica em **`config/marca.ts`**:

- `nome`, `descricao` e `urlPortal`: textos do portal e das mensagens prontas.
- `logos.completo` e `logos.icone`: troque os arquivos em `public/marca/` (o ícone da aba é `app/icon.svg`).
- `cores.primaria`, `cores.secundaria` e `cores.fundo`: viram as classes `bg-marca`, `text-marca` e
  `marca-secundaria` do Tailwind, o brilho do fundo estrelado e a luz do mascote 3D.
- `contato.whatsapp` e `contato.email`: botões de contato do cliente.
- `planos`: nome, preço, descrição e recursos de cada plano (tela `/plans` e cadastro no `/admin`).

Os componentes visuais da marca (fundo estrelado, mascote 3D, botão e cartão de contato) estão em
`components/marca/`.

### CRM e Chatwoot

O CRM só faz leitura no Chatwoot. Ele lista as conversas da caixa `CHATWOOT_CAIXA` e, se o contato tiver
atributos personalizados `prospeccao_*` (empresa, etapa, link da proposta, visitas à proposta), usa esses dados
para montar as etapas automáticas. Etapa manual e anotação ficam na tabela `portal_leads` do portal.

## Estrutura de pastas

```
app/                  telas (Next.js App Router)
  page.tsx            login
  convite/            aceite do convite
  (dash)/dashboard    painel do cliente
  (dash)/services     site e posts
  (dash)/finance      faturas e Pix
  (dash)/requests     solicitações
  (dash)/plans        planos
  (dash)/settings     conta e equipe
  (dash)/admin        área da equipe e CRM de leads (admin/leads)
components/
  marca/              fundo, mascote 3D e contato da marca
  ui/                 componentes shadcn/ui
config/marca.ts       a marca (white label)
lib/                  cliente da API, sessão, formatos e modo demo
public/marca/         logos
api/
  src/server.mjs      rotas
  src/auth.mjs        senhas, sessão e convites
  src/db.mjs          tabelas (criadas sozinhas)
  src/pix.mjs         Pix copia e cola
  src/leads.mjs       CRM lido do Chatwoot
  src/rotinas.mjs     monitor, validades, PageSpeed e mensalidades
```

## Licença

MIT. Veja [LICENSE](LICENSE).
