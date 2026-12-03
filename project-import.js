// Importação de novos projetos. A leitura fica no navegador; só os dados confirmados são enviados.
const projectSheet = (() => {
  const headers = ['Processo', 'Objeto', 'Tipo de objeto', 'Fase', 'Etapa', 'Responsável', 'Data de início', 'Prazo', 'Regime jurídico', 'Observações', 'Referência PNCP', 'Área requisitante', 'Área técnica', 'Modalidade ou contratação direta'];
  const limit = 500;
  const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
  const processKey = value => norm(value).replace(/[^a-z0-9]/g, '');

  function cellValue(value) {
    if (value == null) return '';
    if (typeof value === 'object' && !(value instanceof Date)) {
      if ('formula' in value || 'sharedFormula' in value) throw Error('Fórmulas não são aceitas. Cole apenas os valores.');
      if (value.richText) return value.richText.map(part => part.text).join('');
      if (typeof value.text === 'string') return value.text;
      throw Error('Célula com valor não reconhecido.');
    }
    return value;
  }

  function dateValue(value) {
    if (value === '') return '';
    if (value instanceof Date) {
      if (!Number.isFinite(value.getTime())) throw Error('Data inválida.');
      value = value.toISOString().slice(0, 10);
    }
    if (typeof value !== 'string') throw Error('Use uma data do Excel ou DD/MM/AAAA.');
    const text = value.trim();
    if (!text) return '';
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
    const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : text;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0, 10) !== iso || Number(iso.slice(0, 4)) < 1900 || Number(iso.slice(0, 4)) > 2100) throw Error('Data inválida. Use DD/MM/AAAA, entre 1900 e 2100.');
    return iso;
  }

  function parse(workbook, existing, config) {
    const sheet = workbook.getWorksheet('Contratações');
    if (!sheet) throw Error('A aba Contratações não foi encontrada. Use a planilha padrão.');
    const columns = new Map();
    sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, col) => {
      const rawHeader = norm(cellValue(cell.value));
      const header = rawHeader === norm('Regime jurídico / modalidade') ? norm('Regime jurídico') : rawHeader;
      if (!header) return;
      if (columns.has(header)) throw Error('Cabeçalho repetido: ' + cell.text);
      if (!headers.some(item => norm(item) === header)) throw Error('Coluna não reconhecida: ' + cell.text + '. Use a planilha padrão.');
      columns.set(header, col);
    });
    for (const name of ['Processo', 'Objeto']) if (!columns.has(norm(name))) throw Error('Coluna obrigatória ausente: ' + name);
    const knownColumns = new Set(columns.values());
    const rows = [];
    sheet.eachRow({ includeEmpty: false }, (row, line) => {
      if (line === 1) return;
      let nonempty = false;
      row.eachCell({ includeEmpty: false }, cell => { if (cell.value != null && cell.value !== '') nonempty = true; });
      if (!nonempty) return;
      if (rows.length >= limit) throw Error('O limite é de 500 contratações por arquivo. Divida a planilha.');
      const result = { line, errors: [], project: null, number: '', name: '' };
      const get = (name, max = 1000) => {
        const col = columns.get(norm(name));
        const value = col ? cellValue(row.getCell(col).value) : '';
        if (name === 'Data de início' || name === 'Prazo') return dateValue(value);
        if (typeof value !== 'string') throw Error(name + ': formate a célula como texto e confira o conteúdo.');
        const text = value.trim();
        if (text.length > max) throw Error(name + ': limite de ' + max + ' caracteres.');
        return text;
      };
      try {
        row.eachCell({ includeEmpty: false }, (cell, col) => {
          if (!knownColumns.has(col)) throw Error('Há dados em uma coluna sem cabeçalho reconhecido.');
          cellValue(cell.value);
        });
        result.number = get('Processo', 150);
        result.name = get('Objeto', 2000);
        if (!processKey(result.number) || !result.name) throw Error('Preencha Processo e Objeto.');
        const kindText = get('Tipo de objeto');
        const kind = kindText ? ['Serviços', 'Bens', 'Obras', 'Outros'].find(item => norm(item) === norm(kindText)) : 'Serviços';
        if (!kind) throw Error('Tipo de objeto inválido. Use Serviços, Bens, Obras ou Outros.');
        const phaseText = get('Fase');
        let phase = phaseText ? config.phases.findIndex(item => norm(item) === norm(phaseText)) : 0;
        if (phase < 0) throw Error('Fase inválida. Use uma opção da planilha padrão.');
        const stageText = get('Etapa');
        const stage = stageText ? config.stages.find(item => norm(item.nome) === norm(stageText)) : null;
        if (stageText && !stage) throw Error('Etapa inválida. Use uma opção da planilha padrão.');
        if (stage && phaseText && stage.fase !== phase) throw Error('A etapa não pertence à fase informada. Confira Fase e Etapa.');
        if (stage) phase = stage.fase;
        const start = get('Data de início'), deadline = get('Prazo');
        if (start && deadline && start > deadline) throw Error('O prazo não pode ser anterior à data de início.');
        const reference = get('Referência PNCP', 500);
        const pncp = reference ? config.pncpParse(reference) : null;
        if (reference && !pncp) throw Error('Referência PNCP inválida. Use o link da contratação ou o número de controle.');
        const rawMode=get('Modalidade ou contratação direta');
        const modalidade=(config.modalidades||[]).find(v=>norm(v)===norm(rawMode))||'';
        if(rawMode&&!modalidade)throw Error('Modalidade ou contratação direta inválida. Use a lista do modelo.');
        result.project = {
          modalidade,
          name: result.name, number: result.number, kind, phase,
          etapa: stage?.key || config.defaultStage[phase],
          start, deadline, responsible: get('Responsável', 200),
          regime: get('Regime jurídico', 300) || 'Lei 14.133/2021',
          areaRequisitante: get('Área requisitante'), areaTecnica: get('Área técnica'),
          notes: get('Observações', 10000),
          status: config.tasks.map(list => list.map(() => 'todo')),
          quotes: [], history: [], ...(pncp ? { pncp } : {})
        };
      } catch (error) { result.errors.push(error.message); }
      rows.push(result);
    });
    if (!rows.length) throw Error('A aba Contratações está vazia. Preencha ao menos uma linha.');
    const counts = new Map();
    for (const row of rows) if (row.number) counts.set(processKey(row.number), (counts.get(processKey(row.number)) || 0) + 1);
    const keys = new Set(existing.map(p => processKey(p.number)).filter(Boolean));
    for (const row of rows) {
      const key = processKey(row.number);
      if (key && counts.get(key) > 1) row.errors.push('Processo repetido nesta planilha. Mantenha apenas uma linha.');
      if (key && keys.has(key)) row.errors.push('Processo já cadastrado. O projeto existente será preservado.');
    }
    return rows;
  }

  // Limita o tamanho declarado do conteúdo ZIP antes de descompactar o XLSX.
  function checkArchive(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 22 || view.getUint32(0, true) !== 0x04034b50) throw Error('Arquivo XLSX inválido ou protegido por senha.');
    let end = -1;
    for (let i = view.byteLength - 22; i >= Math.max(0, view.byteLength - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === view.byteLength) { end = i; break; }
    }
    if (end < 0) throw Error('Arquivo XLSX inválido.');
    const entries = view.getUint16(end + 10, true);
    let offset = view.getUint32(end + 16, true), size = 0;
    if (entries > 1000 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw Error('Planilha muito complexa. Use a planilha padrão.');
    for (let i = 0; i < entries; i++) {
      if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw Error('Arquivo XLSX inválido.');
      size += view.getUint32(offset + 24, true);
      if (size > 25 * 1024 * 1024) throw Error('Conteúdo da planilha superior a 25 MB. Divida o arquivo.');
      offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    }
    if (offset !== end) throw Error('Formato XLSX não compatível. Salve uma cópia no modelo padrão.');
  }

  function template(Excel, config) {
    const workbook = new Excel.Workbook();
    workbook.creator = 'Gestão de Contratações Públicas';
    const sheet = workbook.addWorksheet('Contratações', { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = headers.map((header, i) => ({ header, width: [28, 60, 22, 25, 34, 28, 20, 20, 38, 60, 48, 36, 36, 38][i] }));
    sheet.autoFilter = 'A1:N501';
    const options = workbook.addWorksheet('Opções');
    options.addRow(['Tipo de objeto', 'Fase', 'Etapa', 'Fase da etapa']);
    config.stages.forEach((stage, i) => options.addRow([['Serviços', 'Bens', 'Obras', 'Outros'][i] || '', config.phases[i] || '', stage.nome, config.phases[stage.fase]]));
    const modes=config.modalidades||[];
    options.getCell('E1').value='Modalidade ou contratação direta';
    modes.forEach((v,i)=>options.getCell('E'+(i+2)).value=v);
    options.columns.forEach(col => { col.width = 36; });
    const lists = [['C', 'A', 5], ['D', 'B', config.phases.length + 1], ['E', 'C', config.stages.length + 1]];
    if(modes.length)lists.push(['N','E',modes.length+1]);
    for (let row = 2; row <= 501; row++) {
      for (let col = 1; col <= headers.length; col++) {
        const cell = sheet.getCell(row, col);
        cell.numFmt = col === 7 || col === 8 ? 'dd/mm/yyyy' : '@';
        cell.font = { name: 'Arial', size: 11, color: { argb: 'FF1B3326' } };
        cell.alignment = { vertical: 'top', wrapText: true };
      }
      for (const [col, source, last] of lists) sheet.getCell(col + row).dataValidation = {
        type: 'list', allowBlank: true, formulae: [`'Opções'!$${source}$2:$${source}$${last}`],
        showErrorMessage: true, errorTitle: 'Opção inválida', error: 'Selecione uma opção da lista.'
      };
    }
    const guide = workbook.addWorksheet('Instruções');
    guide.columns = [{ width: 30 }, { width: 110 }];
    guide.addRows([
      ['Importar contratações', 'Modelo para cadastro de novos projetos. Uma linha por contratação.'],
      ['Como preencher', 'Preencha a aba Contratações a partir da linha 2. Preserve os cabeçalhos. Máximo de 500 linhas e arquivo de 5 MB.'],
      ['Campos obrigatórios', 'Processo e Objeto. O número do processo deve ser texto, preservando todos os zeros.'],
      ['Campos opcionais', 'Tipo de objeto: Serviços quando vazio. Fase: Planejamento quando vazia, ou a fase da Etapa informada. Regime jurídico: Lei 14.133/2021 quando vazio.'],
      ['Fase e etapa', 'Use as listas. A aba Opções mostra a qual fase cada etapa pertence. Quando informar ambas, elas devem ser compatíveis.'],
      ['Datas', 'Use datas do Excel ou texto DD/MM/AAAA. O prazo deve ser igual ou posterior à data de início.'],
      ['Referência PNCP', 'Opcional. Informe o link da contratação ou o número de controle. O vínculo será salvo; consulte Atualizar do PNCP na ficha para trazer os dados publicados.'],
      ['Modalidade ou contratação direta', 'Use a nova lista para a modalidade, dispensa ou inexigibilidade. Informe a legislação no campo Regime jurídico. Modelos anteriores continuam aceitos.'],
      ['Áreas', 'Informe, se disponíveis, a área requisitante e a área técnica de cada projeto.'],
      ['Duplicidades', 'Processos repetidos na planilha ou já cadastrados serão sinalizados e não serão importados. Projetos existentes não são substituídos.'],
      ['Prévia e confirmação', 'Escolha o arquivo no aplicativo, confira a prévia e confirme o cadastro das linhas válidas. As linhas com erro precisam ser corrigidas e reenviadas.'],
      ['Tarefas e documentos', 'Todas as tarefas iniciam pendentes. A planilha não importa itens, cotações, arquivos ou conclusões de tarefas.'],
      ['Valores das células', 'Cole apenas valores. Fórmulas não são aceitas. A leitura é feita no navegador; o arquivo não é enviado como anexo.'],
      ['Exemplo fictício', 'Copie os valores abaixo para Contratações apenas se quiser realizar um teste. O exemplo não é importado automaticamente.'],
      ['Processo', 'SEI-000001/2026'], ['Objeto', 'Aquisição de materiais de escritório'], ['Tipo de objeto', 'Bens'],
      ['Fase', 'Planejamento'], ['Etapa', 'ETP'], ['Data de início', '02/12/2026'], ['Prazo', '18/12/2026']
    ]);
    for (const tab of [sheet, options, guide]) {
      tab.getRow(1).font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      tab.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14432A' } };
      tab.getRow(1).height = 34;
      tab.getRow(1).alignment = { vertical: 'middle', wrapText: true };
      if (tab !== sheet) tab.eachRow((row, index) => {
        if (index === 1) return;
        row.font = { name: 'Arial', size: 11 };
        row.alignment = { vertical: 'top', wrapText: true };
        row.height = tab === guide ? 48 : 30;
      });
    }
    return workbook;
  }
  return { headers, limit, norm, processKey, cellValue, dateValue, parse, checkArchive, template };
})();

let sheetImport = null, sheetBusy = false, sheetRead = 0;
const sheetConfig = () => ({ phases, stages, tasks, defaultStage, pncpParse, modalidades:typeof mapaContratacao==='undefined'?[]:mapaContratacao.modalidades });

async function downloadProjectTemplate(button) {
  button.disabled = true;
  $('sheetstatus').textContent = 'Preparando a planilha padrão…';
  try {
    const workbook = projectSheet.template(await loadExcel(), sheetConfig());
    const buffer = await workbook.xlsx.writeBuffer();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    link.download = 'modelo-contratacoes.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    $('sheetstatus').textContent = 'Modelo preparado. Preencha a aba Contratações e selecione o arquivo abaixo.';
  } catch (error) { $('sheetstatus').textContent = 'Não foi possível gerar o modelo: ' + error.message; }
  finally { button.disabled = false; }
}

function resetProjectImport() {
  if (sheetBusy || sheetImport?.uncertain) return;
  sheetRead++;
  sheetImport = null;
  $('sheetfile').value = '';
  $('sheetpreview').replaceChildren();
  $('sheetpreview').hidden = true;
  $('sheetstatus').textContent = '';
}

function renderSheetPreview() {
  const state = sheetImport;
  const el = $('sheetpreview');
  if (!state) return;
  const valid = state.rows.filter(row => !row.errors.length && !row.saved);
  const saved = state.rows.filter(row => row.saved).length;
  const errors = state.rows.filter(row => row.errors.length).length;
  el.hidden = false;
  el.innerHTML = `<h3>Confira a importação</h3><p>${state.rows.length} linha(s): ${valid.length} válida(s), ${errors} com pendências e ${saved} cadastrada(s).</p><p>Somente as linhas válidas serão cadastradas. Confira os dados de cada linha. Todos os checklists iniciarão pendentes.</p><div class="scroll sheettable" tabindex="0" aria-label="Prévia das contratações"><table><thead><tr><th scope="col">Linha</th><th scope="col">Processo</th><th scope="col">Objeto</th><th scope="col">Tipo / fase / etapa</th><th scope="col">Responsável / datas</th><th scope="col">Demais dados</th><th scope="col">Resultado</th></tr></thead><tbody>${state.rows.map(row => {
    const p = row.project;
    return `<tr><td>${row.line}</td><td>${esc(row.number)}</td><td>${esc(row.name)}</td><td>${p ? `${esc(p.kind)}<br>${esc(phases[p.phase])}<br>${esc(stages.find(stage => stage.key === p.etapa)?.nome)}` : ''}</td><td>${p ? `${esc(p.responsible || 'Sem responsável')}<br>Início: ${esc(p.start || 'não informado')}<br>Prazo: ${esc(p.deadline || 'não informado')}` : ''}</td><td>${p ? `<details><summary>Ver dados</summary><p>Área requisitante: ${esc(p.areaRequisitante || "A definir")}</p><p>Área técnica: ${esc(p.areaTecnica || "A definir")}</p><p>Modalidade ou contratação direta: ${esc(p.modalidade||"A definir")}</p><p>Regime: ${esc(p.regime)}</p><p>Observações: ${esc(p.notes || 'não informadas')}</p><p>PNCP: ${esc(p.pncp ? pncpLink(p.pncp) : 'não informado')}</p></details>` : ''}</td><td class="${row.errors.length ? 'sheeterror' : 'sheetvalid'}">${row.saved ? 'Cadastrado' : row.errors.length ? esc(row.errors.join(' ')) : 'Pronto para cadastrar'}</td></tr>`;
  }).join('')}</tbody></table></div><div class="row sheetactions"><button id="sheetconfirm" type="button" onclick="confirmProjectImport()" ${!valid.length && !state.uncertain ? 'disabled' : ''}>${state.uncertain ? 'Verificar salvamento' : `Cadastrar ${valid.length} contratação(ões) válida(s)`}</button><button id="sheetcancel" type="button" class="secondary" onclick="resetProjectImport()" ${state.uncertain ? 'disabled' : ''}>Limpar prévia</button></div>`;
}

async function readProjectSheet(input) {
  if (sheetBusy || sheetImport?.uncertain) return;
  const file = input.files[0], uid = user?.id, run = ++sheetRead;
  sheetImport = null;
  $('sheetpreview').hidden = true;
  $('sheetpreview').replaceChildren();
  if (!file || !uid) return;
  $('sheetstatus').textContent = 'Lendo e validando a planilha…';
  try {
    if (!/\.xlsx$/i.test(file.name) || !file.size || file.size > 5 * 1024 * 1024) throw Error('Selecione um arquivo .xlsx de até 5 MB.');
    const buffer = await file.arrayBuffer();
    projectSheet.checkArchive(buffer);
    const Excel = await loadExcel(), workbook = new Excel.Workbook();
    await workbook.xlsx.load(buffer, { ignoreNodes: ['mergeCells', 'drawing', 'picture', 'dataValidations', 'conditionalFormatting'] });
    if (run !== sheetRead || user?.id !== uid) return;
    const rows = projectSheet.parse(workbook, projects, sheetConfig());
    sheetImport = { uid, file: file.name, rows, uncertain: false };
    renderSheetPreview();
    $('sheetstatus').textContent = 'Leitura concluída. Nenhum registro foi enviado. Confira a prévia antes de cadastrar.';
  } catch (error) {
    if (run === sheetRead && user?.id === uid) $('sheetstatus').textContent = 'Não foi possível ler a planilha: ' + error.message;
  }
}

function acceptSheetRows(state, data) {
  const confirmed = new Map(data.map(row => [row.id, row]));
  for (const row of state.rows) {
    const stored = row.project?.id && confirmed.get(row.project.id);
    if (!stored || row.saved) continue;
    row.saved = true;
    versions[stored.id] = stored.modified;
    if (user?.id === state.uid && !projects.some(p => p.id === stored.id)) projects.push({ ...stored.data, id: stored.id });
  }
}

async function confirmProjectImport() {
  const state = sheetImport, uid = user?.id;
  if (sheetBusy || !state || !uid || uid !== state.uid) return;
  sheetBusy = true;
  $('sheetfile').disabled = true;
  $('sheetconfirm').disabled = true;
  $('sheetcancel').disabled = true;
  pending++;
  let sent = false;
  try {
    // Serializa com os salvamentos já em andamento e respeita suas falhas.
    await queue;
    if (failed) throw Error('Resolva a falha de salvamento dos projetos antes de importar.');
    if (user?.id !== uid) return;
    $('sheetstatus').textContent = 'Conferindo processos já cadastrados…';
    // Consulta apenas processos e IDs, com paginação; não depende da lista local estar atualizada.
    const existing = [];
    for (let offset = 0; ; offset += 500) {
      const result = await client.from('projects').select('id,process').eq('owner', uid).order('id').range(offset, offset + 499);
      if (result.error) throw result.error;
      existing.push(...result.data);
      if (result.data.length < 500) break;
    }
    if (user?.id !== uid) return;
    if (state.uncertain) {
      const ids = state.rows.filter(row => row.project?.id && !row.saved).map(row => row.project.id);
      const result = await client.from('projects').select('id,data,modified').eq('owner', uid).in('id', ids);
      if (result.error) throw result.error;
      acceptSheetRows(state, result.data);
      state.uncertain = false;
      $('sheetstatus').textContent = 'Verificação concluída. Confira o resultado abaixo antes de tentar novamente.';
      return;
    }
    const keys = new Set(existing.map(row => projectSheet.processKey(row.process)).filter(Boolean));
    for (const row of state.rows) if (!row.saved && !row.errors.length && keys.has(projectSheet.processKey(row.number))) row.errors.push('Processo já cadastrado. O projeto existente foi preservado.');
    const valid = state.rows.filter(row => !row.errors.length && !row.saved);
    if (!valid.length) {
      $('sheetstatus').textContent = 'Nenhuma linha nova válida para cadastrar. Confira as pendências abaixo.';
      return;
    }
    const now = new Date().toISOString();
    const payload = valid.map(row => {
      const p = row.project;
      // IDs são mantidos em qualquer nova tentativa para impedir duplicação após perda de conexão.
      p.id ||= crypto.randomUUID();
      if (!p.history.length) p.history.push(now + ' • Cadastrado por planilha: ' + state.file + ', linha ' + row.line);
      return { id: p.id, owner: uid, title: p.name, process: p.number, category: p.kind, phase: phases[p.phase], progress: 0, deadline: p.deadline || null, data: p, modified: now };
    });
    $('sheetstatus').textContent = 'Cadastrando ' + valid.length + ' contratação(ões)…';
    $('sync').textContent = 'Salvando importação…';
    sent = true;
    const result = await client.from('projects').insert(payload).select('id,data,modified');
    if (result.error) throw result.error;
    acceptSheetRows(state, result.data || []);
    if (valid.some(row => !row.saved)) throw Error('O servidor não confirmou todos os registros.');
    $('sheetstatus').textContent = valid.length + ' contratação(ões) cadastrada(s) e confirmada(s). ' + state.rows.filter(row => row.errors.length).length + ' linha(s) com pendências não foram cadastradas.';
    $('sync').textContent = 'Salvo na nuvem';
  } catch (error) {
    if (sent) state.uncertain = true;
    if (user?.id === uid) {
      $('sheetstatus').textContent = (state.uncertain ? 'Não foi possível confirmar o salvamento. Clique em Verificar salvamento antes de reenviar. ' : 'Importação não realizada. ') + error.message;
      if (state.uncertain) $('sync').textContent = 'Importação aguardando verificação';
    }
  } finally {
    pending--;
    sheetBusy = false;
    if (user?.id === uid && sheetImport === state) {
      $('sheetfile').disabled = state.uncertain;
      if (!pending && !failed && !state.uncertain) $('sync').textContent = 'Salvo na nuvem';
      render();
      renderSheetPreview();
    }
  }
}

// Descarta prévias ao trocar de conta; impede sair enquanto há uma gravação sem confirmação.
if (typeof window !== 'undefined' && typeof logout === 'function') {
  window.addEventListener('beforeunload', event => {
    if (sheetImport?.uncertain) { event.preventDefault(); event.returnValue = ''; }
  });
  const previousLogout = logout;
  logout = async function(...args) {
    if (sheetBusy || sheetImport?.uncertain) {
      $('sheetstatus').textContent = 'Conclua ou verifique o salvamento da importação antes de sair.';
      return;
    }
    resetProjectImport();
    await previousLogout(...args);
  };
}

if (typeof module !== 'undefined') module.exports = projectSheet;
