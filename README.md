[Reading 120 lines from start (total: 120 lines, 0 remaining)]

# Campus Rural

Campus Rural é uma aplicação web progressiva (PWA) de organização acadêmica pessoal, projetada para estudantes de qualquer universidade. Permite cadastrar e acompanhar disciplinas, horários, avaliações, notas, eventos, materiais e anotações, com recursos de consulta do campus configurável e avisos públicos.

> [!IMPORTANT]
> **Projeto independente e não oficial.** Campus Rural não é afiliado, mantido, endossado ou oficialmente associado a nenhuma universidade, sistema acadêmico ou órgão institucional. Não é um cliente oficial nem representa os sistemas institucionais de qualquer instituição. Marcas e conteúdos institucionais pertencem aos respectivos titulares.

## Configurando para o seu campus

O mapa usa Leaflet e OpenStreetMap, sem chave de API. Para adaptar a aplicação a outra universidade, edite somente `src/lib/campus-config.ts`: informe `institutionName`, `campusName`, `center` (latitude/longitude), `initialZoom` e os itens de `places` (nome, categoria, coordenadas e descrição opcional). O arquivo contém um conjunto de demonstração comentado; substitua os dados de exemplo pelos do seu campus. Para habilitar integrações institucionais (portal, calendário, biblioteca e contatos), ajuste também os endereços e contatos no objeto `sources` do mesmo arquivo. Os componentes leem a configuração automaticamente.

Exemplo mínimo:

```ts
export const CAMPUS_CONFIG = {
  institutionName: "Universidade Exemplo",
  campusName: "Campus Central",
  center: { latitude: -23.55, longitude: -46.63 },
  initialZoom: 15,
  places: [
    { id: "biblioteca", name: "Biblioteca", category: "Serviços", latitude: -23.551, longitude: -46.631, description: "Biblioteca central" },
  ],
};
```

## Funcionalidades

- cadastro manual de perfil acadêmico, disciplinas, turmas, horários, avaliações e notas;
- calendário de atividades e acompanhamento de horas complementares;
- cadernos, notas, materiais e gravações de aula;
- organização por disciplina e consulta de conteúdos;
- mapa e informações de localização do campus;
- avisos públicos e preferências de notificação;
- experiência PWA com recursos offline por usuário;
- autenticação e isolamento de dados por conta;
- armazenamento opcional no OneDrive pessoal do usuário;
- transcrição e resumo opcionais com OpenAI.

## Stack

- Next.js 16 (App Router), React 19 e TypeScript;
- Tailwind CSS 4;
- Clerk para autenticação;
- PostgreSQL/Neon e Drizzle ORM;
- Vercel para hospedagem e funções;
- Web Push, Microsoft Graph/OneDrive e OpenAI, quando configurados.

## Requisitos

- Node.js compatível com Next.js 16 (Node.js 20.9 ou superior);
- npm;
- PostgreSQL local ou projeto Neon;
- conta de desenvolvimento Clerk para autenticação.

## Rodar localmente

1. Instale dependências:

   ```bash
   npm install
   ```

2. Copie o modelo de ambiente e preencha as credenciais de desenvolvimento:

   ```bash
   cp .env.example .env.local
   ```

   No Windows PowerShell, use `Copy-Item .env.example .env.local`. Nunca compartilhe ou versione `.env.local`.

3. Crie/aplique as migrações no banco de desenvolvimento:

   ```bash
   npm run db:migrate
   ```

4. Inicie:

   ```bash
   npm run dev
   ```

   A aplicação ficará disponível em `http://localhost:3000`.

Variáveis de ambiente:

**Obrigatórias**
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` e `CLERK_SECRET_KEY`: autenticação Clerk.
- `DATABASE_URL`: conexão PostgreSQL/Neon.
- `NEXT_PUBLIC_APP_URL`: URL base da instância (localmente, `http://localhost:3000`).
- `DEVICE_COOKIE_SECRET`: segredo aleatório usado na proteção de estado/cookies.

**Opcionais**
- Banco direto: `DATABASE_URL_UNPOOLED` (conexão sem pool usada por `getDirectPool`) e `POSTGRES_URL_NON_POOLING` (fallback lido se `DATABASE_URL_UNPOOLED` estiver vazia).
- OneDrive/Microsoft Entra: `ONEDRIVE_TENANT_ID`, `ONEDRIVE_CLIENT_ID`, `ONEDRIVE_CLIENT_PRIVATE_KEY`, `ONEDRIVE_CERT_THUMBPRINT`, `ONEDRIVE_REDIRECT_URI` (URL de retorno do OAuth) e `ONEDRIVE_TOKEN_ENCRYPTION_KEY` (chave base64 de 32 bytes usada para cifrar o token de atualização).
- OpenAI: `OPENAI_API_KEY`, `OPENAI_TRANSCRIPTION_MODEL` e `OPENAI_SUMMARY_MODEL`.
- Web Push: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT`.

Use valores exclusivos de desenvolvimento. Consulte [.env.example](.env.example) para o modelo sem credenciais.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor local de desenvolvimento |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação TypeScript |
| `npm run test` | Testes automatizados |
| `npm run build` | Build de produção local |
| `npm run db:generate` | Gera migrações Drizzle |
| `npm run db:migrate` | Aplica migrações no banco configurado |

Execute lint, typecheck, testes e build antes de abrir um PR.

## Deploy

O deploy pode ser feito na Vercel, com PostgreSQL/Neon e Clerk configurados para o ambiente de destino. Configure as variáveis de ambiente no painel da Vercel e aplique migrações no banco correto antes de liberar a versão. Não use credenciais de produção em ambientes de teste. Este repositório não executa deploy automaticamente como parte das contribuições.

## Dados de demonstração

Não há seed automático: a aplicação exige uma identidade Clerk válida e cria os registros vinculados ao usuário autenticado. Para testar, use um projeto Clerk e banco **exclusivos de desenvolvimento**, cadastre dados fictícios pela interface e nunca use dados reais de estudantes, docentes ou turmas. As fixtures dos testes automatizados são sintéticas.

## Capturas de tela

> **Pendente:** adicionar capturas feitas com dados inteiramente fictícios, sem nomes, e-mails, matrículas, notas ou outros dados pessoais. As capturas locais existentes não são distribuídas pelo repositório.

## Privacidade, termos e segurança

- [Política de Privacidade](docs/PRIVACY-POLICY.md)
- [Termos de Uso](docs/TERMS-OF-USE.md)
- [Como reportar vulnerabilidades](SECURITY.md)
- [Contribuir](CONTRIBUTING.md)
- [Créditos e situação das imagens](docs/ASSET-ATTRIBUTION.md)

Antes de operar uma instância pública, o controlador deve revisar os textos jurídicos e manter o canal de contato atualizado. As ilustrações SVG originais são cobertas pela licença MIT; os dados do mapa são do OpenStreetMap, sob ODbL, com atribuição visível na interface. Consulte [ASSET-ATTRIBUTION.md](docs/ASSET-ATTRIBUTION.md).

## Licença

O código e as ilustrações originais são distribuídos sob a licença MIT. Os dados cartográficos do OpenStreetMap permanecem sob ODbL e não são relicenciados pela MIT. Consulte [ASSET-ATTRIBUTION.md](docs/ASSET-ATTRIBUTION.md) e [LICENSE](LICENSE).

[executed on device: MartinsDELL (d6490981-3b9b-4fce-bc03-d0ef26446957)]