# Contribuindo

Obrigado por considerar uma contribuição ao Campus Rural.

## Preparação

1. Instale Node.js 20.9+ e npm.
2. Faça um fork e clone seu fork.
3. Execute `npm install`.
4. Configure um Clerk e PostgreSQL/Neon **exclusivos para desenvolvimento**.
5. Copie `.env.example` para `.env.local` e configure as variáveis obrigatórias.
6. Execute `npm run db:migrate` e `npm run dev`.

Nunca use dados pessoais reais em exemplos, capturas de tela, fixtures ou bancos de demonstração.

## Convenções

- TypeScript estrito e componentes React funcionais.
- Mantenha a separação multiusuário: toda leitura, alteração e exclusão de dados deve ser escopada ao usuário autenticado.
- Valide entradas no servidor e sanitize conteúdo HTML não confiável.
- Não adicione integração com SIGAA nem coleta automatizada de dados institucionais.
- Não inclua segredos, arquivos de ambiente, exports, screenshots pessoais ou dados reais.
- Prefira dependências já existentes e mudanças pequenas, focadas e testáveis.
- Preserve acessibilidade, navegação por teclado e comportamento responsivo.

## Testes

Antes de enviar alterações, execute:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Inclua ou atualize testes para alterações de lógica. Não conecte testes a bancos ou serviços de produção.

## Commits e pull requests

Use mensagens curtas no padrão Conventional Commits, por exemplo:

- `feat: add calendar export`
- `fix: validate uploaded material metadata`
- `docs: clarify local setup`
- `test: anonymize academic fixtures`

Abra um PR com objetivo, contexto, mudanças, como testar e riscos conhecidos. Inclua capturas apenas se forem necessárias e produzidas com dados fictícios. Não inclua alterações de deploy ou credenciais.

## Escopo e revisão

Issues e PRs podem ser discutidos publicamente, mas vulnerabilidades devem ser reportadas de forma privada conforme [SECURITY.md](SECURITY.md). A abertura do repositório e qualquer deploy são decisões separadas dos mantenedores.
