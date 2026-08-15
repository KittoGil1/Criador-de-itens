# Auditoria do Compêndio

Esta versão integra as **14 fontes** do projeto em um único banco. A regra editorial central é: **não inventar mecânicas ausentes ou ilegíveis**.

## Estados editoriais

- **Nativo AD&D 2.5e / Nativo clássico** — regra proveniente do núcleo AD&D/D&D e normalizada para a nomenclatura do projeto.
- **Adaptado e revisado** — verbete que recebeu conversão manual específica.
- **Normalização automática** — verbete extraído de fonte legível e convertido por regras sistemáticas de ação, LP, CA, THAC0, nível e raridade.
- **Normalização automática (OCR)** — idem, mas originado de scan; deve ser tratado com mais cautela.
- **Referência indexada** — o nome e a página foram confirmados, mas a descrição do scan não é confiável o bastante para gerar uma regra. Permanece pesquisável e fica fora do sorteio inteligente.

## Regras do sorteio

- O nível do grupo/personagem vai de **1 a 36**.
- A raridade é ponderada pelo nível; itens muito acima da faixa perdem fortemente o peso.
- Itens Únicos e amaldiçoados são opt-in.
- Propriedades de arma/armadura não são entregues como objetos físicos isolados.
- Referências indexadas não entram em sorteio mecânico.
- A–V preserva a chance/receita de tesouro e usa o nível somente para escolher o resultado final coerente dentro da categoria.

## Integridade

O catálogo mantém `source`, `page`, `original`, `status`, `minLevel`, `maxLevel`, `rarity`, `category`, `effect`, `conversion` e `variantGroup`. Os equivalentes não são apagados: o agrupamento serve para mostrar que existem variantes em fontes diferentes.


## Correção 1.1 — extração multicoluna do SAGA

A auditoria detectou associação incorreta entre verbetes do SAGA — Arsenal de Itens Mágicos. A causa foi a leitura linear de páginas diagramadas em duas colunas. Entradas SAGA marcadas como `Revisão necessária — extração multicoluna` não entram em sorteio. Isso evita que um item, como um anel, receba por engano a descrição de uma arma vizinha.


## Alteração de integridade — v1.2

Entradas marcadas apenas como **Normalização automática**, **Normalização automática (OCR)**,
**Nativo AD&D 2.5e** originado de extração em lote, **Referência indexada** ou
**Revisão necessária** não entram mais no sorteador.

Somente verbetes com estado **Adaptado e revisado** ou **Adaptado de exemplo** são elegíveis
até que a revisão fonte-a-fonte seja concluída. Isto evita que um título seja associado ao efeito
de outro item por causa de PDF em duas colunas.

O campo de efeito da interface mostra apenas a mecânica final. Metadados físicos são exibidos
em seção independente.
