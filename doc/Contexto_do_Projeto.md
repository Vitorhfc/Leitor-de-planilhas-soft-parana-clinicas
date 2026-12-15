# Contexto Técnico do Projeto: SPC - Roteiro de Cobrança (`SPC-LeitorPlanilha`)

## 1. Identificação do Projeto

- **Nome:** SPC - Roteiro de Cobrança (`SPC-LeitorPlanilha`)
- **Objetivo:** Aplicação web *client-side* (SPA estática, sem *backend* e sem *bundler*) desenvolvida para operadores da célula de cobrança da **Paraná Clínicas**. Permite importar ou colar planilhas de inadimplência, agrupar títulos/boletos por cliente (CPF/CNPJ, código ou nome), navegar por uma fila priorizada, consultar o histórico de tratativas anteriores, simular negociações (desconto sobre juros e parcelamento), gerar roteiros dinâmicos de ligação, montar mensagens padronizadas de pedido ao setor (WhatsApp), gerar linhas TSV para planilhas de controle interno/externo e, opcionalmente, enviar registros via POST para um Web App do Google Apps Script.
- **Tecnologias:**
  - **HTML5** semântico (com `<dialog>` nativo, `<details>`/`<summary>`, atributos ARIA e `inert`).
  - **CSS3** puro modularizado via `@import` nativo (`css/style.css`), Custom Properties (`:root`) para temas claro/escuro, CSS Grid, Flexbox, `@container` queries e `color-mix()`.
  - **JavaScript ES6+ nativo** (`type="module"`), sem transpilador ou empacotador.
  - **SheetJS (`xlsx.full.min.js` v0.18.5)** carregado via CDN (`cdnjs.cloudflare.com`) para leitura de arquivos Excel (`.xlsx`, `.xlsm`, `.xls`).
  - **Google Fonts** (`Inter`, `Space Grotesk`, `IBM Plex Mono`) via CDN.
  - **APIs nativas do navegador:** `localStorage`, `FileReader`, `TextDecoder` (UTF-8 / Windows-1252), `Clipboard API` (`navigator.clipboard.writeText` e `ClipboardItem` com fallback `document.execCommand('copy')`), `HTMLCanvasElement` (exportação de PNG da simulação) e `fetch` (`mode: 'no-cors'`).
- **Estado Geral Identificado:** Aplicação funcional completa e modularizada em 17 arquivos JavaScript, 13 arquivos CSS e 1 `index.html`. Há **inconsistências de nomenclatura/casing** entre documentação antiga (`docs/`), imports e nomes reais dos arquivos em disco (detalhadas na Seção 12) que funcionam em sistemas de arquivos *case-insensitive* (Windows/macOS), mas quebram em servidores Linux *case-sensitive*. Não existem testes automatizados no repositório.

---

## 2. Instruções Obrigatórias para a Próxima IA

1. **Leia este documento (`Contexto_do_Projeto.md`) primeiro** antes de analisar o código-fonte.
2. **Não solicite nem releia todos os arquivos do projeto automaticamente.** Use este documento como mapa arquitetural para localizar apenas os arquivos estritamente relacionados à tarefa solicitada.
3. **Peça somente os arquivos realmente necessários** que ainda não estejam disponíveis na conversa. Se, durante a análise, descobrir que precisa de outro arquivo, solicite-o ao usuário explicando brevemente o motivo.
4. **Não trate este contexto como substituto do código-fonte:** antes de editar qualquer arquivo, confira o conteúdo real dos arquivos envolvidos, suas importações, chamadas, estruturas compartilhadas e possíveis efeitos colaterais.
5. **Não presuma que a documentação continua atualizada** caso o código tenha sido modificado externamente sem registro no histórico.
6. **Preserve funcionalidades existentes** que não façam parte da solicitação e **não invente** regras, configurações ou dependências ausentes.
7. **Pergunte objetivamente antes de prosseguir** se houver qualquer ambiguidade que impeça uma implementação segura.
8. **Atualize este `Contexto_do_Projeto.md`** sempre que alterar arquitetura, fluxos, regras de negócio, estruturas de dados ou responsabilidades dos arquivos.
9. **Ao concluir qualquer alteração, gere obrigatoriamente o ZIP** com os arquivos criados ou alterados, seguindo o padrão `[NOME_DO_PROJETO]_Arquivos atualizados.zip` (ex.: `SPC-LeitorPlanilha_Arquivos atualizados.zip`).

---

## 3. Visão Geral da Arquitetura

A aplicação segue uma arquitetura **orientada a eventos com estado global centralizado em memória** (`js/state.js`) e manipulação direta do DOM via IDs/seletores (`js/utils.js -> $()`). Não há virtual DOM, framework reativo nem servidor próprio.

- **Camada de Apresentação (`index.html` + `css/`):**
  - Tela inicial em tela cheia (`#welcome`) com suporte a *drag-and-drop*, seleção de arquivo ou atalho para colagem manual.
  - Interface principal (`.page`) dividida em cabeçalho (`.top`), barra lateral (`.side`: ações da planilha, painel de colagem `#sheetPanel` e fila `#clientsPanel`) e área de trabalho (`.main`) controlada por abas (`data-tab="cliente" | "roteiro" | "registro"`).
  - Modais nativos `<dialog>` (`#settingsDlg`, `#sheetsSyncDlg`, `#sheetDlg`, `#counterDlg`), bolhas flutuantes de contadores fixados (`#pins`) e modal de visualização virtualizada da tabela (`#viewer`).
- **Camada de Estado e Persistência (`js/state.js`):**
  - Mantém o objeto `state` em memória e encapsula leitura/escrita segura no `localStorage` sob chaves com prefixo `rc-`.
- **Camada de Ingestão e Parsing (`js/importer.js` -> `js/parser.js`):**
  - Converte arquivos Excel ou delimitados (`.csv`, `.tsv`, `.txt`) em texto TSV e o injeta em `#paste`, onde `parseSheetText()` interpreta colunas dinamicamente, agrupa boletos por cliente e extrai históricos.
- **Camada de Fila, Atendimento e Saídas (`js/queue.js`, `js/history.js`, `js/scriptbuilder.js`, `js/printsim.js`, `js/requests.js`, `js/records.js`, `js/counters.js`, `js/viewer.js`):**
  - Módulos ES independentes orquestrados por `js/app.js`.

### Diagrama de Fluxo de Dados e Dependências (Confirmado pelo Código)

```mermaid
flowchart TD
    subgraph Entrada["Entrada de Dados"]
        F["Arquivo (.xlsx/.xlsm/.xls/.csv/.tsv/.txt)"] --> IMP["js/importer.js"]
        W["js/welcome.js (#welcome)"] -->|onFile| IMP
        W -->|onPaste| PASTE["#paste (textarea TSV)"]
        IMP -->|TSV| PASTE
    end

    PASTE -->|input / doParse| APP["js/app.js (Orquestrador)"]
    APP --> PAR["js/parser.js (parseSheetText)"]
    PAR -->|clients, lastLines, lastCols| ST["js/state.js (Estado Global + localStorage)"]

    ST --> QUE["js/queue.js (Filtros, Ordenação, Fila)"]
    ST --> HIS["js/history.js (Histórico de Contatos)"]
    ST --> SCR["js/scriptbuilder.js (Simulador + Roteiro)"]
    ST --> REQ["js/requests.js (Pedidos WhatsApp)"]
    ST --> REC["js/records.js (Registros TSV + Sync)"]
    ST --> CNT["js/counters.js (Contadores + Pins)"]
    ST --> VIW["js/viewer.js (Grade Virtualizada)"]

    SCR -->|calcSim| PRT["js/printsim.js (Canvas PNG)"]
    SCR -->|prefillRequest / applyRequestLimits| REQ
    HIS -->|getLastContact| REC
    REC -->|fetch POST no-cors| GAS["Google Apps Script (Opcional)"]
    APP & QUE & HIS & SCR & REQ & REC & CNT & VIW --> UTL["js/utils.js & js/clipboard.js & js/dialogs.js"]
```

---

## 4. Estrutura de Diretórios e Arquivos

Inventário completo dos **36 arquivos** (34 originais do ZIP + `Contexto_do_Projeto.md` criado na raiz + `js/snackbar.js` adicionado em 2026-12-15):

```text
SPC-LeitorPlanilha/
├── Contexto_do_Projeto.md               # Documentação técnica completa para continuidade (criado nesta análise)
├── index.html                           # Estrutura HTML5 completa: welcome, layout principal, abas, modais e viewer
├── css/
│   ├── style.css                        # Ponto de entrada CSS: orquestra os 12 módulos via @import
│   ├── theme.css                        # Tokens de cores/fontes (:root) e tema escuro (media query + [data-theme="dark"])
│   ├── base.css                         # Reset, tipografia, containers (.page, .top, .layout) e controles nativos
│   ├── components.css                   # Componentes genéricos (.panel, .btn, .icon-btn, table, .chip, .preview, details)
│   ├── modules.css                      # Lista de clientes, barra fixa (.workbar), abas, contadores/pins e sync
│   ├── dialog.css                       # Estilização dos modais nativos <dialog> (.dlg, .opt-list, .neg-settings)
│   ├── roteiro.css                      # Aba Roteiro: grupos (.group), pedidos (.req-panel), simulador e roteiro
│   ├── viewer.css                       # Modal de visualização da planilha com grade virtualizada (.vgrid, .vrow)
│   ├── filters.css                      # Gaveta de filtros avançados do viewer (.viewer-filters) e barra .filter-info
│   ├── registro.css                     # Aba Registro: grupos de formulário (.rec-group) e grade de saída (.out-grid)
│   ├── cliente.css                      # Aba Cliente: cabeçalho, contatos, botões de telefone (.ph-btn), tabela e histórico
│   ├── welcome.css                      # Tela inicial em tela cheia (#welcome), pasta animada e blobs de fundo
│   └── utilities.css                    # Classes auxiliares (.sr, .mt-*, .mb-*, .span-all, .right) e @media queries finais
├── js/
│   ├── app.js                           # Orquestrador principal, inicialização, bindings globais e navegação de clientes
│   ├── state.js                         # Estado global em memória, regras de negociação, helpers localStorage e config Sync
│   ├── utils.js                         # Helpers DOM ($), formatação BRL/datas, sanitização HTML, Regex e detecção de data
│   ├── clipboard.js                     # Cópia para área de transferência (Clipboard API + fallback execCommand)
│   ├── dialogs.js                       # Abertura de <dialog> modal fechando outros diálogos abertos
│   ├── welcome.js                       # Controlador da tela inicial (drag-and-drop, file input, animação 3D da pasta)
│   ├── parser.js                        # Motor de leitura TSV: cabeçalhos, agrupamento por cliente, boletos e histórico
│   ├── importer.js                      # Leitura de arquivos .xlsx/.xlsm/.xls (SheetJS) e .csv/.tsv/.txt + seletor de aba
│   ├── queue.js                         # Filtros avançados, 11 critérios de ordenação, busca e renderização da lista
│   ├── history.js                       # Agrupamento de contatos idênticos e renderização do histórico da planilha
│   ├── scriptbuilder.js                 # Cálculo do simulador de negociação e geração HTML/texto do roteiro de ligação
│   ├── printsim.js                      # Renderização da simulação em HTML5 Canvas e download/cópia como PNG
│   ├── requests.js                      # Formulários de pedido ao setor (Parcelamento, Desconto, Reenvio) e máscaras CPF/CNPJ
│   ├── records.js                       # Geração de linhas TSV (Controle Externo/Interno), repetir contato e POST Apps Script
│   ├── snackbar.js                      # Snackbar global (canto inferior esquerdo): showSnack(msg, 'success' | 'error')
│   ├── counters.js                      # Contadores diários de clientes e ligações, bolhas fixadas e reset com confirmação
│   └── viewer.js                        # Modal "Ver tabela" com scroll virtualizado, busca, ordenação e filtros avançados
├── img/
│   └── sheet.png                        # Favicon PNG da aplicação (23.546 bytes; ativo binário, não lido linha a linha)
└── docs/                                # Documentação histórica/legada do projeto (não referenciada em runtime)
    ├── readme.md                        # Guia geral de uso e execução local
    ├── Contexto T#U00e9cnico do Projeto.txt # Versão anterior do contexto técnico (desatualizada em partes)
    ├── contexto t                       # Cópia quase idêntica do arquivo acima (truncada/sem extensão)
    └── plaintext.txt                    # Trecho parcial de árvore de diretórios
```

> **Nota sobre arquivos não lidos linha a linha:** Apenas `img/sheet.png` (imagem PNG binária usada como `<link rel="icon">` em `index.html`) não foi lido como texto por ser ativo gráfico binário. Todos os 34 arquivos textuais/código do projeto foram lidos integralmente.

---

## 5. Descrição Detalhada dos Arquivos

### 5.1. Entrada HTML e Estilos (`index.html` e `css/`)

- **`index.html`**
  - **Responsabilidade:** Define toda a estrutura DOM da aplicação: tela de boas-vindas (`#welcome`), cabeçalho (`.top` com campo `#agent` e botões `#btnSettings`, `#btnCounters`, `#btnSheetsSync`, `#btnTheme`), barra lateral (`.side` com ações da planilha `#btnView`, `#btnImport`, `#btnClear`, painel `#sheetPanel` com `<textarea id="paste">` e painel `#clientsPanel`), área principal (`.main` com `.workbar` e 3 abas: `cliente`, `roteiro`, `registro`), 4 modais `<dialog>` (`#settingsDlg`, `#sheetsSyncDlg`, `#sheetDlg`, `#counterDlg`), contêiner de bolhas flutuantes (`#pins`) e modal de visualização da tabela (`#viewer`).
  - **Scripts externos/internos:** Carrega `https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js` de forma síncrona antes de `<script type="module" src="js/App.js"></script>`.
  - **Observação crítica:** Referencia `js/App.js` com `A` maiúsculo, enquanto o arquivo real no diretório é `js/app.js`.

- **`css/style.css`**
  - **Responsabilidade:** Único arquivo CSS importado por `index.html`. Importa os 12 módulos CSS na ordem exata de cascata: `theme.css` → `base.css` → `components.css` → `modules.css` → `dialog.css` → `roteiro.css` → `viewer.css` → `filters.css` → `registro.css` → `cliente.css` → `welcome.css` → `utilities.css`.

- **`css/theme.css`**
  - **Responsabilidade:** Declara Custom Properties (`--bg`, `--surface`, `--surface-2`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-ink`, `--accent-soft`, `--fill`, `--fill-ink`, `--miss-bg`, `--miss-ink`, `--late`, `--late-bg`, `--soon`, `--soon-bg`, `--note-bg` e fontes `--font-display`, `--font-body`, `--font-mono`). Suporta tema escuro automático via `@media (prefers-color-scheme: dark)` (quando `:root` não tem `data-theme="light"`) e forçado via `:root[data-theme="dark"]`.

- **`css/base.css`**, **`css/components.css`**, **`css/utilities.css`**
  - **Responsabilidade:** `base.css` define reset, `[hidden] { display: none !important; }`, layout macro `.page`/`.layout` (grid 2 colunas a partir de `1000px`, empilhado abaixo disso), checkboxes customizados com `clip-path` e alturas uniformes (`40px`) de inputs. `components.css` estiliza `.panel`, `.btn`, `.btn.primary`, `.btn.copy`, `.icon-btn`, `.theme-btn`, tabelas, `.chip`, `.preview`, `.spinner` e `details.collapsible`. `utilities.css` fornece utilitários (`.sr`, `.mt-8/12/14`, `.mb-12/14`, `.span-all`, `.right`) e `@media (prefers-reduced-motion: reduce)`.

- **`css/modules.css`**, **`css/dialog.css`**, **`css/cliente.css`**, **`css/roteiro.css`**, **`css/registro.css`**, **`css/viewer.css`**, **`css/filters.css`**, **`css/welcome.css`**
  - **Responsabilidade:** Estilizam cada domínio funcional isoladamente:
    - `modules.css`: busca e lista de clientes (`.clients`), barra fixa de abas (`.workbar`), alternância de visibilidade das abas via `.main:not([data-tab="..."])`, contadores no modal, bolhas fixadas (`.pins`/`.bubble`) e indicador `.is-on` no `#btnSheetsSync`.
    - `dialog.css`: modais `<dialog>` centralizados com `::backdrop` com desfoque, rolagem interna em `.dlg-body` e seletor de abas (`#sheetList`, `.opt-badge`).
    - `cliente.css`: cabeçalho da ficha (`.cl-head`), grid de 3 campos de contato (`.cl-fields`), botões de telefone azul (`.ph-btn` com DDD) e roxo (`.ph-local` sem DDD) com badge `.ph-count` e animação `@keyframes ph-pulse`, tabela de boletos e histórico (`.hist-item`).
    - `roteiro.css`: container query `@container main (min-width: 980px)` colocando `#requestPanel` e `#simPanel` lado a lado, botões de tipo de pedido (`.req-type`), cards do simulador (`.sim-card`) e barra fixa `#scriptBody`/`.script-bar`.
    - `registro.css`: grupos `<fieldset class="rec-group">` e grade `.out-grid` de 2 colunas para Controle Externo e Controle Interno.
    - `viewer.css` e `filters.css`: modal tela cheia `#viewer`, chips de estatística (`.vchip`), grade virtualizada (`.vgrid`, `.vhead`, `.vspace`, `.vrows`, `.vrow`) com colunas `Linha` e `Cliente` fixadas via `position: sticky; left`, coloração procedural por cliente via `--h` e gaveta lateral `#vFilters`.
    - `welcome.css`: overlay fixo `z-index: 100` com fundo pontilhado e 3 blobs animados, pasta interativa com 5 abas verticais (`Clientes`, `Boletos`, `Histórico`, `Contato`, `Roteiro`) e estados `data-state="idle|drag|loading|done|error"`.

---

### 5.2. Módulos JavaScript (`js/`)

#### 1. `js/app.js`
- **Responsabilidade:** Ponto de entrada (`init()` executado no carregamento do módulo), orquestração entre todos os módulos, gerenciamento da seleção de cliente, persistência da planilha no `localStorage`, tema, painéis colapsáveis e atalhos de telefone/navegação.
- **Funções principais:**
  - `setTab(name)`: Define `document.querySelector('.main').dataset.tab = name` e atualiza `aria-selected` nas abas.
  - `renderTotals()`: Atualiza `#totals` com contagem de boletos marcados, soma em aberto e detalhamento `título + juros` (quando `hasJuros(inc)` é verdadeiro).
  - `renderClient()`: Renderiza cabeçalho (`#cName`, `#cWorked`, `#cDoc`, `#cPos`), preenche `#nm`, `#em`, `#ph`, monta linhas da tabela `#boletos` (ocultando coluna `Tipo` via classe `.no-tipo` se nenhum boleto tiver tipo) e chama `renderHistory()` e `renderTotals()`. Trata estado vazio quando todos os clientes estão ocultos por filtro.
  - `selectClient(i)`: Atualiza `state.sel = i`, reseta `state.histOpen` e cliques de telefone (`resetPhoneClicks()`), recalcula fila (`computeOrder()`), atualiza hora (`refreshTime()`), limpa formulário de contato (`resetContact()`), re-renderiza lista/ficha/roteiro e reseta simulação (`resetSim()`).
  - `nextClient()` / `prevClient()` / `pickClient(ci)`: Gerenciam navegação sequencial e por duplo clique no *viewer*, empilhando histórico em `state.navHistory`, marcando `cur.worked = true`, incrementando contadores via `registerClientProgress(cur.key)` e copiando automaticamente o telefone sem DDD (`copyPhoneLocal()`) ao avançar.
  - `onFiltersChanged()`: Recomputa `computeHidden()` e `computeOrder()`, reposiciona seleção caso o cliente atual tenha sido ocultado e atualiza UI + `#viewer`.
  - `doParse()`: Executa `parseSheetText($('paste').value)`, popula `state.clients`, `state.lastLines`, `state.lastCols`, preserva o cliente selecionado anteriormente (pelo `key`) se ainda visível, atualiza UI, salva no `localStorage` (`persistSheet()`), sincroniza visibilidade de `#sheetPanel` (`syncPastePanel()`) e notifica `welcome.sync()`.
  - `persistSheet()` / `syncPastePanel()` / `setSheetSource(src)`: Controlam gravação de `rc-planilha` e `rc-planilha-origem` e ocultam visualmente `#sheetPanel` quando `hidePaste` está ativo e a origem foi importação de arquivo.
  - `withBusy(fn)`: Exibe `#spinner` e agenda `fn()` via `requestAnimationFrame` + `setTimeout(..., 0)` para permitir pintura da UI antes do parsing síncrono.
  - `initThemeAndCollapsibles()`, `initDialogs()`, `initSheetsSync()`, `initSortControls()`, `phoneDigits()`, `copyPhoneLocal()`, `bumpPhone(kind)`, `resetPhoneClicks()`, `bindEvents()`, `init()`.
- **Dependências:** Importa de `clipboard.js`, `counters.js`, `dialogs.js`, `history.js`, `importer.js`, `welcome.js`, `parser.js`, `queue.js`, `records.js`, `printSim.js` *(casing divergente de `printsim.js`)*, `requests.js`, `scriptBuilder.js` *(casing divergente de `scriptbuilder.js`)*, `state.js`, `utils.js`, `viewer.js`.

#### 2. `js/state.js`
- **Responsabilidade:** Centraliza o estado global mutável (`state`), constantes padrão (`NEG_DEFAULTS = { discMin: 20, discMax: 50, maxParcelas: 6 }`), wrappers seguros de `localStorage`, sanitização das regras de negociação e helpers da integração com Google Apps Script.
- **Funções exportadas:**
  - `getStorage(key, fallback)`, `setStorage(key, value)`, `removeStorage(key)`: Acesso protegido com `try/catch`.
  - `sanitizeNegotiation(raw)`: Normaliza `discMin` (`0..100`, padrão `20`), `discMax` (`discMin..100`, padrão `50`) e `maxParcelas` (`1..60`, inteiro, padrão `6`).
  - `loadNegotiation()`, `saveNegotiation()`, `clampPct(p)`, `resetSim()`.
  - `isValidSheetsUrl(value)`: Valida URL HTTPS estritamente com `hostname === 'script.google.com'` e `pathname.length > 1`.
  - `getSheetsUrl()`, `hasSheetsSync()`, `sheetsAutoEnabled()`, `getSheetsToken()`, `saveSheetsSync(url, auto, token)`, `clearSheetsSync()`.

#### 3. `js/utils.js`
- **Responsabilidade:** Utilitários puros de DOM, formatação monetária/data, sanitização HTML, marcadores internos de destaque do roteiro, expressões regulares de parsing e detecção automática de ordem de data (`DD/MM/AAAA` vs `MM/DD/AAAA`).
- **Exportações principais:**
  - DOM e strings: `$`, `pad`, `fmt`, `brl` (`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`), `esc`, `titleCase`, `normSearch`, `money`, `listJoin`.
  - Marcadores de roteiro: `V(x)` (`...` → `<span class="v">`), `M(x)` (`[...]` → `<span class="v miss">`), `toHtml(s)`, `toPlain(s)`.
  - Regex: `DATE_RE`, `DOC_RE`, `PHONE_RE`, `MAIL_RE`, `MONEY_RE`, `TIPO_RE`, `NAME_RE`.
  - Datas e cálculos: `getToday()`, `daysLate(b)`, `sumOf(list, field = 'valor')`, `hasJuros(list)`, `dateNum(b)`, `isoToday()`, `dateFromInput(value)`, `detectDateOrder(strs)`, `parseDate(s, order = 'dmy')`.

#### 4. `js/clipboard.js`
- **Responsabilidade:** Cópia de texto para a área de transferência com feedback temporário (3,5s) na UI.
- **Funções exportadas:**
  - `say(msg, target = 'copyMsg')`: Exibe texto no elemento `target` e limpa após `3500ms`.
  - `copyText(text, label, target = 'copyMsg')`: Tenta `navigator.clipboard.writeText(text)` e usa `fallbackCopy` (`<textarea>` oculto + `document.execCommand('copy')`) em caso de falha.
  - `copyQuiet(text)`: Retorna `Promise<boolean>` indicando sucesso da cópia sem emitir mensagem própria.

#### 5. `js/dialogs.js`
- **Responsabilidade:** Controle centralizado de abertura de modais `<dialog>`.
- **Funções exportadas:** `openDialog(id)` — fecha qualquer `<dialog class="dlg" open>` antes de chamar `dlg.showModal()`.

#### 6. `js/welcome.js`
- **Responsabilidade:** Gerencia a tela inicial `#welcome`, bloqueando interação de fundo via `page.inert = true` e `pins.inert = true` enquanto aberta.
- **Funções:** `initWelcome({ onFile, onPaste })` retorna `{ sync(count), fail(msg), reopen() }`. Aceita extensões `.xlsx`, `.xlsm`, `.xls`, `.csv`, `.tsv`, `.txt`, gerencia estados visuais (`idle`, `drag`, `loading`, `done`, `error`), aplica inclinação 3D (`--rx`, `--ry`) com o ponteiro do mouse (respeitando `prefers-reduced-motion`) e fecha automaticamente 1,1s após importação bem-sucedida.

#### 7. `js/importer.js`
- **Responsabilidade:** Importação de arquivos locais via `FileReader` (`readAsArrayBuffer`), decodificação de texto com fallback UTF-8 → Windows-1252, parser completo de CSV/TSV com suporte a campos entre aspas e quebras de linha internas, e leitura de planilhas Excel via `window.XLSX`.
- **Funções internas e exportadas:**
  - `decodeBuffer(buf)`: Tenta UTF-8; se encontrar caractere de substituição (`U+FFFD`), decodifica como `windows-1252`; remove BOM (`U+FEFF`).
  - `detectDelimiter(text)`: Conta `	`, `;` e `,` na primeira linha fora de aspas.
  - `parseDelimited(text, delim)`: Máquina de estados RFC-compliant para campos entre aspas (`""` escapado).
  - `cellText(cell)`: Formata células SheetJS (datas via `XLSX.SSF.is_date` / `parse_date_code`, moedas com `$` ou `0,00` em `R$ X,XX`, números decimais com vírgula).
  - `isReportSheet(ws)` / `listSheets(wb)` / `askSheet(fileName, sheets)`: Quando o Excel possui mais de 1 aba não vazia, abre `#sheetDlg` listando as abas e pré-selecionando a primeira que contém `NOMESOCIAL` ou `VENCIMENTO` nas primeiras 21 linhas.
  - `initImporter(onImported, onFail)`: Registra listeners de `#btnImport` e `#fileInput`, retornando `{ importFile }`.

#### 8. `js/parser.js`
- **Responsabilidade:** Motor de interpretação de texto TSV em estruturas `Client` e `ParsedLine`.
- **Funções:**
  - `findContactCols(rawLines)` / `findHistCols(rawLines)` / `findGroupCol(rawLines)`: Buscam nas primeiras 60 linhas um cabeçalho contendo `NOMESOCIAL` ou `VENCIMENTO` e mapeiam índices de colunas (`SUCESSO*`, `PESSOA*`, `DATA CONTATO HISTORICO*`, `HISTORICO SUCESSO*`, `HISTORICO PESSOA*`, `HISTORICO TRATATIVA*`, `HISTORICO OBSERVACAO*`, `GRUPO CLIENTE` ou `GRUPO*`).
  - `splitHist(str)` / `histDate(s, order)` / `buildHist(cells, hc, order)`: Divide registros concatenados por `|` numerados (`1) ... | 2) ...`), converte datas seriais Excel de 5 dígitos (`1899-12-30` base) ou texto `DD/MM/AAAA` e monta array ordenado por `n`.
  - `detectOrders(rawLines, histCols)`: Detecta separadamente se datas de vencimento e de histórico estão em `dmy` ou `mdy`.
  - `parseSheetText(text)`: Processa cada linha, identifica documento (`DOC_RE`), código (`3` a `7` dígitos) ou nome (`NAME_RE`), define `key` de agrupamento, extrai boletos (nota de `4` a `10` dígitos, tipo, valores monetários `MONEY_RE` para `titulo`, `juros` e `valor`), deduplica boletos por `DD/MM/AAAA|nota|valor`, ordena boletos por vencimento ascendente e marca `cl.worked = true` se a linha já possuir `SUCESSO` e `PESSOA` preenchidos.

#### 9. `js/queue.js`
- **Responsabilidade:** Filtragem avançada (por período do último contato e por lista de nomes/códigos/grupos), ordenação por 11 critérios, tratamento de clientes já trabalhados (`mixed`, `last`, `hide`), busca textual/numérica na barra lateral e cálculo dos índices `firstInOrder`, `nextIndex`, `prevIndex`.
- **Constantes e funções:** `SORT_OPTIONS`, `WORKED_OPTIONS`, `SORTS`, `emptyFilters`, `parseFilterList`, `dateInputNum`, `filtersActive`, `clearFilters`, `computeHidden`, `computeOrder`, `firstInOrder`, `nextIndex`, `prevIndex`, `renderClientList`.

#### 10. `js/history.js`
- **Responsabilidade:** Agrupamento de entradas idênticas no histórico de contatos (`groupHist`), obtenção do último contato (`getLastContact(c)`) e renderização dos cartões no painel `#histPanel` (`renderHistory()`).

#### 11. `js/scriptbuilder.js`
- **Responsabilidade:** Cálculos do simulador de negociação (`calcSim`), sincronização dos controles do simulador e das regras nas preferências (`initSim`), pré-preenchimento dos formulários de pedido (`prefillRequest`, `applyRequestLimits`) e geração estruturada do roteiro de ligação (`buildScript`, `renderScript`, `getScriptPlainText`).
- **Observação:** Nome do arquivo em disco é `js/scriptbuilder.js` (tudo minúsculo), mas `app.js` e `requests.js` importam `'./scriptBuilder.js'`.

#### 12. `js/printsim.js`
- **Responsabilidade:** Gera imagem PNG de alta resolução (`760x560` em escala `2x` = `1520x1120px`) da simulação atual usando `<canvas>` com paleta clara fixa (`PARANÁ CLÍNICAS`), permitindo baixar arquivo `simulacao-<cliente>.png` (`downloadImage`) ou copiar para a área de transferência via `ClipboardItem` (`copyImage`).
- **Observação:** Nome do arquivo em disco é `js/printsim.js` (tudo minúsculo), mas `app.js` importa `'./printSim.js'`.

#### 13. `js/requests.js`
- **Responsabilidade:** Gerencia os 3 formulários de pedido ao setor (`PARCELAMENTO`, `DESCONTO`, `REENVIO`), aplica máscaras dinâmicas de CPF (`maskCpf`) e CNPJ (`maskCnpj`), calcula dica em reais do desconto sobre os juros (`updateDiscountHint`), pré-preenche dados do cliente (`fillRequestForm`), valida campos HTML5 obrigatórios (`:invalid`) e gera/copia o texto formatado para WhatsApp (`buildRequest`).

#### 14. `js/records.js`
- **Responsabilidade:** Preenche e sincroniza os campos da aba **Registro** (`contactDate`, `contactTime`, `contactSuccess`, `contactSituation`, `contactTreatment`, `contactObservation`), preenche automaticamente a partir do último histórico (`repeatLastContact`), gera linhas TSV para Controle Externo e Controle Interno (`generateRecords`), copia automaticamente o Controle Externo via `copyQuiet` e envia payload JSON via `fetch(..., { method: 'POST', mode: 'no-cors' })` ao Web App do Google Apps Script (`sendToSheet`). Os resultados finais do envio (sucesso/erro) e da cópia automática do Controle Externo são exibidos via `showSnack()` (`js/snackbar.js`), **independentemente da aba ativa e do cliente selecionado**; `#recordStatus` fica apenas com o resumo da geração, validações e o texto transitório `⏳ Enviando para a planilha...`.

#### 14.1. `js/snackbar.js`
- **Responsabilidade:** Avisos temporários globais (snackbar). Cria sob demanda um container `#snackbar` (`.snackbar-host`, `role="status"`, `aria-live="polite"`) anexado ao `<body>`, fixo no **canto inferior esquerdo**, sem depender de nenhum elemento do `index.html`.
- **Exportação:** `showSnack(message, kind = 'success')` com `kind` `'success' | 'error'`. Duração de 4,5 s (sucesso) e 7 s (erro), máximo de 3 avisos empilhados, botão `×` para fechar. O texto entra via `textContent` (nunca `innerHTML`).
- **Estilos:** `css/modules.css` (região "Snackbar global").

#### 15. `js/counters.js`
- **Responsabilidade:** Gerencia contadores persistidos de clientes trabalhados (`state.counterN`) e ligações (`state.callsN`), incremento automático ao avançar cliente (`registerClientProgress`), botões manuais `+1`/`-1`, reset individual/total com dupla confirmação em 3 segundos (`armReset`) e bolhas flutuantes fixadas na tela (`#pins`).

#### 16. `js/viewer.js`
- **Responsabilidade:** Controla o modal `#viewer` ("Ver tabela") com renderização virtualizada de linhas (`ROW_H = 28px`, buffer de `-8` a `+18` linhas visíveis), cabeçalho extraído da planilha (`findHeader`), coloração por cliente (`hueOf(ci)` via ângulo áureo `137.508°`), busca com debounce de `150ms`, filtros de linhas ignoradas/vazias, gaveta lateral de filtros avançados (`#vFilters`), botão "Ir ao cliente atual" (`goToCurrent`) e abertura de cliente por duplo clique na linha.

---

## 6. Fluxos Principais do Sistema

1. **Inicialização (`js/app.js -> init()`):**
   1. Aplica tema salvo (`rc-tema`) e estado aberto/fechado dos `<details class="collapsible">` (`rc-grupos-fechados`).
   2. Inicializa modais, controles de ordenação (`rc-ordem`, `rc-trabalhados`), preferências (`rc-agente`, `rc-pular-trabalhados`, `rc-manter-planilha`, `rc-zero-ddd`, `rc-ocultar-colar`) e restaura planilha salva (`rc-planilha`) se `keepSheet` estiver ativo.
   3. Inicializa módulos (`records`, `sheetsSync`, `requests`, `sim`, `printSim`, `counters`, `viewer`, `welcome`, `importer`).
   4. Executa `doParse()`. Se não houver clientes carregados, `#welcome` permanece bloqueando a página (`inert`); se houver planilha restaurada, `#welcome` é ocultado e `state.sheetRestored = true`.
2. **Importação / Colagem de Planilha:**
   - **Via Arquivo:** `#welcome` ou `#btnImport` → `importer.importFile(file)` → se Excel com múltiplas abas não vazias, exibe `#sheetDlg` → converte linhas para TSV → injeta em `#paste` → `withBusy(() => { doParse(); resetContact(); collapseSheetIfLoaded(); })`.
   - **Via Colagem:** Evento `input` em `#paste` → `setSheetSource('paste')` → `withBusy(() => { doParse(); collapseSheetIfLoaded(); })`.
3. **Atendimento e Simulação:**
   - Operador seleciona cliente na lista `#clients`, via `#viewer` (duplo clique) ou pelos botões `← Anterior` / `Próximo cliente →`.
   - Marca/desmarca boletos na tabela `#boletos` → atualiza `#totals`, simulador (`renderSim`) e roteiro (`renderScript`).
   - Pode simular desconto (somente sobre juros) e parcelas, exportar PNG (`printsim.js`), gerar mensagem de pedido ao setor (`requests.js`) ou copiar roteiro/abertura (`scriptbuilder.js`).
4. **Registro e Avanço:**
   - Na aba **Registro** (ou clicando em `Repetir último contato` na aba Cliente), preenche resultado/tratativa/observação e clica em `Gerar conteúdo das duas tabelas`.
   - O sistema gera TSV para ambas as tabelas, copia o **Controle Externo** automaticamente para a área de transferência e, se a integração Apps Script estiver configurada e com envio automático ativo, dispara `POST` com `{ empresa, data, hora, situacao, observacao, token? }`.
   - Ao clicar em `Próximo cliente →` (`nextClient()`), marca o cliente atual como `worked = true`, registra nos contadores (`registerClientProgress`), avança para o próximo elegível e copia o telefone sem DDD (`copyPhoneLocal`).

---

## 7. Regras de Negócio

1. **Agrupamento de Clientes (`js/parser.js`):**
   - Prioridade de chave única (`key`):
     1. Base do CPF/CNPJ (remove `/0001-XX` se CNPJ, agrupando matriz e filiais pelo radical de 8 dígitos `XX.XXX.XXX`!).
     2. Se não houver CPF/CNPJ, código numérico de 3 a 7 dígitos (`cod:<codigo>`).
     3. Se não houver documento nem código, nome em maiúsculas (`nome:<NOME>`).
   - Se múltiplas linhas do mesmo cliente tiverem nomes de tamanhos diferentes, prevalece o nome mais longo (`best.name.length > cl.name.length`).
2. **Deduplicação e Ordenação de Boletos (`js/parser.js`):**
   - Boletos duplicados são ignorados usando a chave `DD/MM/AAAA|nota|valor`.
   - Todos os boletos começam marcados (`include: true`) e são ordenados por data de vencimento crescente.
3. **Detecção de Cliente "Já Trabalhado" na Planilha (`js/parser.js`):**
   - Se a planilha contiver colunas de cabeçalho `SUCESSO*` e `PESSOA*` e uma linha válida do cliente tiver ambas preenchidas, `cl.worked` já inicia como `true`.
4. **Cálculo de Juros e Negociação (`js/parser.js` e `js/scriptbuilder.js`):**
   - Na leitura de valores monetários (`MONEY_RE`): com 3+ valores na linha, assume `[titulo, juros, valor]`; com 2 valores, assume `[titulo, valor]` e calcula `juros = Math.round((valor - titulo) * 100) / 100`; com 1 valor, assume `[valor]`.
   - **Regra de desconto:** O desconto (`discMin` a `discMax`, padrão `20%` a `50%`) incide **exclusivamente sobre os juros**, nunca sobre o principal (`titulo`).
   - **Regra de parcelamento:** O total negociado (`tit + jurFinal`) é dividido igualmente em `1` até `maxParcelas` (padrão `6`, configurável de `1` a `60`).
5. **Regras de Formatação de Telefone (`js/app.js`):**
   - Remove não-dígitos; se tiver `>= 12` dígitos começando com `55`, remove o DDI `55`; se tiver `>= 11` dígitos começando com `0`, remove o `0` inicial.
   - Copiar sem DDD remove os 2 primeiros dígitos quando `length >= 10`.
   - Copiar com DDD adiciona `0` na frente quando `zeroDdd` está marcado e `length >= 10`.
6. **Regras de Geração de Registros TSV (`js/records.js`):**
   - **Controle Externo (`#internalOutput`):** Gera **1 linha por boleto marcado** (`b.include === true`), separada por `	`:
     `Data (DD/MM/AAAA) 	 Sucesso (SIM/NÃO) 	 Pessoa (Atendente em MAIÚSCULAS) 	 Tratativa 	 Observação`
   - **Controle Interno (`#externalOutput`):** Gera **1 única linha por atendimento**, separada por `	`:
     `Razão Social (c.social || c.name) 	 Data curta (DD/MM) 	 Hora (HH:MM) 	 Situação 	 Observação Interna`
   - **Observação Interna:** Se houver tratativa selecionada, remove o prefixo numérico (`^\d+\s*-\s*`) e o ponto final, concatenando `Tratativa + Observação` (separados por ` + `).
   - **Tratativas 8 e 9:** Ao selecionar `8 - SOLICITAÇÃO DE DESCONTO` ou `9 - SOLICITAÇÃO DE PARCELAMENTO`, o campo `#contactObservation` é preenchido automaticamente com `ACEITE`.
   - **Sincronização de Sucesso ↔ Situação:** Alterar `#contactSuccess` para `SIM` define `#contactSituation` como `CONTATO EFETIVO` (e vice-versa).
7. **Avisos de Envio e Cópia (Snackbar) (`js/records.js` + `js/snackbar.js`):**
   - O resultado do envio ao Google Apps Script (`✅ <empresa>: registro enviado para a aba Relatório!` ou `❌ <empresa>: ...`) e o resultado da cópia automática do Controle Externo (modo sem envio automático) **sempre** aparecem no snackbar, no canto inferior esquerdo, mesmo que o operador já tenha trocado de cliente ou de aba. A mensagem do envio inclui o nome da empresa do registro enviado.
   - `sendSeq`/`genSeq` continuam invalidando apenas o que mexe no **estado do cliente atual** (botão `#sendToSheet` e texto `⏳ Enviando...` em `#recordStatus`); não suprimem mais o aviso final.
   - Botões manuais `#copyInternal`/`#copyExternal` (via `copyText`) continuam usando `#recordStatus` (não alterados).
8. **Filtros Avançados (`js/queue.js`):**
   - **Por período:** Oculta clientes cujo último contato datado no histórico esteja entre `dateFrom` e `dateTo` (inclusive, formato `AAAAMMDD`).
   - **Por lista:** Compara por `name` (`NOMESOCIAL`), `code` (`CÓDIGO CLIENTE`) ou `group` (`GRUPO CLIENTE`). Para `code`, compara numericamente (`Number(val) === Number(item)`). Para `name`, aceita igualdade exata ou prefixo com no mínimo `5` caracteres (`MIN_PARTIAL = 5`) para lidar com nomes truncados na planilha. Modo `remove` oculta os encontrados; modo `keep` mantém apenas os encontrados.

---

## 8. Modelos, Tabelas, Coleções e Estruturas de Dados

Não há banco de dados relacional ou NoSQL. Todas as estruturas residem em memória (`state` em `js/state.js`) e no `localStorage`.

### 8.1. Objeto Global `state` (`js/state.js`)

| Propriedade | Tipo | Finalidade |
| :--- | :--- | :--- |
| `clients` | `Array<Client>` | Lista de clientes extraídos pelo `parser.js`. |
| `sheetRestored` | `boolean` | Indica se os dados atuais foram restaurados do `localStorage` ao abrir a página. |
| `sel` | `number` | Índice em `state.clients` do cliente atualmente selecionado. |
| `lastLines` | `Array<ParsedLine>` | Todas as linhas da planilha (`ok`, `ign`, `blank`) exibidas no `#viewer`. |
| `lastCols` | `number` | Número máximo de colunas detectado nas linhas importadas. |
| `ord` | `Array<number>` | Índices de `state.clients` na ordem da fila atual (já filtrados). |
| `sortBy` | `string` | Chave de ordenação em `SORTS` (padrão `'sheet'`). |
| `workedMode` | `'mixed' \| 'last' \| 'hide'` | Comportamento de clientes já trabalhados na fila. |
| `navHistory` | `Array<number>` | Pilha de índices visitados para o botão `← Anterior`. |
| `histOpen` | `boolean` | Controla se o histórico completo do cliente atual está expandido. |
| `counted` | `Record<string, boolean>` | Mapa por `client.key` evitando contagem duplicada ao avançar cliente. |
| `counterN` | `number` | Total de clientes contatados no contador. |
| `callsN` | `number` | Total de ligações realizadas no contador. |
| `pinned` | `{ clients: boolean, calls: boolean }` | Estado de fixação das bolhas flutuantes `#pins`. |
| `filters` | `{ dateFrom: number\|null, dateTo: number\|null, list: string[], listCol: 'name'\|'code'\|'group', listMode: 'remove'\|'keep' }` | Filtros avançados ativos na sessão (não persistidos). |
| `filterHidden` | `Set<number>` | Índices de `state.clients` ocultos pelos filtros avançados. |
| `negotiation` | `{ discMin: number, discMax: number, maxParcelas: number }` | Regras vigentes de negociação. |
| `sim` | `{ key: string\|null, discOn: boolean, discPct: number, parcelas: number, touched: boolean }` | Estado da simulação do cliente atual em memória. |

### 8.2. Estrutura `Client`, `Boleto`, `HistEntry` e `ParsedLine` (`js/parser.js`)

- **`Client`:** `{ i, key, doc, name, social, code, group, phone, email, boletos: Boleto[], nm, worked, hist: HistEntry[] }`
- **`Boleto`:** `{ k, venc: { d, m, y }, tipo, nota, titulo, juros, valor, include }`
- **`HistEntry`:** `{ n, date: { d, m, y } | null, ok, who, treat, obs }`
- **`ParsedLine`:**
  - Linha válida: `{ n, cells, st: 'ok', ci, key, nameIdx, dateIdx }`
  - Linha ignorada: `{ n, cells, st: 'ign', why }`
  - Linha vazia: `{ n, cells: [], st: 'blank' }`

---

## 9. APIs e Integrações

1. **Google Apps Script Web App (`js/records.js` + `js/state.js`):**
   - **Ativação:** Opcional, configurada pelo usuário no modal `#sheetsSyncDlg` (`URL` obrigatoriamente `https://script.google.com/...` e `token` opcional).
   - **Método e Modo:** `POST` via `fetch(getSheetsUrl(), { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctrl.signal })`.
   - **Payload JSON enviado:**
     ```json
     {
       "empresa": "string (c.social || c.name)",
       "data": "DD/MM/AAAA",
       "hora": "HH:MM",
       "situacao": "CONTATO EFETIVO | CONTATO NÃO EFETIVO",
       "observacao": "string",
       "token": "string (incluído somente se configurado)"
     }
     ```
   - **Timeout e Concorrência:** Timeout de `20.000 ms` (`SEND_TIMEOUT_MS`) via `AbortController`. Contadores `sendSeq` e `genSeq` descartam respostas tardias se o operador trocar de cliente ou gerar novo registro antes da conclusão. Devido a `mode: 'no-cors'`, a resposta HTTP é opaca (não é possível ler status code ou corpo retornado pelo Apps Script).
   - **Nota:** O código-fonte `.gs` do Google Apps Script **não está presente** neste repositório; apenas o cliente HTTP está implementado aqui.
2. **Bibliotecas Externas via CDN (`index.html`):**
   - **SheetJS (`xlsx` v0.18.5):** `https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js` (expõe `window.XLSX`).
   - **Google Fonts:** `Inter`, `Space Grotesk`, `IBM Plex Mono`.

---

## 10. Configurações e Dependências

Não há `package.json`, `.env` ou build step. A aplicação deve ser servida via HTTP local (ex.: `python -m http.server` ou extensão Live Server) porque `<script type="module">` exige protocolo HTTP/HTTPS (não funciona via `file://` devido a CORS de módulos ES).

### Chaves de Persistência no `localStorage`

| Chave | Módulo | Valores / Formato | Padrão |
| :--- | :--- | :--- | :--- |
| `rc-tema` | `app.js` | `'light' \| 'dark'` | Segue `prefers-color-scheme` |
| `rc-grupos-fechados` | `app.js` | JSON `Array<string>` (IDs de `<details>`) | `[]` |
| `rc-ordem` | `app.js` | Chave de `SORTS` (`'sheet'`, `'oldest'`, etc.) | `'sheet'` |
| `rc-trabalhados` | `app.js` | `'mixed' \| 'last' \| 'hide'` | `'mixed'` |
| `rc-pular-trabalhados` | `app.js` | `'1' \| '0'` | `'0'` |
| `rc-agente` | `app.js` | String (nome do atendente) | `''` |
| `rc-planilha` | `app.js` | String TSV completa da planilha | Não salva (até marcar `keepSheet`) |
| `rc-manter-planilha` | `app.js` | `'1' \| '0'` | `'0'` |
| `rc-planilha-origem` | `app.js` | `'import' \| 'paste'` | `'paste'` |
| `rc-ocultar-colar` | `app.js` | `'1' \| '0'` | `'1'` |
| `rc-zero-ddd` | `app.js` | `'1' \| '0'` | `'0'` |
| `rc-desc-min` | `state.js` | Número (`0..100`) | `'20'` |
| `rc-desc-max` | `state.js` | Número (`discMin..100`) | `'50'` |
| `rc-parcelas-max` | `state.js` | Inteiro (`1..60`) | `'6'` |
| `rc-sheets-url` | `state.js` | URL `https://script.google.com/...` | `''` |
| `rc-sheets-auto` | `state.js` | `'1' \| '0'` | `'1'` |
| `rc-sheets-token` | `state.js` | String (removida ao desativar sync) | `''` |
| `rc-contador-on` | `counters.js` | `'1' \| '0'` | `'0'` |
| `rc-contador-n` | `counters.js` | Inteiro >= 0 | `'0'` |
| `rc-ligacoes-on` | `counters.js` | `'1' \| '0'` | `'0'` |
| `rc-ligacoes-n` | `counters.js` | Inteiro >= 0 | `'0'` |
| `rc-fixados` | `counters.js` | JSON `{ clients: boolean, calls: boolean }` | `{ clients: false, calls: false }` |

---

## 11. Pontos Críticos e Cuidados para Manutenção

1. **IDs Invertidos entre Controle Externo e Controle Interno (`index.html` ↔ `js/records.js`):**
   - Na UI (`index.html`), o card **Controle externo** contém `<textarea id="internalOutput">` e o botão `#copyInternal` ("Copiar linha(s) externa(s)").
   - O card **Controle interno** contém `<textarea id="externalOutput">` e o botão `#copyExternal` ("Copiar registro interno").
   - Nunca renomeie esses IDs isoladamente sem atualizar simultaneamente `index.html` e `js/records.js`.
2. **Inconsistência de Capitalização (Case-Sensitivity) em Imports ES (`index.html` e `js/*.js`):**
   - Os arquivos reais em `js/` estão todos em **minúsculas**: `js/app.js`, `js/printsim.js`, `js/scriptbuilder.js`.
   - Porém, `index.html` importa `src="js/App.js"`, `js/app.js` importa `'./printSim.js'` e `'./scriptBuilder.js'`, e `js/requests.js` importa `'./scriptBuilder.js'`.
   - Em Windows/macOS funciona, mas **falha com 404 em servidores Linux/Cloudflare/GitHub Pages** se não houver normalização ou se um novo ambiente *case-sensitive* for usado. Ao tocar nesses arquivos, verifique se o usuário deseja corrigir ou manter a compatibilidade.
3. **Agrupamento de CNPJ pelo Radical (`js/parser.js`):**
   - `best.doc.replace(/\/.*$/, '')` remove `/0001-XX`, fazendo com que matriz e filiais de um mesmo grupo empresarial (mesmos 8 primeiros dígitos do CNPJ) sejam agrupadas no mesmo `Client`. Alterar essa regra afeta deduplicação e contagem de clientes.
4. **Cópia Automática em Cascata:**
   - `nextClient()` (`js/app.js`) chama `copyPhoneLocal()` automaticamente, sobrescrevendo a área de transferência do operador.
   - `generateRecords()` (`js/records.js`) chama `copyQuiet(internal)` automaticamente, sobrescrevendo a área de transferência com as linhas do Controle Externo.
5. **Segurança e Dados Sensíveis:**
   - A aplicação manipula PII (nomes, CPFs, CNPJs, e-mails, telefones e valores financeiros) inteiramente no navegador.
   - `rc-planilha` pode armazenar toda a planilha em texto claro no `localStorage` se o operador marcar "Manter a planilha salva neste navegador" (sujeito ao limite de ~5 MB do `localStorage`).
   - `rc-sheets-token` é armazenado no `localStorage` e apagado automaticamente por `clearSheetsSync()`.
   - Todo conteúdo dinâmico inserido via `innerHTML` passa por `esc()` (`js/utils.js`), exceto strings já formatadas internamente com `toHtml()` (que escapa via `esc()` antes de substituir `..`).

---

## 12. Limitações, Dúvidas e Inconsistências Identificadas

1. **Inconsistência de Casing de Arquivos JS (Confirmada):**
   - `index.html` (`js/App.js`), `js/app.js` (`./printSim.js`, `./scriptBuilder.js`) e `js/requests.js` (`./scriptBuilder.js`) usam CamelCase nos imports, enquanto os arquivos físicos são `js/app.js`, `js/printsim.js` e `js/scriptbuilder.js`.
2. **Documentação Antiga Desatualizada em `docs/` (Confirmada):**
   - `docs/readme.md`, `docs/plaintext.txt`, `docs/Contexto T#U00e9cnico do Projeto.txt` e `docs/contexto t` não listam módulos mais recentes presentes no código (`js/welcome.js`, `js/dialogs.js`, `js/printsim.js`, `css/dialog.css`, `css/roteiro.css`, `css/registro.css`, `css/cliente.css`, `css/welcome.css`, além da integração com Google Apps Script).
   - Além disso, `docs/contexto t` parece ser uma cópia duplicada/truncada de `docs/Contexto T#U00e9cnico do Projeto.txt`.
3. **Código do Google Apps Script Externo (Não Localizado):**
   - O endpoint receptor do `POST` (`sendToSheet` em `js/records.js`) reside externamente no Google Apps Script e não faz parte do ZIP. O contrato de entrada está documentado na Seção 9, mas a lógica interna da aba `Relatório` no Google Sheets não pôde ser inspecionada.
4. **Ausência de Testes Automatizados:**
   - Não há suíte de testes unitários ou E2E no projeto; nenhuma execução de teste automatizado foi realizada nesta análise.
5. **Limitação de `mode: 'no-cors'` no Envio para Planilha:**
   - Como o navegador bloqueia leitura da resposta opaca em `no-cors`, o status `✅ Registro enviado para a aba Relatório!` confirma apenas que a requisição de rede não falhou antes de sair do navegador, não garantindo que o token foi aceito ou que a linha foi gravada no Google Sheets.

---

## 13. Mapa de Tarefas para Consulta Seletiva

Consulte esta tabela antes de solicitar arquivos ao usuário para qualquer manutenção futura:

| Tipo de Tarefa | Arquivos Inicialmente Relevantes | Dependências a Verificar |
| :--- | :--- | :--- |
| **Alteração visual / layout / textos fixos da UI** | `index.html` e o CSS específico (`css/cliente.css`, `css/roteiro.css`, `css/registro.css`, `css/welcome.css`) | `css/style.css`, `css/theme.css`, `css/base.css`, `css/components.css`, `css/utilities.css` |
| **Cores, fontes ou tema claro/escuro** | `css/theme.css` | `js/printsim.js` (possui paleta clara própria hardcoded para o PNG) e `css/welcome.css` (tokens `--w-*`) |
| **Regras de leitura da planilha, colunas, CPF/CNPJ ou histórico** | `js/parser.js` e `js/utils.js` | `js/viewer.js` (usa `lastLines`, `nameIdx`, `dateIdx`) e `js/queue.js` (`group`, `code`, `hist`) |
| **Importação de Excel (`.xlsx`), CSV ou seleção de abas** | `js/importer.js` e `index.html` (`#sheetDlg`) | `js/app.js` (`initImporter` callback) e `js/welcome.js` |
| **Texto do roteiro de ligação, simulador ou regras de desconto/parcelas** | `js/scriptbuilder.js` e `js/state.js` | `js/printsim.js` (`calcSim`), `js/requests.js` (`prefillRequest`, `applyRequestLimits`) e `index.html` |
| **Exportação em imagem PNG da simulação** | `js/printsim.js` | `js/scriptbuilder.js` (`calcSim`) e `js/utils.js` |
| **Formulários de pedido ao setor (WhatsApp) e máscaras** | `js/requests.js` e `index.html` (`#requestPanel`) | `js/scriptbuilder.js` (`prefillRequest`, `applyRequestLimits`) e `js/records.js` (`resetContact`) |
| **Registros TSV (Controle Externo/Interno) ou "Repetir último contato"** | `js/records.js` e `index.html` (`#recordPanel`) | `js/history.js` (`getLastContact`), `js/app.js` (`selectClient`, `nextClient`) — atenção aos IDs invertidos `#internalOutput`/`#externalOutput` |
| **Integração / envio para Google Apps Script** | `js/records.js` (`sendToSheet`), `js/state.js` e `js/app.js` (`initSheetsSync`) | `index.html` (`#sheetsSyncDlg`, `#sendToSheet`), `js/snackbar.js` |
| **Avisos temporários (snackbar), posição ou duração** | `js/snackbar.js` e `css/modules.css` (região "Snackbar global") | `js/records.js` (únicos chamadores atuais de `showSnack`) |
| **Ordenação, busca de clientes ou navegação Anterior/Próximo** | `js/queue.js` e `js/app.js` | `js/counters.js` (`registerClientProgress`) e `js/viewer.js` (`buildView`) |
| **Modal "Ver tabela" (virtualização, colunas fixas, duplo clique)** | `js/viewer.js` e `css/viewer.css` | `js/queue.js` (`ord`, `filterHidden`) e `js/app.js` (`pickClient`) |
| **Filtros avançados (data do último contato ou lista por nome/código/grupo)** | `js/viewer.js`, `js/queue.js` e `css/filters.css` | `js/app.js` (`onFiltersChanged`, `doParse`) e `js/parser.js` (`groupCol`) |
| **Contadores diários ou bolhas flutuantes fixadas** | `js/counters.js` e `css/modules.css` | `js/app.js` (`nextClient`), `js/dialogs.js` e `index.html` (`#counterDlg`, `#pins`) |
| **Tela inicial de boas-vindas (`#welcome`)** | `js/welcome.js`, `css/welcome.css` e `index.html` | `js/app.js` (`doParse`, `#btnClear`) e `js/importer.js` |
| **Correção de erro (Bugfix)** | Arquivo indicado no stack trace e seus chamadores | Fluxo completo entre `js/app.js`, `js/state.js` e o DOM em `index.html` |

---

## 14. Procedimento Obrigatório para Futuras Alterações

Sempre que uma IA ou desenvolvedor receber uma solicitação de alteração neste projeto, deve seguir rigorosamente estas etapas:

1. **Compreender a solicitação** e verificar se há ambiguidades técnicas ou de regra de negócio; se houver, fazer uma pergunta objetiva antes de editar.
2. **Consultar este `Contexto_do_Projeto.md`** e localizar na Seção 13 os arquivos diretamente envolvidos.
3. **Solicitar ao usuário apenas os arquivos necessários** que ainda não estejam disponíveis no contexto da conversa.
4. **Examinar o conteúdo-fonte real** dos arquivos envolvidos e rastrear chamadas, importações, IDs HTML, chaves `localStorage` e impactos colaterais.
5. **Implementar a alteração** de forma cirúrgica, preservando todas as funcionalidades existentes não relacionadas.
6. **Validar** sintaxe, referências DOM, imports e consistência entre módulos.
7. **Atualizar este `Contexto_do_Projeto.md`** (incluindo a Seção 15) sempre que arquitetura, fluxos, regras de negócio, estruturas de dados ou responsabilidades dos arquivos forem alterados.
8. **Gerar obrigatoriamente o pacote ZIP de entrega** contendo apenas os arquivos criados ou alterados (preservando seus caminhos relativos a partir da raiz do projeto), nomeado como:
   `SPC-LeitorPlanilha_Arquivos atualizados.zip`

---

## 15. Histórico de Atualização do Contexto

| Data | Alterações Documentais Realizadas | Arquivos / Áreas Analisados |
| :--- | :--- | :--- |
| 2026-12-15 | Criação inicial completa do `Contexto_do_Projeto.md` após extração, inventário e leitura integral de todo o código-fonte do projeto. | Todos os 34 arquivos do ZIP `SPC-LeitorPlanilha.zip` (`index.html`, 13 arquivos em `css/`, 16 arquivos em `js/`, 4 arquivos em `docs/` e registro de `img/sheet.png`). |
| 2026-12-15 | Snackbar global no canto inferior esquerdo (novo `js/snackbar.js`); avisos de envio ao Apps Script e de cópia automática do Controle Externo passam a aparecer sempre, mesmo após trocar de cliente/aba. Seção 7 (regra 7), módulo 14.1 e Seção 13 atualizados. | `js/records.js`, `js/snackbar.js` (novo), `css/modules.css`, `Contexto_do_Projeto.md`. |
