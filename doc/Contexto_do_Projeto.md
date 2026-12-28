# Contexto do Projeto — Roteiro de Cobrança (`SPC-LeitorPlanilha`)

> **Instrução obrigatória para IAs:** Leia este documento integralmente antes de analisar ou alterar qualquer arquivo do repositório. Use-o como mapa arquitetural para identificar exatamente quais 1 a 3 arquivos precisam ser lidos para a tarefa solicitada. Não releia todo o projeto indiscriminadamente.

---

## 1. Identificação do Projeto

* **Nome:** Roteiro de Cobrança (repositório `SPC-LeitorPlanilha`; citado na documentação antiga como `soft-gerenciadordeplanilha`).
* **Objetivo:** Aplicação web client-side (SPA estática, sem backend próprio e sem etapa de build/bundler) voltada para operadores da célula de cobrança da **Paraná Clínicas**. Converte planilhas de inadimplência (coladas como TSV ou importadas via `.xlsx`, `.xlsm`, `.xls`, `.csv`, `.tsv`, `.txt`) em uma fila de atendimento organizada por cliente, exibindo boletos em aberto, histórico de contatos anteriores, simulador de negociação com exportação em imagem, gerador de pedidos ao setor (WhatsApp), roteiro dinâmico de ligação e gerador/transmissor de registros de contato para planilhas Google via Google Apps Script.
* **Tecnologias e Dependências:**
  * **HTML5:** Estrutura única em `index.html`, utilizando `<dialog>` nativo para modais e `<details>` para painéis recolhíveis.
  * **CSS3 Modular:** Orquestrado via `@import` em `css/style.css` + carregamento direto de `css/sendlog.css` no `index.html`, com Custom Properties em `css/theme.css` (suporte a tema claro/escuro via `prefers-color-scheme` e atributo `[data-theme]`) e `@container` queries em `css/cliente.css` e `css/roteiro.css`.
  * **JavaScript ES6+ Nativo (`type="module"`):** Módulos nativos do navegador sem transpilador, com estado centralizado em `js/state.js` e persistência em `localStorage`.
  * **Dependências Externas (CDN):**
    * **SheetJS (`xlsx.full.min.js` v0.18.5):** `https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js` (leitura de planilhas Excel no cliente).
    * **Google Fonts:** `Inter`, `Space Grotesk` e `IBM Plex Mono`.
* **Estado Geral Identificado:** Aplicação funcional, bem modularizada em 20 arquivos JS e 15 arquivos CSS, com arquitetura orientada a eventos DOM e estado global mutável. Não possui suíte de testes automatizados nem gerenciador de pacotes (`package.json`).

---

## 2. Instruções Obrigatórias para a Próxima IA

1. **Leia este documento primeiro:** Consulte o `Contexto_do_Projeto.md` antes de solicitar ou inspecionar arquivos de código.
2. **Não releia tudo automaticamente:** Não solicite nem leia todos os arquivos do projeto sem necessidade. Use o **Mapa de Tarefas (Seção 13)** para localizar apenas os arquivos diretamente ligados à solicitação.
3. **Peça apenas o necessário:** Caso os arquivos necessários não estejam disponíveis na conversa, solicite ao usuário apenas os arquivos específicos envolvidos (em geral 1 a 3 arquivos). Se durante a análise descobrir uma nova dependência indispensável, solicite-a explicando brevemente o motivo.
4. **Confira o código-fonte antes de editar:** Nunca altere código baseando-se apenas em descrições deste documento. Leia o conteúdo real dos arquivos que serão modificados.
5. **Rastreie dependências e efeitos colaterais:** Antes de editar funções, IDs HTML, chaves de `localStorage` ou estruturas de `state`, verifique todos os módulos que os consomem (especialmente `js/state.js`, `js/utils.js` e `index.html`).
6. **Preserve funcionalidades existentes:** Não remova comportamentos, atalhos ou regras não relacionados ao pedido, nem faça refatorações não solicitadas.
7. **Não invente regras ou endpoints:** Não presuma contratos de API ou regras de negócio ausentes. Se houver ambiguidade que impeça uma alteração segura, faça uma pergunta objetiva antes de prosseguir.
8. **Não presuma atualização automática:** Se o código tiver sido modificado fora deste contexto, valide o estado real dos arquivos-fonte.
9. **Atualize este documento:** Sempre que alterar arquitetura, fluxos, regras de negócio, chaves de persistência ou responsabilidades de arquivos, atualize `Contexto_do_Projeto.md` (incluindo a Seção 15).
10. **Gere o ZIP de entrega:** Ao concluir alterações em arquivos, gere obrigatoriamente o arquivo `SPC-LeitorPlanilha_Arquivos atualizados.zip` contendo **apenas** os arquivos criados ou alterados na execução, preservando seus caminhos relativos (ex.: `js/records.js`, `Contexto_do_Projeto.md`).

---

## 3. Visão Geral da Arquitetura

A aplicação segue uma arquitetura **SPA Client-Side estática (Vanilla JS ES Modules + DOM direto)** sem framework reativo e sem servidor de aplicação próprio:

* **Camada de Apresentação (`index.html` + `css/*.css`):** Todo o markup vive em `index.html` dividido em:
  1. Tela de onboarding sobreposta (`#welcome`).
  2. Cabeçalho global (`.top`) com campo de atendente (`#agent`) e botões para modais (`#settingsDlg`, `#counterDlg`, `#sheetsSyncDlg`) e alternância de tema (`#btnTheme`).
  3. Coluna lateral (`.side`) com barra de ações (`Ver tabela`, `Importar`, `Limpar`), painel de colagem (`#sheetPanel`), lista de clientes com busca e ordenação (`#clientsPanel`) e histórico de envios (`#sendLogPanel`).
  4. Área principal (`.main`) controlada pelo atributo `data-tab` (`cliente`, `roteiro`, `registro`), contendo os painéis de cliente/boletos (`#clientPanel`), histórico de contatos (`#histPanel`), aba Roteiro (`#rotTab`: Pedido ao setor `#requestPanel`, Simulador `#simPanel`, Roteiro `#scriptPanel`) e aba Registro (`#recordPanel`).
  5. Modais (`<dialog>`): `#settingsDlg`, `#sheetsSyncDlg`, `#sheetDlg`, `#counterDlg` e overlay customizado `#viewer` (grade virtualizada).
* **Camada de Estado e Persistência (`js/state.js`):** Mantém o singleton `state` em memória e encapsula leitura/escrita segura no `localStorage`. Não há padrão Observer/Pub-Sub; a sincronização da UI ocorre por chamadas imperativas explícitas (`renderClientList()`, `renderClient()`, `renderScript()`, etc.).
* **Camada de Ingestão e Parsing (`js/welcome.js`, `js/importer.js`, `js/parser.js`):** Converte arquivos binários Excel (via `window.XLSX`) ou arquivos delimitados em texto TSV, insere no `#paste` e transforma as linhas em objetos `Client` agrupados por documento, código ou nome.
* **Camada de Domínio e Atendimento (`js/queue.js`, `js/history.js`, `js/scriptbuilder.js`, `js/printsim.js`, `js/requests.js`, `js/counters.js`):** Gerencia ordenação/filtros da fila, agrupamento de histórico, cálculo do simulador, renderização em `<canvas>` PNG da simulação, geração de mensagens para WhatsApp e contadores diários.
* **Camada de Registro e Integração Externa (`js/records.js`, `js/externalapi.js`, `js/sheettest.js`, `js/sendlog.js`):** Gera linhas TSV para cópia manual e realiza requisições `POST` para até dois Google Apps Scripts (planilha interna e planilha externa), interceptando `window.fetch` em `js/sendlog.js` para auditar os envios.

```mermaid
flowchart TD
    subgraph Entrada["Ingestão de Dados"]
        W["js/welcome.js\n(Drag & Drop / Onboarding)"]
        IMP["js/importer.js\n(SheetJS / CSV / TSV)"]
        PASTE["#paste (textarea TSV)"]
        W -->|onFile| IMP
        IMP -->|TSV| PASTE
    end

    subgraph Core["Núcleo e Estado"]
        PAR["js/parser.js\n(parseSheetText)"]
        ST["js/state.js\n(state + localStorage)"]
        QUE["js/queue.js\n(Filtros, Ordenação, Busca)"]
        APP["js/app.js\n(Orquestrador & Bindings)"]
        PASTE -->|input / import| APP
        APP --> PAR
        PAR -->|clients, lines, maxCols| ST
        ST <--> QUE
    end

    subgraph Atendimento["Módulos de Atendimento"]
        HIST["js/history.js"]
        SB["js/scriptbuilder.js\n(Simulador + Roteiro)"]
        PSIM["js/printsim.js\n(Canvas PNG)"]
        REQ["js/requests.js\n(Pedidos Setor)"]
        CNT["js/counters.js\n(Contadores & Pins)"]
        VIEW["js/viewer.js\n(Grade Virtualizada)"]
        APP --> HIST & SB & REQ & CNT & VIEW
        SB --> PSIM
    end

    subgraph Saida["Registro e Integração GAS"]
        REC["js/records.js\n(TSV + Orquestração POST)"]
        EXT["js/externalapi.js\n(Lotes JSON /exec)"]
        TEST["js/sheettest.js\n(Dry-run STATUS/TESTE)"]
        LOG["js/sendlog.js\n(Hook window.fetch)"]
        SNK["js/snackbar.js\n(Notificações)"]
        APP --> REC & TEST
        REC -->|Planilha Externa CORS| EXT
        REC -->|Planilha Interna no-cors| GAS_INT[("Google Apps Script\n(Planilha Interna)")]
        EXT -->|POST text/plain| GAS_EXT[("Google Apps Script\n(Planilha Externa)")]
        TEST --> EXT
        LOG -.->|Intercepta fetch| REC
        REC & EXT & TEST --> SNK
    end
```

---

## 4. Estrutura de Diretórios e Arquivos

Inventário completo dos **40 arquivos** (3 diretórios principais) contidos na raiz `SPC-LeitorPlanilha/`:

```text
SPC-LeitorPlanilha/
├── Contexto_do_Projeto.md       # Documentação técnica principal na raiz (este arquivo)
├── index.html                   # SPA completa: onboarding, layout principal, abas, modais e viewer
├── css/
│   ├── style.css                # Orquestrador CSS (@import em cascata)
│   ├── theme.css                # Variáveis CSS (:root) de cores, tipografia e tema claro/escuro
│   ├── base.css                 # Reset, tipografia base, inputs, checkboxes globais e grid .layout
│   ├── components.css           # Botões, tabelas, chips, .preview, .spinner e <details.collapsible>
│   ├── modules.css              # Lista de clientes, ficha, roteiro, simulador, histórico e contadores
│   ├── dialog.css               # Modais <dialog>, checkboxes .chk, tooltips .help-tip e combobox
│   ├── roteiro.css              # Grid da aba Roteiro, cards de pedido, simulador e barra fixa
│   ├── viewer.css               # Overlay e grade virtualizada de inspeção da planilha
│   ├── filters.css              # Gaveta lateral de filtros avançados do viewer
│   ├── registro.css             # Formulário e cards de saída TSV da aba Registro
│   ├── cliente.css              # Cabeçalho do cliente, campos de contato, tabela e botões telefone
│   ├── welcome.css              # Tela inicial animada com pasta de abas coloridas
│   ├── sendlog.css              # Painel "Histórico de envios" na lateral esquerda
│   ├── snackbar.css             # Notificações toast fixas no canto inferior esquerdo
│   └── utilities.css            # Classes utilitárias (.sr, .mt-*, .mb-*, .right) e breakpoints
├── js/
│   ├── app.js                   # Ponto de entrada (init), orquestração, bindings e modal Sync
│   ├── state.js                 # Estado global mutável, validações de regras e helpers localStorage
│   ├── utils.js                 # Seletores ($), formatação BRL/data, sanitização, regex e datas
│   ├── dialogs.js               # Abertura centralizada de modais <dialog> nativos
│   ├── snackbar.js              # Sistema de notificações empilháveis no canto inferior esquerdo
│   ├── clipboard.js             # Cópia para área de transferência (Clipboard API + fallback)
│   ├── welcome.js               # Interações da tela inicial (drag-and-drop, file input, inclinação)
│   ├── importer.js              # Leitura de Excel (SheetJS) e CSV/TSV/TXT; seleção de abas
│   ├── parser.js                # Interpretação de linhas TSV em Client, boletos e histórico
│   ├── queue.js                 # Filtros avançados, critérios de ordenação, busca e fila
│   ├── history.js               # Agrupamento e renderização do histórico de contatos
│   ├── counters.js              # Contadores diários (clientes/ligações) e bolhas flutuantes
│   ├── sendlog.js               # Hook em window.fetch para histórico persistente de envios
│   ├── sheettest.js             # Teste somente leitura (STATUS/TESTE) da API externa
│   ├── externalapi.js           # Cliente HTTP em lotes para a API externa (STATUS/TESTE/GRAVAR)
│   ├── requests.js              # Formulários de pedidos ao setor (Parcelamento, Desconto, Reenvio)
│   ├── printsim.js              # Geração e exportação PNG da simulação via HTML5 Canvas
│   ├── scriptbuilder.js         # Lógica do simulador de negociação e montagem do roteiro
│   ├── viewer.js                # Grade virtualizada para inspeção completa da planilha
│   ├── records.js               # Geração de linhas TSV e envio para planilhas interna/externa
│   └── quickgen.js              # Botão "Gerar registros" da barra de abas (atalho do #generateRecords) e sua preferência
├── doc/
│   └── contexto_projeto.md      # Documentação técnica anterior (mantida no diretório doc/)
└── img/
    ├── logo.png                 # Asset visual (7.689 bytes; não referenciado no código atual)
    └── sheet.png                # Favicon da aplicação (referenciado em index.html)
```

> **Nota sobre arquivos binários:** Os arquivos `img/logo.png` e `img/sheet.png` são imagens PNG binárias e não necessitam de análise linha a linha; suas referências no projeto foram verificadas (`sheet.png` é usado como `<link rel="icon">` em `index.html`; `logo.png` não possui referências nos arquivos atuais).

---

## 5. Descrição Detalhada dos Arquivos

### 5.1. HTML e Ponto de Entrada

#### `index.html`
* **Responsabilidade:** Define toda a árvore DOM da aplicação, importa fontes do Google, folhas de estilo (`css/style.css` e `css/sendlog.css`), a biblioteca externa SheetJS (`xlsx.full.min.js`) e o módulo raiz `js/App.js` (atenção ao case no atributo `src="js/App.js"` vs arquivo `js/app.js` no disco), seguido de `js/quickgen.js` (módulo independente).
* **Estruturas principais:**
  * `#welcome`: Overlay modal de onboarding com `#wDrop`, `#wPick`, `#wSkip` e `#wInput`.
  * `.page`: Contém `.top` (cabeçalho com `#agent`, `#btnSettings`, `#btnCounters`, `#btnSheetsSync`, `#btnTheme`) e `.layout` dividido em `.side` e `.main`.
  * `.side`: `#btnView`, `#btnImport`, `#btnClear`, `#sheetPanel` (`#paste`), `#clientsPanel` (`#locateClient`, `#clientSearch`, `#clientSearchClear`, `#sortBy`, `#workedMode`, `#clients`), `#sendLogPanel` (`#sendLogList`).
  * `.main[data-tab]`: Barra `.workbar` com botões `.tab` (`cliente`, `roteiro`, `registro`), `#wbName`, `.js-prev`, `#quickGenerate`, `.js-next`; painéis `#clientPanel`, `#histPanel`, `#rotTab` (`#requestPanel`, `#simPanel`, `#scriptPanel`) e `#recordPanel`.
  * Modais `<dialog>`: `#settingsDlg`, `#sheetsSyncDlg`, `#sheetDlg`, `#counterDlg` e overlay `#viewer`.

---

### 5.2. Módulos JavaScript (`js/`)

#### `js/app.js`
* **Responsabilidade:** Ponto de entrada (`init()`), orquestração entre módulos, gerenciamento de abas, renderização da ficha do cliente e tabela de boletos, binding de eventos globais e controle completo do modal `#sheetsSyncDlg`.
* **Principais funções:**
  * `setTab(name)`: Alterna `document.querySelector('.main').dataset.tab` e `aria-selected` das abas.
  * `renderTotals()` / `renderClient()`: Renderiza dados do cliente ativo (`#cName`, `#cDoc`, `#nm`, `#em`, `#ph`), tabela `#boletos` com cálculo de dias de atraso (`daysLate`) e totais selecionados.
  * `selectClient(i)` / `nextClient()` / `prevClient()` / `pickClient(ci)`: Gerencia seleção de cliente, marca `cur.worked = true` ao avançar, registra progresso nos contadores (`registerClientProgress`), atualiza pilha `state.navHistory`, reseta contatos/simulação e copia telefone local automaticamente em `nextClient()`.
  * `onFiltersChanged()`: Recalcula `computeHidden()`, filtra `state.navHistory`, reordena via `computeOrder()` e atualiza UI/viewer.
  * `doParse()`: Executa `parseSheetText($('paste').value)`, atualiza `state.clients`, `state.lastLines`, `state.lastCols`, restaura seleção anterior por `key` se ainda visível, persiste planilha se `#keepSheet` estiver ativo e sincroniza `#welcome`.
  * `persistSheet()` / `syncPastePanel()` / `withBusy(fn)`: Persistência em `rc-planilha`, visibilidade do painel `#sheetPanel` e feedback visual com `#spinner`.
  * `initThemeAndCollapsibles()` / `initDialogs()`: Gerencia tema (`rc-tema`), persistência de `<details.collapsible>` abertos/fechados (`rc-grupos-fechados`) e abertura/fechamento de `<dialog>`.
  * `initSheetsSync()`: Gerencia `#sheetsSyncDlg`, hierarquia de checkboxes (`sheetsAutoSend` → `sheetsAutoInternal` / `sheetsAutoExternal`), combobox híbrido de abas (`#externalSheetName` + `#externalSheetList`), validação de URLs (`isValidSheetsUrl`), teste GET da planilha interna (`testInternalScript`) e teste via `testExternalScript`.
  * `initSortControls()` / `phoneDigits()` / `copyPhoneLocal()` / `bumpPhone(kind)` / `resetPhoneClicks()`: Ordenação, extração de dígitos de telefone (removendo DDI `55` e zero inicial) e contadores visuais de clique nos botões `#copyPhoneDdd` e `#copyPhone`.
* **Dependências:** Importa `clipboard.js`, `counters.js`, `dialogs.js`, `history.js`, `importer.js`, `welcome.js`, `parser.js`, `queue.js`, `snackbar.js`, `sendlog.js`, `sheettest.js`, `records.js`, `printSim.js` (case diferindo do arquivo `printsim.js`), `requests.js`, `scriptBuilder.js` (case diferindo do arquivo `scriptbuilder.js`), `state.js`, `utils.js`, `viewer.js`.

#### `js/state.js`
* **Responsabilidade:** Centraliza o objeto mutável `state`, constantes de chaves `localStorage`, sanitização das regras de negociação e configuração/validação dos endpoints do Google Apps Script.
* **Constantes e Estruturas:**
  * `NEG_DEFAULTS = { discMin: 20, discMax: 50, maxParcelas: 6 }`.
  * `state`: `{ clients, sheetRestored, importedSheets, sel, lastLines, lastCols, ord, sortBy, workedMode, navHistory, histOpen, counted, counterN, callsN, pinned, filters, filterHidden, negotiation, sim }`.
  * Chaves exportadas: `SHEETS_URL_KEY`, `SHEETS_AUTO_KEY`, `SHEETS_AUTO_INTERNAL_KEY`, `SHEETS_AUTO_EXTERNAL_KEY`, `SHEETS_TOKEN_KEY`, `EXTERNAL_URL_KEY`, `EXTERNAL_TOKEN_KEY`, `EXTERNAL_SHEET_KEY`, `IMPORTED_SHEETS_KEY`.
* **Funções exportadas:**
  * `getStorage(key, fallback)`, `setStorage(key, value)`, `removeStorage(key)`: Wrappers com `try/catch` para `localStorage`.
  * `sanitizeNegotiation(raw)`, `loadNegotiation()`, `saveNegotiation()`, `clampPct(p)`, `resetSim()`: Valida limites (`discMin` 0–100, `discMax >= discMin`, `maxParcelas` 1–60) e reinicia `state.sim`.
  * `isValidSheetsUrl(value)`: Exige protocolo `https:`, hostname exatamente `'script.google.com'` e `pathname.length > 1`.
  * Getters/Setters de sincronização: `getSheetsUrl()`, `hasSheetsSync()`, `sheetsAutoEnabled()`, `internalAutoEnabled()`, `externalAutoEnabled()`, `getSheetsToken()`, `saveSheetsSync(...)`, `clearSheetsSync()`, `getExternalUrl()`, `getExternalToken()`, `getExternalSheet()`, `hasExternalSync()`, `saveExternalSync(...)`, `clearExternalSync()`, `hasAnySheetsSync()`.

#### `js/utils.js`
* **Responsabilidade:** Utilitários puros de DOM, formatação monetária/datas, sanitização HTML, marcadores internos de destaque no roteiro e expressões regulares de reconhecimento de colunas.
* **Funções e Constantes exportadas:**
  * `$`: Atalho para `document.getElementById(id)`.
  * `pad(n)`, `fmt(o)` (`DD/MM/AAAA`), `brl` (`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`), `money(v)`.
  * `esc(s)`: Escapa `&`, `<`, `>`, `"`.
  * `V(x)`, `M(x)`, `toHtml(s)`, `toPlain(s)`: Marcadores `\u0001...\u0002` (variável preenchida `<span class="v">`) e `\u0003[...]\u0004` (dado ausente `<span class="v miss">`).
  * `titleCase(s)`, `normSearch(s)` (remove diacríticos NFD + lowercase), `listJoin(a)` (junta com vírgulas e `" e "`).
  * Regex: `DATE_RE`, `DOC_RE`, `PHONE_RE`, `MAIL_RE`, `MONEY_RE`, `TIPO_RE`, `NAME_RE`.
  * Datas e cálculos: `getToday()`, `daysLate(b)`, `sumOf(list, field)`, `hasJuros(list)`, `dateNum(b)`, `isoToday()`, `dateFromInput(value)`, `detectDateOrder(strs)` (detecta `dmy` vs `mdy`), `parseDate(s, order)`.

#### `js/dialogs.js`
* **Responsabilidade:** Gerenciamento de abertura de modais nativos.
* **Funções:** `openDialog(id)` — fecha qualquer `dialog.dlg[open]` ativo e chama `dlg.showModal()`.

#### `js/snackbar.js`
* **Responsabilidade:** Notificações toast globais fixadas no canto inferior esquerdo (`#snackbar`).
* **Funções:** `showSnackbar(message, type = 'success', options = {})` — cria o host sob demanda, limita a `MAX_VISIBLE = 4` toasts simultâneos e remove automaticamente (`4500ms` success, `7000ms` warning, `8000ms` error).

#### `js/clipboard.js`
* **Responsabilidade:** Cópia de texto para a área de transferência com fallback `document.execCommand('copy')`.
* **Funções:** `say(msg, target = 'copyMsg')` (exibe feedback temporário por `3500ms`), `copyText(text, label, target)`, `copyQuiet(text)` (retorna `Promise<boolean>`).

#### `js/welcome.js`
* **Responsabilidade:** Controla a tela inicial de onboarding (`#welcome`) com suporte a drag-and-drop de arquivos em toda a janela, seleção via `<input type="file">`, troca de tema, animação 3D sutil por `pointermove` e bloqueio de foco (`inert`) no restante da página enquanto aberta.
* **Funções:** `initWelcome({ onFile, onPaste })` — retorna `{ sync(count), fail(msg), reopen() }`. Aceita extensões `/\.(xlsx|xlsm|xls|csv|tsv|txt)$/i`.

#### `js/importer.js`
* **Responsabilidade:** Lê arquivos Excel (via `window.XLSX`) ou arquivos delimitados (`.csv`, `.tsv`, `.txt`), detecta codificação (`UTF-8` com fallback `windows-1252`), detecta delimitador (`\t`, `;`, `,`), converte datas/moedas formatadas do Excel e solicita escolha de aba via `#sheetDlg` quando há múltiplas abas com dados.
* **Funções:** `initImporter(onImported, onFail)` — retorna `{ importFile(f) }`. Grava os nomes de todas as abas do workbook Excel em `state.importedSheets` e `localStorage['rc-imported-sheets']`.

#### `js/parser.js`
* **Responsabilidade:** Converte texto bruto TSV em lista estruturada de clientes (`Client`), boletos e histórico de contatos, além de classificar cada linha (`ok`, `ign`, `blank`) para o visualizador.
* **Funções:** `parseSheetText(text)` — retorna `{ clients, used, skipped, lines, maxCols, dateOrder }`.
* **Detalhes de funcionamento:**
  * Localiza cabeçalhos nas primeiras 60 linhas procurando `NOMESOCIAL` ou `VENCIMENTO` para mapear índices de colunas de contato (`SUCESSO*`, `PESSOA*`), histórico (`DATA CONTATO HISTORICO*`, `HISTORICO SUCESSO*`, `HISTORICO PESSOA*`, `HISTORICO TRATATIVA*`, `HISTORICO OBSERVACAO*`) e grupo (`GRUPO CLIENTE` ou `GRUPO*`).
  * Detecta automaticamente formato de data `DD/MM/AAAA` vs `MM/DD/AAAA` separadamente para vencimentos e datas de histórico (`detectOrders`).
  * Agrupa clientes pela chave `key`: CPF/CNPJ base (sem filial `/0001-XX`), ou `cod:<código>`, ou `nome:<NOME_MAIÚSCULO>`.
  * Deduplica boletos por `${fmt(venc)}|${nota}|${valor}` e ordena boletos por vencimento crescente.

#### `js/queue.js`
* **Responsabilidade:** Gerencia critérios de ordenação (`SORT_OPTIONS`, `SORTS`), modos de exibição de clientes já trabalhados (`WORKED_OPTIONS`), filtros avançados (por período do último contato e por lista de nomes/códigos/grupos), busca textual e navegação sequencial.
* **Funções exportadas:** `emptyFilters()`, `parseFilterList(raw)`, `dateInputNum(v)`, `filtersActive()`, `clearFilters()`, `computeHidden()`, `computeOrder(keep)`, `firstInOrder()`, `nextIndex()`, `prevIndex()`, `renderClientList()`.
* **Ferramentas da busca (efeito colateral no import do módulo):** ao ser importado, registra listeners em `#clientSearchClear` (limpa `#clientSearch`, dispara `input`, chama `renderClientList()` e devolve o foco), em `#locateClient` (rola `#clients` até o item `data-i === state.sel` e o destaca com `.locate-flash`; se o cliente estiver oculto por filtro/"Já trabalhados: ocultar" apenas treme o botão; se só a busca textual o esconde, limpa a busca antes) e em `#clientSearch` (`input`, para mostrar/ocultar o botão de limpar). `renderClientList()` chama `syncSearchTools()` ao final (visibilidade do botão de limpar e `disabled` do botão de localizar quando não há clientes). O "x" nativo do `type="search"` é ocultado em `css/modules.css`.

#### `js/history.js`
* **Responsabilidade:** Agrupa registros idênticos de histórico do cliente (mesma data, sucesso, pessoa, tratativa e observação) e renderiza o último contato (`#histLast`) e o histórico completo expansível (`#histAll`).
* **Funções exportadas:** `getLastContact(c)`, `renderHistory()`.

#### `js/counters.js`
* **Responsabilidade:** Controla os contadores diários persistentes de **Clientes trabalhados** (`rc-contador-on`, `rc-contador-n`) e **Ligações** (`rc-ligacoes-on`, `rc-ligacoes-n`), botões de confirmação em dois cliques (`armReset`) e bolhas flutuantes fixadas (`#pins`, `rc-fixados`).
* **Funções exportadas:** `saveCounter()`, `renderCounter()`, `registerClientProgress(clientKey)`, `initCounters()`.

#### `js/sendlog.js`
* **Responsabilidade:** Mantém um histórico local (até 100 entradas em `rc-historico-envios`) de todos os envios HTTP `POST` realizados para as URLs configuradas da planilha interna ou externa.
* **Mecanismo:** Instala um wrapper/hook global em `window.fetch` (`installFetchHook()`), interceptando requisições `POST` cujo endereço base coincida com `getSheetsUrl()` ou `getExternalUrl()`, exceto quando executadas dentro de `withoutSendLog(fn)`.
* **Funções exportadas:** `addSendLog({ project, client, status, detail })`, `withoutSendLog(fn)`, `initSendLog()`.

#### `js/sheettest.js`
* **Responsabilidade:** Executa testes somente leitura (dry-run) da API da planilha externa sem gravar registros.
* **Funções exportadas:** `currentNotes()`, `testExternalScript(url, token, aba)` — envia `operacao: 'TESTE'` quando `aba` é informada ou `operacao: 'STATUS'` quando `aba` está vazia, com `opaqueFallback: true` e timeout de `20000ms`.

#### `js/externalapi.js`
* **Responsabilidade:** Cliente HTTP dedicado à API "Relatório de Inadimplência Externo" (Google Apps Script `/exec`), suportando `STATUS`, `TESTE` e `GRAVAR`.
* **Constantes e Funções exportadas:**
  * `MAX_BATCH = 200` (e limite de `MAX_BATCH_CHARS = 90000` por lote).
  * `callExternalApi({ url, token, operacao, aba, registros, timeoutMs, opaqueFallback })`: Envia `POST` com `Content-Type: text/plain;charset=utf-8` (evitando preflight CORS). **Nunca** usa `no-cors` ou reenvio automático em `GRAVAR` para evitar duplicidade de gravação.
  * `isAuthFailure(res)`: Detecta recusa de token na resposta JSON.
  * `splitBatches(registros)`: Divide registros em lotes seguros.
  * `sendRecordsInBatches({ url, token, aba, registros, timeoutMs })`: Envia lotes sequencialmente e interrompe imediatamente se algum lote falhar por comunicação, autenticação ou recusa da API (lotes restantes ficam como `NAO_ENVIADO`).
  * `summarizeSend(s)`: Gera `{ type, text }` para exibição no status e snackbar.

#### `js/requests.js`
* **Responsabilidade:** Gerencia os formulários de **Pedido ao setor** (`PARCELAMENTO`, `DESCONTO`, `REENVIO`) na aba Roteiro, aplica máscaras de CPF/CNPJ, calcula preview do valor de desconto sobre juros, pré-preenche dados do cliente e gera/copia a mensagem formatada para WhatsApp.
* **Funções exportadas:** `resetRequestForms()`, `initRequests()`.

#### `js/printsim.js`
* **Responsabilidade:** Desenha a simulação de negociação atual em um elemento `<canvas>` (`760x560` @ `2x` retina) em paleta clara fixa e permite baixar (`simulacao-<cliente>.png`) ou copiar como imagem PNG via `ClipboardItem`.
* **Funções exportadas:** `initPrintSim()`.

#### `js/scriptbuilder.js`
* **Responsabilidade:** Implementa a lógica matemática do simulador de negociação (`calcSim`), sincroniza controles deslizantes/numéricos e limites de parcelas, pré-preenche formulários de pedido (`prefillRequest`) e constrói dinamicamente as seções do roteiro de ligação (`buildScript`, `renderScript`, `getScriptPlainText`).
* **Funções exportadas:** `calcSim(inc)`, `renderSim()`, `applyRequestLimits()`, `prefillRequest(type)`, `initSim(onChange)`, `buildScript()`, `renderScript()`, `getScriptPlainText(onlyOpen)`.

#### `js/viewer.js`
* **Responsabilidade:** Modal `#viewer` ("Ver tabela") com renderização virtualizada de linhas (`ROW_H = 28px`) para suportar planilhas grandes sem travar o DOM, colunas fixas à esquerda (`Linha` e `Cliente`), busca, filtros de linhas ignoradas/vazias, gaveta de filtros avançados (`#vFilters`) e seleção de cliente por duplo clique.
* **Funções exportadas:** `buildView()`, `syncFilterForm(stats)`, `initViewer(onChange, onPick)`.

#### `js/quickgen.js`
* **Responsabilidade:** Botão `#quickGenerate` ("Gerar registros") na `.workbar`, entre `.js-prev` e `.js-next`. Ao clicar, executa `document.getElementById('generateRecords').click()`, reaproveitando todo o fluxo da aba Registro (valores já preenchidos lá, cópia, envio automático), sem precisar abrir a aba. Se o fluxo existente trocar de aba, volta para a aba anterior. Exibe "Gerado ✓" por 1,5 s. Não faz nada sem clientes carregados.
* **Preferência:** checkbox `#showQuickGen` em Preferências > Geral, persistido em `rc-botao-gerar-rapido` (`'1'` padrão = visível, `'0'` = oculto via atributo `hidden`). Depende de `state.js` (`getStorage`, `setStorage`, `state`).

#### `js/records.js`
* **Responsabilidade:** Monta os registros de contato na aba **Registro** (TSV para colagem manual e payloads JSON para envio automático/manual), copia automaticamente o bloco externo para a área de transferência ao gerar e dispara o envio para as planilhas interna e externa.
* **Funções exportadas:** `updateSheetsSendUi()`, `refreshTime()`, `resetContact()`, `generateRecords()`, `initRecords(showRecordTab)` e `sendToSheet(...)` (uso interno/exportado).

---

### 5.3. Folhas de Estilo (`css/`)

* `css/style.css`: Arquivo mestre que importa os demais módulos CSS na ordem exata de cascata (`theme` → `base` → `components` → `modules` → `dialog` → `roteiro` → `viewer` → `filters` → `registro` → `cliente` → `welcome` → `snackbar` → `utilities`).
* `css/theme.css`: Define tokens `--bg`, `--surface`, `--surface-2`, `--ink`, `--muted`, `--line`, `--accent`, `--late`, `--soon`, `--note-bg` e fontes (`--font-display`, `--font-body`, `--font-mono`) para tema claro e escuro.
* `css/base.css`: Reset `box-sizing`, estilos globais de inputs, checkboxes customizados e layout responsivo em duas colunas `.layout` (`>= 1000px`) ou coluna única reordenada (`<= 999px`).
* `css/components.css`: Estilos de `.panel`, `.btn`, `.btn.copy`, `.icon-btn`, `.theme-btn`, tabelas `.tbl-wrap`, `.chip`, `.preview`, `.spinner` e `<details.collapsible>`.
* `css/modules.css`: Estilos da área `#paste`, lista lateral `.clients`, cards do roteiro `.blk`/`.line`/`.tag`, cards do simulador `.sim-grid`, histórico `.hist-item`, contadores `.cnt`, bolhas fixas `.pins`, barra fixa `.workbar` e regras de adaptação mobile da tabela de boletos.
* `css/dialog.css`: Estilos dos modais `<dialog.dlg>`, checkboxes isolados `.chk` (`all: unset`), campos mascarados `.secret-input` (`-webkit-text-security: disc`), tooltips CSS puros `.help-tip[data-tip]` e combobox `.combo-wrap`/`.combo-list`.
* `css/roteiro.css`: Layout da aba Roteiro com container queries (`@container main (min-width: 980px)`), cards `.group`, botões `.req-type` e barra fixa `.script-bar`.
* `css/viewer.css`: Layout fullscreen do modal `#viewer`, chips de resumo `.vchip`, grade virtualizada `.vgrid`/`.vhead`/`.vspace`/`.vrows` e codificação visual por HSL (`--h`) para cada cliente.
* `css/filters.css`: Gaveta lateral `.viewer-filters` para filtros por data de último contato e por lista.
* `css/registro.css`: Fieldsets `.rec-group` e grade `.out-grid` de saída TSV.
* `css/cliente.css`: Cabeçalho `.cl-head`, grid de contato `.cl-fields`, tabela de boletos e botões coloridos de telefone (`.ph-btn` azul com DDD, `.ph-local` roxo sem DDD) com contador de cliques `.ph-count`.
* `css/welcome.css`: Animações de fundo (`.blob`), pasta interativa com 5 abas verticais (`.w-folder`, `.w-tabs`) e estados `idle`, `drag`, `loading`, `done`, `error`.
* `css/sendlog.css`: Lista rolável `#sendLogList` com status visuais (`is-ok`, `is-opaque`, `is-error`, `is-timeout`) e chips de projeto (`Interna` / `Externa`).
* `css/snackbar.css`: Container `.snackbar-host` fixo no canto inferior esquerdo (`z-index: 1000`) e animações de entrada/saída `.snack`.
* `css/utilities.css`: Classes auxiliares (`.sr`, `.mt-*`, `.mb-*`, `.right`), ajustes responsivos e `@media (prefers-reduced-motion: reduce)`.

---

## 6. Fluxos Principais do Sistema

### 6.1. Inicialização (`js/app.js` → `init()`)
1. Carrega tema (`rc-tema`) e estado aberto/fechado dos painéis recolhíveis (`rc-grupos-fechados`).
2. Inicializa modais `<dialog>`, controles de ordenação (`rc-ordem`, `rc-trabalhados`) e carrega preferências (`rc-agente`, `rc-pular-trabalhados`, `rc-manter-planilha`, `rc-zero-ddd`, `rc-ocultar-colar`).
3. Se `rc-manter-planilha === '1'` e houver conteúdo em `rc-planilha`, restaura o texto em `#paste`, recupera `rc-planilha-origem` e `rc-imported-sheets`.
4. Inicializa `sendlog`, `records`, `sheetsSync`, `requests`, `sim`, `printSim`, `counters`, `viewer`, `welcome` e `importer`.
5. Executa `doParse()`. Se não houver clientes carregados, `#welcome` permanece bloqueando a tela; se a planilha foi restaurada, `#welcome` é ocultado automaticamente e `state.sheetRestored = true` é marcado.

### 6.2. Importação ou Colagem de Planilha
1. **Via arquivo (`welcome.js` ou `#btnImport`):** `importer.js` lê o arquivo. Se for Excel (`.xlsx`/`.xlsm`/`.xls`), salva todos os nomes de abas em `state.importedSheets` e `rc-imported-sheets`. Havendo mais de uma aba com dados, exibe `#sheetDlg` destacando abas que contenham `NOMESOCIAL` ou `VENCIMENTO`. Converte a aba escolhida para TSV.
2. **Via colagem (`#paste`):** O evento `input` define `sheetSource = 'paste'` e chama `withBusy(doParse)`.
3. **Parsing (`parser.js`):** Agrupa linhas por CPF/CNPJ base, código ou nome; extrai boletos (vencimento, tipo, nota, título, juros, atualizado) e histórico (`HISTORICO_*`); ordena boletos por vencimento.
4. **Renderização:** Atualiza lista lateral (`renderClientList`), ficha do primeiro cliente elegível (`renderClient`), simulador e roteiro (`renderScript`).

### 6.3. Atendimento e Geração de Registros (`records.js`)
1. O operador revisa contatos/boletos marcados na aba **Cliente**, consulta ou simula condições na aba **Roteiro** (podendo baixar/copiar imagem da simulação ou gerar pedido ao setor) e preenche o resultado na aba **Registro**.
2. Ao clicar em **Gerar conteúdo das duas tabelas** (`#generateRecords`) — ou no atalho **Gerar registros** (`#quickGenerate`, `js/quickgen.js`) da barra de abas, que dispara o mesmo clique sem abrir a aba Registro:
   * Monta o texto TSV do **Controle externo** (`#internalOutput`: 1 linha por boleto marcado) e do **Controle interno** (`#externalOutput`: 1 linha consolidada).
   * Copia automaticamente o conteúdo de `#internalOutput` para a área de transferência via `copyQuiet()`.
   * Se o envio automático mestre (`rc-sheets-auto`) e ao menos um destino individual (`rc-sheets-auto-internal` ou `rc-sheets-auto-external`) estiverem ativos com URL válida, dispara `sendToSheet(...)` em paralelo para os destinos habilitados.
   * `sendlog.js` intercepta os `POST`s e grava o resultado no histórico lateral (`rc-historico-envios`), enquanto `snackbar.js` exibe o feedback global no canto inferior esquerdo.
3. Ao clicar em **Próximo cliente** (`.js-next`): marca o cliente atual como `worked = true`, incrementa contadores diários (uma vez por `client.key`), empilha o índice em `state.navHistory`, seleciona o próximo cliente elegível, abre a aba **Cliente** e copia o telefone sem DDD (`copyPhoneLocal()`).

---

## 7. Regras de Negócio

1. **Agrupamento de Clientes (`js/parser.js`):**
   * Prioridade 1: CPF ou CNPJ extraído via `DOC_RE`, removendo o sufixo de filial (`/0001-XX`) para agrupar matriz e filiais sob a mesma chave (`key`).
   * Prioridade 2: Código numérico de 3 a 7 dígitos (`cod:<codigo>`).
   * Prioridade 3: Nome em maiúsculas (`nome:<NOME>`).
   * Se múltiplas linhas do mesmo cliente tiverem nomes de tamanhos diferentes, prevalece o nome mais longo.
2. **Deduplicação e Ordenação de Boletos (`js/parser.js`):**
   * Boletos são deduplicados pela chave composta `DD/MM/AAAA|nota|valor`.
   * Todos os boletos iniciam com `include: true` e são ordenados cronologicamente do vencimento mais antigo para o mais recente.
3. **Detecção de Cliente "Já Trabalhado" (`js/parser.js`):**
   * Na leitura inicial da planilha, `cl.worked = true` é marcado automaticamente se existir alguma linha com data de vencimento válida onde ambas as colunas `SUCESSO*` e `PESSOA*` estejam preenchidas. Durante a sessão, clicar em "Próximo cliente" também marca `cur.worked = true`.
4. **Cálculo do Simulador de Negociação (`js/scriptbuilder.js`):**
   * **Desconto incide exclusivamente sobre os juros**, nunca sobre o valor principal do título (`desc = round2((jur * pct) / 100)`).
   * Se o total de juros dos boletos marcados for `<= 0`, o desconto é bloqueado (`pct = 0`).
   * Faixa de desconto configurável (`discMin` a `discMax`, padrão `20%` a `50%`) e limite máximo de parcelas (`maxParcelas`, padrão `6x`, teto do sistema `60x`).
   * A simulação é resetada automaticamente sempre que o cliente selecionado muda (`ensureSimClient()`).
5. **Regras de Formatação de Registros (`js/records.js`):**
   * **Controle externo (1 linha por boleto marcado):** `[data DD/MM/AAAA, sucesso, PESSOA_MAIUSCULA, tratativa, observação]` separados por `\t`.
   * **Controle interno (1 linha consolidada):** `[empresa, data DD/MM, hora HH:MM, situação, observação_interna]` separados por `\t`. Se houver tratativa selecionada, remove-se o prefixo numérico (`"1 - "`) e o ponto final, concatenando `"TRATATIVA + OBSERVAÇÃO"`.
   * Ao selecionar tratativa `8 - SOLICITAÇÃO DE DESCONTO` ou `9 - SOLICITAÇÃO DE PARCELAMENTO`, o campo observação muda automaticamente para `ACEITE`.
   * A sincronia entre `Sucesso no contato?` (`SIM`/`NÃO`) e `Situação` (`CONTATO EFETIVO`/`CONTATO NÃO EFETIVO`) é bidirecional.
6. **Filtros Avançados (`js/queue.js`):**
   * **Por período:** Oculta clientes cujo último contato datado no histórico esteja dentro do intervalo `[dateFrom, dateTo]` (inclusive).
   * **Por lista:** Permite remover ou manter apenas itens correspondentes a `NOMESOCIAL`, `CÓDIGO CLIENTE` ou `GRUPO CLIENTE`. Para nomes, aceita correspondência exata ou por prefixo com mínimo de `5` caracteres (`MIN_PARTIAL = 5`) para lidar com nomes truncados na planilha.
7. **Contadores Diários (`js/counters.js`):**
   * Cada cliente (`client.key`) é contabilizado no máximo uma vez por sessão/reset ao clicar em "Próximo cliente" (`state.counted[clientKey]`). Ajustes manuais usam `+1` / `-1`.

---

## 8. Modelos, Tabelas e Estruturas de Dados

### 8.1. Objeto `state` (`js/state.js`)
| Propriedade | Tipo | Descrição |
| :--- | :--- | :--- |
| `clients` | `Array<Client>` | Lista de clientes extraídos da planilha atual |
| `sheetRestored` | `boolean` | Indica se os dados vieram do `localStorage` na inicialização |
| `importedSheets` | `Array<string>` | Nomes das abas do último arquivo Excel importado |
| `sel` | `number` | Índice do cliente ativo em `state.clients` |
| `lastLines` | `Array<SheetLine>` | Linhas brutas classificadas (`st: 'ok' \| 'ign' \| 'blank'`) para `#viewer` |
| `lastCols` | `number` | Número máximo de colunas detectado na planilha |
| `ord` | `Array<number>` | Índices de `state.clients` após aplicação de filtros e ordenação |
| `sortBy` | `string` | Chave de ordenação ativa (padrão `'sheet'`) |
| `workedMode` | `string` | `'mixed' \| 'last' \| 'hide'` |
| `navHistory` | `Array<number>` | Pilha de índices de clientes visitados para o botão "Anterior" |
| `histOpen` | `boolean` | Estado de expansão do histórico completo do cliente atual |
| `counted` | `Record<string, boolean>` | Mapa de `client.key` já contabilizados nos contadores |
| `counterN` / `callsN` | `number` | Contadores de clientes trabalhados e ligações |
| `pinned` | `{ clients: boolean, calls: boolean }` | Estado de fixação das bolhas flutuantes |
| `filters` | `{ dateFrom, dateTo, list, listCol, listMode }` | Configuração dos filtros avançados ativos |
| `filterHidden` | `Set<number>` | Índices de `state.clients` ocultos pelos filtros |
| `negotiation` | `{ discMin, discMax, maxParcelas }` | Parâmetros vigentes de negociação |
| `sim` | `{ key, discOn, discPct, parcelas, touched }` | Estado da simulação do cliente atual |

### 8.2. Entidade `Client` e Subestruturas (`js/parser.js`)
* **`Client`:**
  * `i` (`number`): Posição original de aparição na planilha.
  * `key` (`string`): Chave única de agrupamento.
  * `doc` (`string`): CPF ou CNPJ formatado (ou `''`).
  * `name` (`string`): Nome formatado em `titleCase`.
  * `social` (`string`): Valor bruto da célula de nome/razão social da planilha.
  * `code` (`string`), `group` (`string`), `phone` (`string`), `email` (`string`).
  * `nm` (`string`): Primeiro nome em `titleCase` para saudação no roteiro.
  * `worked` (`boolean`): Flag de cliente já atendido.
  * `boletos` (`Array<Boleto>`), `hist` (`Array<HistEntry>`).
* **`Boleto`:**
  * `{ k: string, venc: { d, m, y }, tipo: string, nota: string, titulo: number|null, juros: number|null, valor: number|null, include: boolean }`.
* **`HistEntry`:**
  * `{ n: number, date: { d, m, y }|null, ok: string, who: string, treat: string, obs: string }`.

---

## 9. APIs e Integrações

### 9.1. Planilha Interna (Google Apps Script — Relatório)
* **Configuração:** URL (`rc-sheets-url`, validada por `isValidSheetsUrl`) e Token opcional (`rc-sheets-token`).
* **Teste de conexão (`GET` em `js/app.js` → `testInternalScript`):** Envia `GET` com `?token=...` (fallback `no-cors`) apenas para verificar acessibilidade sem gravar dados.
* **Gravação (`POST` em `js/records.js` → `postTo`):**
  * Modo: `no-cors`, `Content-Type: text/plain;charset=utf-8`.
  * Payload JSON: `{ empresa, data, hora, situacao, observacao, token? }`.
  * **Limitação inerente ao `no-cors`:** O navegador recebe resposta opaca (`res.type === 'opaque'`), não sendo possível ler o corpo de retorno da planilha interna.

### 9.2. Planilha Externa (Google Apps Script — Por Nota)
* **Configuração:** URL (`rc-external-url`), Token opcional (`rc-external-token`) e Aba alvo opcional (`rc-external-sheet`).
* **Cliente dedicado (`js/externalapi.js`):** Usa `POST` CORS padrão (`Content-Type: text/plain;charset=utf-8` para evitar preflight `OPTIONS`) e espera resposta JSON contendo `comunicacao: true`.
* **Operações suportadas:**
  1. `STATUS` (usada no teste sem aba): `{ operacao: 'STATUS', token }` → verifica comunicação e autenticação.
  2. `TESTE` (usada no teste com aba): `{ operacao: 'TESTE', token, aba }` → verifica comunicação, token, acesso à planilha (`planilhaNome`) e existência da aba (`abaExiste`), sem gravar.
  3. `GRAVAR` (envio real em lotes de até `200` registros / `90.000` chars):
     * Payload: `{ operacao: 'GRAVAR', token, aba?, registros: [{ titulo, data, sucesso, pessoa, tratativa, observacao }] }`.
     * Status possíveis por item em `res.resultados`: `GRAVADO`, `ERRO`, `NAO_ENCONTRADO`, `AMBIGUO`, `DUPLICADO_PAYLOAD`, `SEM_DADOS`.
     * Sem reenvio automático ou fallback `no-cors` em `GRAVAR` para evitar duplicidade.

### 9.3. Download de aba do Google Sheets (`js/cloudimport.js`)
* Usa o link e o token da planilha externa (`rc-external-url`, `rc-external-token`) via `callExternalApi`, sem registrar no histórico de envios.
* `LISTAR_ABAS` → `{ planilhaNome, abas: [{ nome, linhas, colunas }] }` (apenas abas visíveis).
* `BAIXAR_ABA` com `aba` → `{ linhas: string[][] }` (valores exibidos). Convertido em TSV e entregue a `importSheet` somente se houver clientes.
* Interface: `#btnCloud`, `#wCloud` e modal `#cloudDlg`. Backend: `Leitura.gs` (fora deste repositório).

---

## 10. Configurações e Dependências

### 10.1. Chaves `localStorage` Utilizadas
| Chave | Módulo(s) | Valores / Formato |
| :--- | :--- | :--- |
| `rc-tema` | `app.js` | `'light'` ou `'dark'` |
| `rc-grupos-fechados` | `app.js` | JSON array com IDs de `<details.collapsible>` recolhidos |
| `rc-agente` | `app.js`, `scriptbuilder.js`, `records.js` | String com nome do atendente |
| `rc-ordem` | `app.js`, `queue.js` | Chave de `SORTS` (`'sheet'`, `'sheetRev'`, `'oldest'`, etc.) |
| `rc-trabalhados` | `app.js`, `queue.js` | `'mixed'`, `'last'` ou `'hide'` |
| `rc-pular-trabalhados` | `app.js`, `queue.js` | `'1'` ou `'0'` |
| `rc-planilha` | `app.js` | Texto TSV completo da planilha salva |
| `rc-manter-planilha` | `app.js` | `'1'` ou `'0'` |
| `rc-planilha-origem` | `app.js` | `'import'` ou `'paste'` |
| `rc-imported-sheets` | `app.js`, `importer.js` | JSON array de strings com nomes das abas do Excel |
| `rc-ocultar-colar` | `app.js` | `'1'` ou `'0'` |
| `rc-zero-ddd` | `app.js` | `'1'` ou `'0'` |
| `rc-botao-gerar-rapido` | `quickgen.js` | `'1'` (padrão) ou `'0'` — mostra/oculta o botão "Gerar registros" da barra de abas |
| `rc-desc-min` / `rc-desc-max` / `rc-parcelas-max` | `state.js`, `scriptbuilder.js` | Números serializados (padrões `'20'`, `'50'`, `'6'`) |
| `rc-sheets-url` / `rc-sheets-token` | `state.js`, `app.js`, `records.js`, `sendlog.js` | URL `/exec` e token da planilha interna |
| `rc-external-url` / `rc-external-token` / `rc-external-sheet` | `state.js`, `app.js`, `records.js`, `sendlog.js` | URL `/exec`, token e aba da planilha externa |
| `rc-sheets-auto` | `state.js`, `app.js`, `records.js` | `'1'` ou `'0'` (chave mestra de envio automático) |
| `rc-sheets-auto-internal` / `rc-sheets-auto-external` | `state.js`, `app.js`, `records.js` | `'1'` ou `'0'` (chaves individuais de envio automático) |
| `rc-contador-on` / `rc-contador-n` | `counters.js` | `'1'`/`'0'` e contador inteiro de clientes |
| `rc-ligacoes-on` / `rc-ligacoes-n` | `counters.js` | `'1'`/`'0'` e contador inteiro de ligações |
| `rc-fixados` | `counters.js` | JSON `{ "clients": boolean, "calls": boolean }` |
| `rc-historico-envios` | `sendlog.js` | JSON array com até 100 registros de envio |

---

## 11. Pontos Críticos e CUIDADOS para Manutenção

1. **IDs Invertidos na Aba Registro (`index.html` ↔ `js/records.js`):**
   * O `<textarea id="internalOutput">` fica dentro do cartão **"Controle externo"** (linhas TSV por boleto), enquanto `<textarea id="externalOutput">` fica dentro do cartão **"Controle interno"** (linha TSV consolidada). Da mesma forma, `#copyInternal` copia o controle externo e `#copyExternal` copia o controle interno. **Não altere esses IDs sem revisar `index.html` e `js/records.js` em conjunto.**
2. **Case-Sensitivity em Imports (`index.html` e `js/app.js`):**
   * Os arquivos no diretório `js/` estão todos em letras minúsculas (`app.js`, `printsim.js`, `scriptbuilder.js`), mas `index.html` importa `src="js/App.js"` e `js/app.js` importa `'./printSim.js'` e `'./scriptBuilder.js'`. Em Windows (sistema de arquivos case-insensitive) funciona normalmente, mas em hospedagens Linux/Cloudflare (case-sensitive) isso pode causar erro 404. Preserve ou corrija com cuidado verificando o ambiente de deploy.
3. **Hook Global em `window.fetch` (`js/sendlog.js`):**
   * `sendlog.js` sobrescreve `window.fetch` para capturar envios `POST` feitos às URLs salvas em `getSheetsUrl()` e `getExternalUrl()`. Qualquer nova chamada de teste ou diagnóstico que faça `POST` para essas URLs precisa estar envolvida em `withoutSendLog(() => ...)` para não poluir o histórico de envios do operador.
4. **Reset de CSS nos Checkboxes de Modal (`css/dialog.css`):**
   * `css/base.css` estiliza globalmente `input[type="checkbox"]` com `::before`. Em `css/dialog.css`, os checkboxes do modal de integração usam a classe `.chk` com `all: unset` e `content: none !important` no `::before` para desenhar o ícone via SVG background. Não remova essa regra ao editar modais.
5. **Segurança e Proteção de Tokens (`js/state.js`, `js/externalapi.js`, `index.html`):**
   * Tokens são armazenados em `localStorage` e trafegam no corpo JSON do `POST` (ou query string no `GET` de teste da planilha interna). Os campos `#sheetsToken` e `#externalToken` usam `type="text"` com `-webkit-text-security: disc` e atributos `data-lpignore="true"` para evitar que navegadores exibam prompts de "Salvar senha". Nunca registre tokens em `console.log`, `sendlog.js` ou mensagens de snackbar.
6. **Envio Sem Reenvio Automático na API Externa (`js/externalapi.js`):**
   * Em `operacao: 'GRAVAR'`, falhas de rede ou timeout retornam estado indeterminado (`SEM_RESPOSTA`) e **não** devem disparar retry automático nem fallback `no-cors`, pois o Google Apps Script pode já ter gravado a linha antes de a conexão cair.

---

## 12. Limitações, Dúvidas e Inconsistências Identificadas

1. **Inconsistência de Capitalização nos Nomes de Arquivos JS:**
   * `index.html` referencia `js/App.js` (arquivo real: `js/app.js`), e `js/app.js` importa `./printSim.js` e `./scriptBuilder.js` (arquivos reais: `js/printsim.js` e `js/scriptbuilder.js`). Mantido sem alteração conforme regra de não modificar arquivos-fonte durante a documentação.
2. **Arquivo `doc/contexto_projeto.md` vs Estrutura Real do ZIP:**
   * O arquivo legado `doc/contexto_projeto.md` mencionava arquivos `docs/apps-script-externo.gs`, `docs/readme.md`, `docs/contexto t` e `docs/plaintext.txt`, os quais **não existem** no arquivo `SPC-LeitorPlanilha.zip` analisado (existe apenas `doc/contexto_projeto.md`). Portanto, o código-fonte do Google Apps Script backend não faz parte deste pacote e seus contratos foram documentados estritamente a partir de `js/records.js`, `js/externalapi.js`, `js/sheettest.js` e `js/app.js`.
3. **Asset não referenciado:**
   * `img/logo.png` existe na pasta `img/`, mas não há referência a ele em `index.html`, `css/` ou `js/`.
4. **Ausência de Testes Automatizados:**
   * Não há arquivos de teste unitário ou E2E no projeto; nenhuma execução de teste automatizado foi realizada nesta etapa.

---

## 13. Mapa de Tarefas para Consulta Seletiva

| Tipo de Tarefa | Arquivos Inicialmente Relevantes | Dependências e Impactos a Verificar |
| :--- | :--- | :--- |
| **Alteração visual ou de tema** | `css/theme.css`, `css/base.css`, `css/components.css` e o CSS específico do módulo (`cliente.css`, `roteiro.css`, `dialog.css`, `viewer.css`, `welcome.css`) | `css/style.css` (ordem de `@import`), `index.html` (classes e atributos `data-tab`/`data-theme`) |
| **Importação de planilhas (Excel/CSV)** | `js/importer.js`, `js/welcome.js` | `index.html` (`#sheetDlg`, `#welcome`, CDN `xlsx`), `js/state.js` (`importedSheets`), `js/app.js` (`doParse`) |
| **Regras de leitura/parsing de colunas** | `js/parser.js`, `js/utils.js` | `js/viewer.js` (`lastLines`, `nameIdx`, `dateIdx`), `js/queue.js` (`Client` fields), `js/records.js` |
| **Ordenação, busca e filtros de clientes** | `js/queue.js`, `js/viewer.js`, `css/filters.css` | `js/app.js` (`onFiltersChanged`, `selectClient`), `js/state.js` (`ord`, `filters`, `filterHidden`) |
| **Simulador de negociação e roteiro** | `js/scriptbuilder.js`, `js/printsim.js`, `css/roteiro.css` | `js/state.js` (`negotiation`, `sim`), `js/requests.js` (`prefillRequest`), `index.html` (`#simPanel`, `#scriptPanel`) |
| **Pedidos ao setor (WhatsApp)** | `js/requests.js`, `css/roteiro.css` | `index.html` (`#requestPanel`), `js/scriptbuilder.js` (`prefillRequest`, `applyRequestLimits`), `js/clipboard.js` |
| **Geração de registros TSV e envio GAS** | `js/records.js`, `js/externalapi.js`, `js/sheettest.js` | `index.html` (`#recordPanel`, `#sheetsSyncDlg`), `js/app.js` (`initSheetsSync`), `js/sendlog.js`, `js/snackbar.js` |
| **Modal de integração com planilhas** | `js/app.js` (`initSheetsSync`), `js/state.js`, `css/dialog.css` | `index.html` (`#sheetsSyncDlg`), `js/records.js`, `js/sheettest.js`, `js/importer.js` (`importedSheets`) |
| **Histórico de envios ou notificações** | `js/sendlog.js`, `css/sendlog.css`, `js/snackbar.js`, `css/snackbar.css` | `js/records.js`, `js/app.js` (`withoutSendLog`) |
| **Contadores diários e bolhas fixas** | `js/counters.js`, `css/modules.css` | `index.html` (`#counterDlg`, `#pins`), `js/app.js` (`nextClient` → `registerClientProgress`) |
| **Correção de bug em runtime** | Arquivo indicado no stack trace e seus chamadores | `js/state.js` (chaves `localStorage`), `index.html` (IDs passados a `$()`) |

---

## 14. Procedimento Obrigatório para Futuras Alterações

1. **Compreender a solicitação:** Identificar claramente o objetivo, escopo e comportamento esperado.
2. **Consultar este contexto:** Verificar neste documento quais módulos, funções, IDs e chaves de `localStorage` estão envolvidos.
3. **Identificar arquivos diretamente envolvidos:** Selecionar apenas os arquivos estritamente necessários (evitando leitura completa do repositório).
4. **Solicitar arquivos ausentes:** Se os arquivos necessários não estiverem no contexto atual da conversa, pedi-los objetivamente ao usuário.
5. **Examinar dependências adicionais:** Caso a leitura do código revele outro arquivo afetado, solicitá-lo explicando brevemente a dependência.
6. **Rastrear impactos antes de editar:** Verificar IDs HTML (`$()`), seletores CSS, chaves de `localStorage` e contratos entre módulos.
7. **Implementar preservando o restante:** Realizar apenas as alterações solicitadas, mantendo funcionalidades existentes intactas.
8. **Validar e testar:** Conferir sintaxe, fluxos de estado, casos de borda e responsividade conforme aplicável.
9. **Atualizar `Contexto_do_Projeto.md`:** Refletir qualquer mudança em arquivos, regras, fluxos, estruturas de dados ou configurações na documentação e registrar na Seção 15.
10. **Gerar o ZIP de entrega:** Criar `SPC-LeitorPlanilha_Arquivos atualizados.zip` contendo somente os arquivos criados ou alterados na execução, mantendo a estrutura de diretórios relativa.

---

## 15. Histórico de Atualização do Contexto

| Data | Alterações Documentais Realizadas | Arquivos / Áreas Analisados |
| :--- | :--- | :--- |
| 2026-12-15 | Criação inicial completa do `Contexto_do_Projeto.md` na raiz do projeto a partir da análise integral do repositório `SPC-LeitorPlanilha.zip`. | Todos os 39 arquivos extraídos do ZIP (`index.html`, 15 arquivos em `css/`, 20 arquivos em `js/`, `doc/contexto_projeto.md` e inventário de `img/`). |
| 2026-12-15 | Botão `#quickGenerate` ("Gerar registros") entre Anterior e Próximo cliente, atalho do `#generateRecords`; opção `#showQuickGen` em Preferências (`rc-botao-gerar-rapido`); novo `js/quickgen.js`. | `index.html`, `css/modules.css`, `js/quickgen.js`. |
| 2026-12-15 | Aba Clientes: botão de ícone "localizar cliente aberto" (`#locateClient`) e botão próprio para limpar a busca (`#clientSearchClear`, substitui o "x" nativo). Documentados em 5.1 e `queue.js`. | `index.html`, `js/queue.js`, `css/modules.css`. |
| 2026-12-28 | Download de aba do Google Sheets (`LISTAR_ABAS`/`BAIXAR_ABA`); novo `js/cloudimport.js` (seção 9.3). | `index.html`, `js/app.js`, `js/cloudimport.js`, `css/modules.css`, `css/dialog.css`. |
