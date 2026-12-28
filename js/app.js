import { bindEvents, initDialogs } from './app-events.js';
import { setTab } from './client-renderer.js';
import { initCloudImport } from './cloudimport.js';
import { pickClient, onFiltersChanged } from './client-controller.js';
import { initCounters } from './counters.js';
import { initImporter } from './importer.js';
import { bindPreferenceEvents, initThemeAndCollapsibles, loadPreferences } from './preferences-controller.js';
import { initPrintSim } from './printSim.js';
import { initRecords } from './records.js';
import { initReturns } from './retorno.js';
import { initRequests } from './requests.js';
import { initSim } from './scriptBuilder.js';
import { initSimRequest } from './simrequest.js';
import { initSendLog } from './sendlog.js';
import { attachWelcome, failImport, importSheet, initialParse, restoreSavedSheet, startManualPaste } from './sheet-data.js';
import { initSheetsSync } from './sheet-sync-controller.js';
import { initSortControls } from './sort-controls.js';
import { initViewer } from './viewer.js';
import { initWelcome } from './welcome.js';

async function init() {
  initThemeAndCollapsibles();
  initDialogs();
  initSortControls();
  loadPreferences();
  const restored = await restoreSavedSheet();

  initSendLog();
  initRecords(() => setTab('registro'));
  initSheetsSync();
  initCloudImport();
  initRequests();
  initSim();
  initPrintSim();
  initSimRequest();
  initCounters();
  initViewer(onFiltersChanged, pickClient);

  let importer;
  attachWelcome(
    initWelcome({
      onFile: (f) => importer.importFile(f),
      onPaste: startManualPaste
    })
  );
  importer = initImporter(importSheet, failImport);

  bindEvents();
  bindPreferenceEvents();
  initialParse(restored);
  initReturns(pickClient);
}

init();
