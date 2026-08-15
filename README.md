# AD&D 2.5e — Compêndio de Itens Mágicos v3.0

Esta versão foi reconstruída usando os verbetes reais extraídos dos livros enviados, e não os placeholders da base anterior.

- **5420** verbetes com efeito convertido no banco.
- **5128** elegíveis no gerador (propriedades de arma/armadura ficam no catálogo e não são sorteadas como objetos soltos).
- Efeito separado de Peso/Tipo/Básico/Forjaria e demais metadados.
- Gerador por nível 1–36, Tabela 88 e tesouros A–V preservados.

## Atualizar no GitHub Pages
Substitua todos os arquivos do repositório pelos arquivos desta pasta, mantendo `index.html` na raiz. Depois faça `Ctrl+Shift+R` uma vez. O topo deve mostrar **v3.0**.

Consulte `RELATORIO_CONVERSAO_V3.txt` para a cobertura e as regras de conversão aplicadas.


## v3.1 — Efeito original + tradução + efeito AD&D 2.5e

A ficha de cada item agora separa três camadas:

1. **Efeito original — fonte:** texto preservado do livro na língua em que foi publicado.
2. **Tradução do efeito original:** exibida somente quando o original está em inglês. Este campo é independente da conversão mecânica.
3. **Efeito AD&D 2.5e:** regra pronta/adaptada para o sistema.

A tradução nunca deve ser substituída pelo texto convertido: são campos diferentes.


### Tradução local opcional

Quando a tradução PT-BR ainda não estiver gravada no próprio catálogo, a interface oferece
**Traduzir efeito original**. Em navegadores desktop compatíveis com a Translator API, a tradução
é feita localmente no dispositivo e fica armazenada no navegador para as próximas consultas.
O texto traduzido continua sendo um campo separado do **Efeito AD&D 2.5e**.


## v3.2 — Oficina do Livro do Mestre

Foi adicionado um ambiente exclusivo para o **AD&D 2E — Livro do Mestre**, sem misturar
itens das outras fontes.

A Oficina reproduz o caminho clássico iniciado pela **Tabela 88** e continua pelas
**Tabelas 89–110**:

- sorteio 100% aleatório;
- escolha manual da categoria da Tabela 88;
- escolha manual de subtabela quando ela existe;
- escolha manual do item dentro da subtabela;
- opção de interromper o processo na categoria, na tabela/subtabela ou somente no item final;
- fluxo próprio para Armaduras e Escudos (Tabelas 105–107);
- fluxo próprio para Armas (Tabelas 108–110);
- “Escolha do Mestre” pausa o sorteio e abre uma escolha manual em vez de inventar um resultado;
- o resultado final tenta abrir somente um verbete da fonte **AD&D 2E — Livro do Mestre**;
- resultados genéricos como arma +X ou armadura +X permanecem como resultados das tabelas, sem
  serem vinculados indevidamente a um item específico;
- bloco de planejamento de criação do Capítulo 10, separando Poções, Pergaminhos e Outros Itens
  Mágicos, com método prático/fantástico e campo de anotações salvo no navegador.


## v3.4 — Itens Rules Cyclopedia

Nova área independente: **Itens Rules Cyclopedia**, baseada nas tabelas de itens mágicos do
Capítulo 16 da Rules Cyclopedia / Enciclopédia de Regras.

### O que pode ser feito

- Rolar a **Tabela Principal** inteira com 1d100.
- Escolher manualmente uma das nove famílias de item.
- Deixar qualquer seletor em **🎲 Aleatório**.
- Usar **Sortear entre TUDO** para percorrer todo o processo automaticamente.
- Usar **Criar com minhas escolhas** para travar apenas os resultados escolhidos.
- Consultar todas as tabelas em um seletor próprio.

### Fluxos implementados

1. Poções.
2. Pergaminhos, incluindo tipo de pergaminho de feitiço, quantidade de feitiços e círculo de cada um.
3. Varinhas, Cajados e Bastões, incluindo cargas: Varinhas 3d10, Cajados 2d20 e Bastões sem cargas.
4. Anéis.
5. Itens Mágicos Diversos.
6. Armaduras e Escudos: tamanho, tipo, bônus de CA e chance/poder especial.
7. Armas de Projétil e Projéteis: classe, bônus, quantidade, alcance e talentos/modificadores.
8. Espadas: tipo, classe, bônus, modificadores adicionais, inteligência, comunicação, idiomas,
   poderes primários e extraordinários.
9. Armas Diversas: tipo, classe, bônus, modificadores contra oponentes e talentos.

Também está disponível a **Tabela Rápida de Geração de Armas** mostrada junto das tabelas do capítulo.

### Integração com o compêndio

Quando o resultado possui um verbete correspondente da fonte **D&D — Enciclopédia de Regras**,
o resultado mostra diretamente o **Efeito AD&D 2.5e** e oferece o botão **Ficha completa**.
A ficha completa continua separando efeito original, tradução quando aplicável e efeito convertido.


## v3.5 — Navegação final dos dois criadores

A navegação foi simplificada para dois ambientes de geração por fonte:

- **Criar Itens AD&D 2e** — Livro do Mestre, Tabelas 88–110.
- **Itens Rules Cyclopedia** — Capítulo 16, Tabela Principal e Subtabelas.

A antiga página lateral “Tabela 88” foi removida. A Tabela 88 continua sendo a primeira etapa
do criador AD&D 2e. A antiga nomenclatura “Oficina do Livro do Mestre” também foi removida para
não confundir as duas fontes.
