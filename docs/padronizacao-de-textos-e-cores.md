# Padronização de textos e cores do front

Regra que vale acima de qualquer tela: **nenhum componente escreve texto visível ou cor fixa.** Todo texto sai do módulo de textos e toda cor sai do tema. É o que permite, no futuro, trocar o idioma e deixar cada cliente escolher as cores do app sem mexer nas telas.

## 1. Onde fica cada coisa

| O quê | Arquivo | Como usar |
|---|---|---|
| Textos em português | `apps/web/src/textos/pt-BR.ts` | Objeto `ptBR`, agrupado por tela (`inicio`, `lancamentos`, `fixos`, `familia`...) e por uso geral (`geral`, `erros`, `navegacao`, `papeis`) |
| Acesso aos textos | `apps/web/src/textos/index.ts` | `useTextos()` dentro de componente, `obterTextos()` fora dele, `obterMensagemDeErro()` para os códigos de erro da API |
| Cores | `apps/web/src/tema/cores.ts` | `CORES_PADRAO` define a paleta; `aplicarCores()` grava cada cor numa variável CSS `--cor-*` |
| Nomes das cores para o Tailwind | `apps/web/src/estilos.css` | Bloco `@theme inline` liga cada `--cor-*` a uma classe (`bg-superficie`, `text-texto-suave`, `bg-destaque`...) |
| Classes repetidas | `apps/web/src/tema/classes.ts` | Botões, campos, cartões, alertas, segmentados e chips. A tela usa `classes.botaoPrimario` em vez de repetir a lista de classes |
| Ícones | `apps/web/src/componentes/Icone.tsx` | `<Icone nome="..." />`. Conjunto próprio em SVG (sem biblioteca externa), com traço `currentColor`: a cor vem da classe de texto em volta. Ícone novo entra no mapa `CAMINHOS` |
| Componentes visuais | `apps/web/src/componentes/Visual.tsx` | `IconeEmCirculo` (ícone com fundo no tom), `BarraDeProgresso` (com `role="progressbar"`), `EstadoVazio`, `EstadoDeErro` (com Tentar de novo), `EsqueletoDeLista` (carregamento) e `Secao` (título de seção com ação). Os tons são `destaque`, `sucesso`, `aviso`, `perigo` e `neutro` |
| Outros componentes de tela | `apps/web/src/componentes/` | `CabecalhoDeSubpagina`, `JanelaDeConfirmacao`, `MarcaDoApp`, `LinhaDeLancamento`, `LinhaDeFatura`, `BarraDeLimite`, `CartaoDePlastico`, `MarcasDeCartao` (selos de emissor e bandeira), `Notificacoes` (sino e lista) |
| Cores das marcas de cartão | `apps/web/src/tema/marcasDeCartao.ts` | Degradê e cor do texto de cada emissor. É a única exceção à regra das cores do tema: a cor do banco identifica o cartão e não muda com a personalização |

O nome do app, a cor da barra do navegador e o manifesto da PWA também saem desses módulos (`vite.config.ts`, `main.tsx`). Exceções conhecidas: o ícone `public/icone.svg` tem as cores escritas no arquivo, e as cores do manifesto são gravadas no build, então a cor escolhida pelo cliente não muda o ícone nem a tela de abertura do app instalado.

## 2. Textos

- Separadores e sinais (` · `, `+`, `-`) também ficam em `textos.formato`. O símbolo da moeda é derivado de `formato.moeda` por `obterSimboloDaMoeda()`.
- Texto que depende de um valor vira função: `valeAte: (data: string) => \`Vale até ${data}\``. A tela não monta frase concatenando pedaços, porque a ordem das palavras muda de um idioma para outro.
- Plural também fica dentro da função (`quantidadeDeContas`), pelo mesmo motivo.
- Rótulos de enum (papel, tipo de conta, situação do fixo) ficam como mapa no módulo de textos: `textos.papeis[membro.papel]`, `textos.contas.tipos[conta.tipo]`.
- Erros da API chegam com um código (`convite_invalido`, `sem_permissao`...). O cliente HTTP troca o código pelo texto de `erros` com `obterMensagemDeErro`. Código sem texto cadastrado mostra a mensagem do servidor.
- Formato de moeda e data usa `textos.formato.localidade` e `textos.formato.moeda`, nunca `"pt-BR"` escrito na tela.
- Não vão para o módulo de textos: códigos internos (ids, nomes de rota, códigos de erro comparados no código) e mensagens de erro de programação que o usuário nunca vê.

### Como adicionar outro idioma

1. Copiar `pt-BR.ts` para, por exemplo, `en-US.ts`, mantendo as mesmas chaves. O tipo `Textos` obriga o arquivo novo a ter todas, exceto em `erros`, que é um mapa livre: ali é preciso conferir à mão que cada código da API tem texto.
2. Registrar o arquivo em `TEXTOS_POR_IDIOMA`, em `textos/index.ts`.
3. Trocar a escolha fixa de `IDIOMA_ATUAL` por uma preferência do usuário.

Hoje `useTextos()` lê o idioma de uma constante, sem estado. Escolher o idioma ao abrir o app basta; para trocar com o app aberto sem recarregar a página, `useTextos()` precisa passar a ler o idioma de um contexto React. As mensagens de erro já exibidas ficam no idioma em que foram montadas.

## 3. Cores

- A paleta padrão do Tailwind está **desligada** (`--color-*: initial` em `estilos.css`). Uma classe como `bg-slate-800` ou `text-red-300` não gera nada, então cor fixa escrita numa tela aparece quebrada na hora e não passa despercebida.
- As cores têm nome pelo **papel** na tela, não pelo tom: `superficie`, `textoSuave`, `destaque`, `perigo`, `sucesso`. Trocar o azul de destaque por verde não exige renomear nada.
- Transparência usa o modificador do Tailwind sobre o token (`bg-fundo-profundo/95`).

### Papéis das cores

| Cor | Uso |
|---|---|
| `fundo`, `fundoProfundo` | Fundo da página e da barra de navegação |
| `superficie`, `superficieAlta` | Cartões e itens de lista; campos e botões secundários |
| `borda` | Divisórias |
| `texto`, `textoSuave`, `textoApagado` | Texto principal, legenda e item inativo |
| `destaque`, `destaqueClaro`, `textoSobreDestaque` | Ação principal, link e texto em cima do destaque |
| `destaqueFundo` | Fundo do item ativo da navegação, de ícones em destaque e do cartão principal |
| `foco` | Contorno de foco do teclado (`:focus-visible`) |
| `sucesso`, `aviso`, `perigo` | Entrada e quitado, vencendo hoje ou saída, vencido e erro |
| `sucessoFundo`, `avisoFundo` | Fundo das etiquetas e dos ícones nesses tons |
| `perigoForte`, `perigoFundo`, `textoSobrePerigo` | Botão de excluir, caixa de confirmação e alerta |
| `sobreposicao` | Fundo escurecido atrás da folha de lançar |

### Como deixar o cliente escolher as cores

`aplicarCores({ cores })` já troca todas as variáveis em tempo de execução. Para personalizar, basta guardar um objeto `Cores` por usuário (ou por família) e chamar `aplicarCores` com ele ao abrir o app, no lugar de `CORES_PADRAO`. Um tema claro é só outro objeto `Cores`.

## 4. Padrão visual

- **Hierarquia:** cada tela abre com o título (`classes.tituloDaPagina`). O número mais importante fica num `classes.cartaoDestaque` com `classes.valorGrande` (saldo no Início e em Contas, total da fatura). Valores usam `tabular-nums` para os algarismos ficarem alinhados.
- **Seções:** título curto em caixa alta (`Secao` ou `classes.tituloDaSecao`) e o conteúdo em cartões com borda fina (`classes.cartao`, `classes.itemDeLista`, `classes.listaAgrupada`).
- **Linhas de lista:** ícone em círculo à esquerda (entrada, saída, cartão), título e detalhe no meio, valor e etiqueta de situação à direita (`classes.etiquetaSucesso`, `etiquetaAviso`, `etiquetaPerigo`, `etiquetaNeutra`).
- **Botões:** `botaoPrimario` para a ação principal da tela, `botaoSecundario` para as demais, `botaoPerigoSuave` para excluir ou sair, `botaoFantasma` para links de ação e `botaoDeIcone` para voltar, fechar e trocar de mês. Ação com ícone põe o `Icone` antes do texto.
- **Utilidades:** não sobrescreva uma classe de `classes` com outra da mesma propriedade no mesmo elemento (`classes.cartao` com `p-2`, por exemplo). No Tailwind vale a ordem do CSS gerado, não a do atributo. Use a variante pronta (`cartaoCompacto`, `cartaoFino`, `tituloDaSecaoSemMargem`, `linkDeAcao`) ou crie uma nova em `classes.ts`.
- **Formulários:** todo campo tem rótulo visível (`<label className={classes.rotuloDeCampo}>`), com dica em `classes.ajudaDoCampo` quando precisar. Placeholder é só exemplo, nunca o rótulo. Erro aparece em `EstadoDeErro`.
- **Estados:** carregando usa `EsqueletoDeLista`, lista vazia usa `EstadoVazio` (com a ação de adicionar quando o papel permite) e falha de carregamento usa `EstadoDeErro` com Tentar de novo.
- **Botões de alternar** (gasto ou entrada, categorias, datas, papéis) informam o estado com `aria-pressed`. Janelas (folha de lançar e confirmações) usam o elemento `<dialog>` com `showModal()`, que leva o foco para dentro, fecha com Esc e devolve o foco ao fechar.
- **Toque e foco:** botões, links de ação e seletores têm no mínimo 44 px de altura e campos 16 px de fonte (regra em `estilos.css`). O foco do teclado mostra contorno na cor `foco`. Botões reduzem levemente ao toque, e as animações respeitam `prefers-reduced-motion`.
- **Tamanhos de tela:** no celular, barra de navegação embaixo e botão Lançar flutuante; a partir de 768 px (`md:`), menu lateral com o botão Novo lançamento, conteúdo mais largo e cartões em duas colunas. A folha de lançar vira janela centralizada no computador.

## 5. Conferência antes de entregar uma tela

- Nenhum texto entre tags ou em `placeholder`, `aria-label` e `title` escrito direto no componente.
- Nenhuma classe de cor da paleta do Tailwind (`slate`, `sky`, `red`, `emerald`, `amber`, `white`, `black`...).
- Nenhuma cor em hexadecimal ou `rgb()` fora de `tema/cores.ts` (o ícone da PWA é a exceção citada na seção 1).
- Botão, campo e cartão novos usam `classes` quando já existe uma combinação igual.
