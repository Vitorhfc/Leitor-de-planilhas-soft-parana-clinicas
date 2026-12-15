# Contexto do Projeto — Roteiro de Cobrança (`soft-gerenciadordeplanilha`)

> **Instrução para IAs:** Este documento mapeia a arquitetura, responsabilidades de arquivos, modelo de dados, regras de negócio e persistência do projeto. Consulte-o antes de solicitar ou editar arquivos, pedindo apenas os 1 a 3 arquivos diretamente relacionados à tarefa.

---

## 1. Visão Geral e Stack

* **Propósito:** Aplicação web client-side (SPA estática, sem backend e sem bundler) voltada para operadores da célula de cobrança da Paraná Clínicas. Converte planilhas de inadimplência (coladas ou importadas) em filas de atendimento organizadas por cliente, com histórico de contatos, simulador de negociação, roteiro dinâmico de ligação, gerador de pedidos ao setor (WhatsApp) e integração opcional com planilhas Google via Google Apps Script.
* **Stack:**
  * **HTML5 semântico:** Estrutura única em `index.html`, utilizando `<dialog>` nativo para modais e `<details>` para painéis recolhíveis.
  * **CSS3 modular:** Orquestrado por `css/style.css` via `@import` em ordem controlada de cascata, usando Custom Properties (`theme.css`) para tema claro/escuro automático e manual.
  * **JavaScript ES6+ nativo (`type="module"`):** Estado centralizado em memória (`js/state.js`), manipulação direta de DOM (`$()` em `js/utils.js`) e persistência local via `localStorage`.
  * **Dependência externa (CDN):** SheetJS (`xlsx.full.min.js` v0.18.5) carregado no `index.html` para leitura de planilhas `.xlsx`, `.xlsm` e `.xls`.

---

## 2. Estrutura de Diretórios e Especificação por Arquivo

```text
.
├── index.html                   # Estrutura completa da aplicação, abas, painéis e modais (<dialog>)
├── contexto_projeto.md          # Documentação arquitetural e mapa de arquivos para IAs
├── css/
│   ├── style.css                # Orquestrador CSS (@import na ordem exata de cascata)
│   ├── theme.css                # Tokens de design (:root) e variáveis de tema claro/escuro
│   ├── base.css                 # Reset, tipografia, containers de layout (.page, .layout) e inputs base
│   ├── components.css           # Componentes genéricos (.panel, .btn, tabelas, .chip, .preview, .spinner)
│   ├── modules.css              # Estilos de domínio (lista de clientes, histórico, contadores, pins)
│   ├── dialog.css               # Modais (<dialog>), toggles hierárquicos, tooltips (?) e combobox híbrido
│   ├── roteiro.css              # Layout e cards da aba Roteiro (Pedido ao setor, Simulador, Roteiro)
│   ├── viewer.css               # Modal "Ver tabela" com scroll virtualizado e colunas fixas
│   ├── filters.css              # Gaveta lateral de filtros avançados do viewer e barra de aviso
│   ├── registro.css             # Formulários e cartões de saída TSV da aba Registro
│   ├── cliente.css              # Cabeçalho do cliente, dados de contato e tabela de boletos
│   ├── welcome.css              # Tela inicial (onboarding / drag-and-drop de planilha)
│   ├── snackbar.css             # Snackbar global: container fixo no canto inferior esquerdo, avisos empilhados
│   └── utilities.css            # Classes utilitárias (.sr, .mt-*, .right) e @media queries responsivas
├── js/
│   ├── app.js                   # Ponto de entrada, orquestração geral, bindings e modal de integração
│   ├── state.js                 # Estado global mutável em memória e helpers de localStorage
│   ├── utils.js                 # Seletores DOM, formatação BRL/datas, sanitização HTML e Regex
│   ├── dialogs.js               # Abertura centralizada de modais <dialog> nativos
│   ├── snackbar.js              # showSnackbar(msg, tipo, { title }): cria o container sob demanda; avisos empilham (máx. 4) e somem sozinhos
│   ├── clipboard.js             # Cópia para área de transferência (Clipboard API + fallback)
│   ├── welcome.js               # Lógica da tela inicial de upload/drag-and-drop
│   ├── importer.js              # Leitura de Excel (SheetJS) e CSV/TSV/TXT; salva abas em state.importedSheets
│   ├── parser.js                # Parser de texto TSV em objetos Client, boletos e histórico
│   ├── queue.js                 # Ordenação, filtros avançados, busca e navegação Próximo/Anterior
│   ├── history.js               # Agrupamento e renderização do histórico de contatos da planilha
│   ├── scriptbuilder.js         # Montagem dinâmica do roteiro de ligação e cálculos do simulador
│   ├── printsim.js              # Exportação visual da simulação de acordo em imagem PNG (Canvas)
│   ├── requests.js              # Formulários de pedidos ao setor (Parcelamento, Desconto, Reenvio)
│   ├── records.js               # Geração de linhas TSV e envio HTTP (POST) para planilhas interna/externa
│   ├── sheettest.js             # Teste somente leitura (dry-run) do script da planilha externa
│   ├── counters.js              # Contadores diários (clientes/ligações) e bolhas flutuantes fixadas
│   └── viewer.js                # Grade virtualizada para inspeção completa da planilha importada
├── docs/
│   ├── apps-script-externo.gs   # Código Google Apps Script (Web App) para gravação na planilha externa
│   ├── readme.md                # Manual de uso e instruções de execução local
│   ├── contexto t               # Documento legado de contexto técnico
│   └── plaintext.txt            # Referência textual de roteiros/mensagens
└── img/
    └── sheet.png                # Ícone/favicon da aplicação
```

---

## 3. Modelo de Dados (`js/state.js`)

O objeto global `state` centraliza o estado em memória da sessão:

```javascript
state = {
  clients: [],           // Array<Client> extraído pelo parser
  sheetRestored: false,  // Indica se a planilha foi restaurada do localStorage ao abrir
  importedSheets: [],    // Array<string> com os nomes das abas do último arquivo Excel importado
  sel: 0,                // Índice em state.clients do cliente ativo
  lastLines: [],         // Linhas brutas classificadas para o modal viewer.js
  lastCols: 0,           // Quantidade máxima de colunas detectadas
  ord: [],               // Índices de state.clients ordenados e filtrados na fila atual
  sortBy: 'sheet',       // Critério de ordenação ('sheet', 'sheetRev', 'oldest', 'valueDesc', etc.)
  workedMode: 'mixed',   // Tratamento de clientes trabalhados ('mixed', 'last', 'hide')
  navHistory: [],        // Pilha de índices visitados para navegação "Anterior"
  histOpen: false,       // Controle de expansão do histórico completo do cliente
  counted: {},           // Mapa { [client.key]: true } para evitar dupla contagem
  counterN: 0,           // Total de clientes trabalhados no dia
  callsN: 0,             // Total de ligações realizadas no dia
  pinned: { clients: false, calls: false },
  filters: { dateFrom: null, dateTo: null, list: [], listCol: 'name', listMode: 'remove' },
  filterHidden: new Set(),
  negotiation: { discMin: 20, discMax: 50, maxParcelas: 6 },
  sim: { key: null, discOn: false, discPct: 20, parcelas: 1, touched: false }
}
```

### Estrutura de `Client` (gerada por `js/parser.js`)
* `i`: Índice original na planilha.
* `key`: Chave única de agrupamento (CPF/CNPJ base, `cod:<id>` ou `nome:<RAZAO>`).
* `doc`, `name`, `social`, `code`, `group`, `phone`, `email`, `nm` (primeiro nome para saudação).
* `worked`: Booleano indicando se o cliente já foi atendido.
* `boletos`: Lista ordenada por vencimento (`{ k, venc, tipo, nota, titulo, juros, valor, include }`).
* `hist`: Histórico extraído de colunas `HISTORICO_*` (`{ n, date, ok, who, treat, obs }`).

---

## 4. Fluxos Principais e Regras de Negócio

### 4.1. Importação e Parsing (`importer.js` → `parser.js` → `app.js`)
1. Ao importar `.xlsx`/`.xlsm`/`.xls`, `importer.js` armazena todos os nomes de abas em `state.importedSheets` e na chave `rc-imported-sheets` do `localStorage`.
2. Se houver múltiplas abas com dados, abre `#sheetDlg` sugerindo a aba que contenha `NOMESOCIAL` ou `VENCIMENTO`.
3. A aba selecionada é convertida em TSV, inserida no `#paste` e processada por `parseSheetText()`.

### 4.2. Integração com Planilhas e Envio Automático (`app.js`, `records.js`, `sheettest.js`, `apps-script-externo.gs`)
* **Controle Hierárquico de Envio Automático:**
  * Chave Mestra (`#sheetsAutoSend` / `rc-sheets-auto`): Habilita ou desabilita globalmente o envio automático ao clicar em *"Gerar conteúdo das duas tabelas"*. Quando desligada, desabilita os controles individuais.
  * Chaves Individuais (`#sheetsAutoInternal` / `rc-sheets-auto-internal` e `#sheetsAutoExternal` / `rc-sheets-auto-external`): Ativas apenas quando a chave mestra está ligada, permitindo habilitar/pausar o envio automático separadamente para a **Planilha interna** ou **Planilha externa**.
  * Os botões manuais de envio na aba **Registro** (`#sendInternal` e `#sendExternal`) permanecem funcionais sempre que houver uma URL válida configurada.
* **Seleção/Digitação de Aba na Planilha Externa (`#externalSheetName` / `rc-external-sheet`):**
  * Campo híbrido (Combobox): exibe um dropdown com as abas de `state.importedSheets` quando uma planilha foi importada no projeto, mas também aceita digitação livre de texto (ex.: `"0712 - 1112"`) ou vazio (detecção automática da aba da semana no Apps Script).
  * O nome da aba (`aba`) é enviado tanto no `testExternalScript()` quanto no payload de `sendToSheet()`, e tratado em `findCurrentSheet_(ss, body.aba)` no `docs/apps-script-externo.gs`.
* **Snackbar de envio (regra de negócio):** os avisos de "Enviado/Falha/Sem resposta" das planilhas interna e externa aparecem **sempre**, no canto inferior esquerdo, mesmo que o operador já tenha trocado de cliente (`notify()` em `records.js` fica fora do guard `seq === target.seq`) e trazem o nome do cliente (`payloads.interno.empresa`). Só o texto de `#recordStatus` continua restrito ao cliente atual, para não sobrescrever o status do cliente novo.
* **Nota sobre IDs na aba Registro:** Em `index.html` e `records.js`, `#internalOutput` corresponde ao *Controle externo* (uma linha TSV por boleto) e `#externalOutput` corresponde ao *Controle interno* (uma linha TSV consolidada). Mantenha atenção a esse mapeamento ao editar `records.js`.

---

## 5. Chaves de Persistência (`localStorage`)

| Chave | Finalidade |
| :--- | :--- |
| `rc-tema` | Tema da interface (`'light'` ou `'dark'`) |
| `rc-agente` | Nome do atendente |
| `rc-ordem` / `rc-trabalhados` / `rc-pular-trabalhados` | Preferências de ordenação e fila |
| `rc-planilha` / `rc-manter-planilha` / `rc-planilha-origem` | Persistência opcional da planilha na sessão |
| `rc-imported-sheets` | JSON array com os nomes das abas da última planilha Excel importada |
| `rc-ocultar-colar` / `rc-zero-ddd` | Preferências visuais e de formatação de telefone |
| `rc-desc-min` / `rc-desc-max` / `rc-parcelas-max` | Regras configuráveis do simulador de negociação |
| `rc-sheets-url` / `rc-sheets-token` | Endpoint e token da planilha interna (Relatório) |
| `rc-external-url` / `rc-external-token` / `rc-external-sheet` | Endpoint, token e aba alvo da planilha externa |
| `rc-sheets-auto` | Chave mestra de envio automático (`'1'` ou `'0'`) |
| `rc-sheets-auto-internal` / `rc-sheets-auto-external` | Chaves individuais de envio automático por projeto (`'1'` ou `'0'`) |
| `rc-contador-on` / `rc-contador-n` / `rc-ligacoes-on` / `rc-ligacoes-n` / `rc-fixados` | Estado dos contadores diários e pins |

---

## 6. Guia Rápido de Manutenção (Qual arquivo abrir?)

* **Modal de integração, toggles, tooltips (`?`) ou combobox de abas:** `index.html`, `js/app.js`, `js/state.js`, `css/dialog.css`.
* **Envio automático/manual para planilhas ou payloads TSV:** `js/records.js`, `js/sheettest.js`, `docs/apps-script-externo.gs`.
* **Leitura de Excel/CSV e captura de abas:** `js/importer.js`.
* **Interpretação de linhas, CPF/CNPJ, boletos e histórico:** `js/parser.js` e `js/utils.js`.
* **Fila de clientes, ordenação e filtros:** `js/queue.js` e `js/viewer.js`.
* **Roteiro de ligação e simulador:** `js/scriptbuilder.js` e `js/printsim.js`.
