# Créditos e licenças de imagens

**Revisado em 30 de dezembro de 2026.** As ilustrações vetoriais criadas para este repositório são originais e distribuídas sob a licença MIT do projeto. O mapa institucional de terceiro foi removido. A visualização geográfica é renderizada com Leaflet e tiles do OpenStreetMap.

## `public/campus/`

| Arquivo | Situação | Origem / atribuição |
| --- | --- | --- |
| `p1-ilustracao.svg` | Arte vetorial original, não documental. | Criada para o projeto; coberta pela licença MIT do repositório. |
| `pat-ilustracao.svg` | Arte vetorial original, não documental. | Criada para o projeto; coberta pela licença MIT do repositório. |
| `ice-ilustracao.svg` | Arte vetorial original, não documental. | Criada para o projeto; coberta pela licença MIT do repositório. |
| `pitagoras-ilustracao.svg` | Arte vetorial original, não documental. | Criada para o projeto; coberta pela licença MIT do repositório. |
| `instituto-educacao-ilustracao.svg` | Arte vetorial original, não documental. | Criada para o projeto; coberta pela licença MIT do repositório. |

As ilustrações são representações genéricas. Não devem ser interpretadas como fotografias, réplicas arquitetônicas ou confirmação visual das fachadas reais.

## `public/images/notice-covers/`

As sete capas anteriores tinham origem/licença não documentadas e foram substituídas por ilustrações SVG originais, sem fotografia de terceiros:

| Arquivo | Tema | Situação / origem |
| --- | --- | --- |
| `aa395-applied-informatics.svg` | Informática aplicada | Arte vetorial original do projeto, MIT. |
| `ab394-web-tools.svg` | Ferramentas web | Arte vetorial original do projeto, MIT. |
| `ic242-calculus.svg` | Cálculo | Arte vetorial original do projeto, MIT. |
| `ic593-web-systems.svg` | Sistemas web | Arte vetorial original do projeto, MIT. |
| `ic596-programming.svg` | Programação | Arte vetorial original do projeto, MIT. |
| `ic597-computer-architecture.svg` | Arquitetura de computadores | Arte vetorial original do projeto, MIT. |
| `ie277-psychology-si.svg` | Psicologia e SI | Arte vetorial original do projeto, MIT. |

## Mapa e bibliotecas

- **OpenStreetMap:** os dados cartográficos são disponibilizados sob a Open Database License (ODbL). A atribuição “© OpenStreetMap contributors” é exibida no mapa. Consulte https://www.openstreetmap.org/copyright.
- **Tiles:** o mapa usa `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, sem chave de API. O uso deve respeitar a política oficial de tiles: https://operations.osmfoundation.org/policies/tiles/.
- **Leaflet:** biblioteca de mapas utilizada na interface, licenciada sob BSD-2-Clause. Consulte https://leafletjs.com/ e https://github.com/Leaflet/Leaflet/blob/main/LICENSE.

## Arquivos removidos

Foram removidos do repositório os cinco arquivos fotográficos de prédios sem licença clara, as sete capas rasterizadas anteriores e o mapa institucional de terceiro sem licença de redistribuição confirmada. As ilustrações vetoriais originais substituem as fotografias; o mapa do campus é renderizado dinamicamente com Leaflet e tiles OpenStreetMap.

## Critério de liberação

- As ilustrações SVG originais podem ser redistribuídas nos termos da licença MIT do repositório.
- Os dados cartográficos do OpenStreetMap permanecem sob ODbL e não são relicenciados pela MIT.
- Atribuição e política de uso de tiles devem permanecer respeitadas em qualquer instância que utilize os servidores públicos do OpenStreetMap.
- Os tiles do serviço público são carregados pela rede e não são pré-baixados nem armazenados em cache offline pelo service worker. A PWA continua armazenando os recursos próprios do aplicativo; a camada cartográfica exige conexão, em conformidade com a política de tiles.
- Registre autor, URL, licença, texto de atribuição e data de verificação para qualquer mídia adicionada futuramente.
