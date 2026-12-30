[Reading 79 lines from start (total: 79 lines, 0 remaining)]

# Política de Privacidade — Campus Rural

**Modelo para revisão antes de operar publicamente.** O mantenedor deve preencher os campos entre colchetes e validar este texto com orientação jurídica adequada.

**Última atualização:** 30 de dezembro de 2026.

## 1. Controlador e contato

O controlador dos dados pessoais tratados na instância operada é **Igor de Souza Martins**.

Canal para dúvidas e solicitações de titulares: **creativeweb2026@gmail.com**.
Encarregado/DPO, se aplicável: **creativeweb2026@gmail.com**.

## 2. Dados tratados

Dependendo dos recursos utilizados, o Campus Rural pode tratar:

- **Conta e autenticação:** identificador da conta Clerk, endereço de e-mail principal e informações técnicas necessárias à sessão.
- **Dados acadêmicos inseridos pelo usuário:** curso, período, disciplinas, códigos, turmas, docentes, horários, locais, avaliações, notas, frequência, atividades e eventos.
- **Cadernos e conteúdo:** títulos, textos, notas, preferências, links, materiais anexados, metadados de arquivos e lixeira.
- **Gravações de aula:** arquivos de áudio, duração, metadados, transcrições e resumos. Uma gravação pode conter voz, imagem ou informações de professores, colegas e terceiros.
- **Preferências e operação:** inscrições e preferências de notificações, estado de avisos, informações de dispositivo e registros técnicos necessários à segurança e diagnóstico.

O serviço não deve ser usado para inserir dados pessoais de terceiros sem base legal e autorização apropriadas.

## 3. Finalidades e bases legais

Os dados são utilizados para autenticar o usuário, fornecer as funcionalidades solicitadas, sincronizar conteúdos, proteger contas, manter a segurança, corrigir falhas e cumprir obrigações legais.

O controlador deve definir e documentar a base legal aplicável a cada finalidade, nos termos da LGPD. Quando o tratamento depender de consentimento, ele deve ser livre, informado, específico, demonstrável e revogável. Recursos opcionais de terceiros devem ser ativados de forma consciente.

## 4. Gravações e voz de terceiros

O usuário é responsável por verificar, antes de gravar, se possui autorização e base legal para registrar a aula e a voz de professores, colegas ou outras pessoas. Deve observar regras institucionais, direitos de personalidade, direitos autorais e normas aplicáveis. Não grave conversas privadas ou pessoas sem autorização quando ela for necessária.

Quando a transcrição ou resumo por IA estiver habilitado, áudio ou texto poderá ser enviado à API da OpenAI configurada pelo operador. O usuário deve informar os participantes e obter as autorizações necessárias antes de realizar esse envio. A opção deve permanecer desativada quando não houver base legal ou autorização.

## 5. Onde os dados ficam

- **Clerk:** identidade, autenticação e dados de conta.
- **PostgreSQL/Neon:** perfil acadêmico, disciplinas, avaliações, eventos, preferências, cadernos e metadados/conteúdo armazenado no banco.
- **Vercel:** execução e hospedagem da aplicação, podendo gerar registros técnicos e de segurança.
- **Dispositivo do usuário:** cache offline local em IndexedDB/Cache Storage, com expiração de dados acadêmicos em até 7 dias sem renovação; o usuário pode limpar os dados do navegador.
- **OneDrive:** quando conectado pelo usuário, materiais podem ser enviados à pasta de aplicativo (AppFolder) da conta Microsoft do próprio usuário.
- **OpenAI:** quando a integração opcional é utilizada, os dados enviados são processados conforme os termos e políticas do provedor.

O operador deve revisar contratos, regiões de processamento, suboperadores e configurações de retenção dos fornecedores antes de disponibilizar a instância.

## 6. Compartilhamento

Os dados são compartilhados apenas com fornecedores necessários à autenticação, hospedagem, banco de dados e integrações que o usuário habilitar, ou quando houver obrigação legal. O projeto não deve vender dados pessoais.

## 7. Retenção e segurança

Os dados são mantidos enquanto a conta estiver ativa ou pelo tempo necessário às finalidades informadas e obrigações legais. Backups e logs dos fornecedores podem permanecer por períodos próprios, conforme seus contratos e políticas. O cache offline local expira em até 7 dias sem renovação e pode ser removido pela função de exclusão ou pela limpeza dos dados do navegador.

São adotadas medidas técnicas como autenticação, isolamento por usuário, validação de entradas, proteção de conteúdo e controles de acesso. Nenhum sistema é absolutamente seguro; incidentes devem ser tratados e comunicados conforme a legislação aplicável.

## 8. Direitos do titular

O titular pode solicitar, conforme a LGPD, confirmação e acesso, correção, anonimização, bloqueio ou eliminação de dados, portabilidade quando aplicável, informação sobre compartilhamentos, revogação do consentimento e revisão de decisões automatizadas quando cabível.

Solicitações devem ser enviadas ao contato indicado na seção 1. O controlador poderá solicitar informações proporcionais para confirmar a identidade do requerente.

## 9. Exclusão e exportação

A aplicação disponibiliza ou pretende disponibilizar exportação de dados em JSON e exclusão da conta. A exclusão de dados em fornecedores externos, backups e arquivos no OneDrive pode exigir etapas adicionais e observar os prazos de retenção desses fornecedores. Consulte o operador para confirmação.

## 10. Crianças e adolescentes

A aplicação não é direcionada a crianças. O tratamento de dados de crianças e adolescentes deve observar o melhor interesse e os requisitos específicos da LGPD.

## 11. Alterações

Esta política pode ser atualizada para refletir mudanças legais, técnicas ou operacionais. A versão vigente deve ser publicada pela instância responsável, com a data de atualização.

## 12. Projeto independente

Campus Rural é um projeto independente e não oficial, sem vínculo institucional com a UFRRJ ou o SIGAA. O nome da universidade e demais marcas são de seus respectivos titulares.

[executed on device: MartinsDELL (d6490981-3b9b-4fce-bc03-d0ef26446957)]