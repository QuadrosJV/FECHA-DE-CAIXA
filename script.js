document.addEventListener('DOMContentLoaded', () => {
    // --- DADOS E CONFIGURAÇÃO ---
    const STORES = {
        'torres': [
            { id: 1, name: 'William' }, { id: 2, name: 'Joao Vitor' },
            { id: 7, name: 'Silvinha' },
            { id: 9, name: 'Samara' }, { id: 12, name: 'Elizabeth' },
            { id: 21, name: 'Natanael' }, { id: 8, name: 'Outro' }
        ],
        'tres-cachoeiras': [
            { id: 13, name: 'Luane' }, { id: 14, name: 'Rarisol' },
            { id: 15, name: 'Bianca' }, { id: 8, name: 'Outro' }
        ],
        'arroio-do-sal': [
            { id: 16, name: 'Carol' }, { id: 17, name: 'Adriana' },
            { id: 18, name: 'Igor' }, { id: 19, name: 'Luciana' },
            { id: 20, name: 'Karolayne' }, { id: 8, name: 'Outro' }
        ]
    };

    const tablesConfig = [
        { id: 'dinheiro', title: 'Dinheiro' },
        { id: 'fiado', title: 'Fiado', hasReason: true },
        { id: 'sangria-despesa', title: 'Sangria Despesa(s)', hasReason: true },
        { id: 'sangria-retirada', title: 'Sangria Retirada(s)', hasReason: true },
        { id: 'carne', title: 'Carnê' },
        { id: 'credito-tef', title: 'Crédito TEF' },
        { id: 'debito-tef', title: 'Débito TEF' },
        { id: 'debito-cr', title: 'Débito (CR)' },
        { id: 'cartoes-debito', title: 'Cartões Débito' },
        { id: 'cartoes-credito', title: 'Cartões Crédito' },
        { id: 'simpto-cepemto', title: 'Simpto / Cepemto' },
        { id: 'vales', title: 'Vale Escolas/Presentes' },
        { id: 'pix', title: 'Pix' },
        { id: 'pix-tef', title: 'Pix TEF' },
        { id: 'pix-cr', title: 'Pix (CR)' },
        { id: 'cartao-clip', title: 'Cartão Clip' },
        { id: 'pgt-cartao-clip', title: 'PGT Cartão Clip' },
        { id: 'cheque', title: 'Cheque' },
        { id: 'ccc', title: 'CCC' },
        { id: 'vale-cultura', title: 'Vale Cultura' },
    ];

    // --- OPERADORES CADASTRADOS PELO USUÁRIO ---
    const OPERATORS_KEY = 'customOperators';
    const OPERATOR_PASSWORD = 'Clip';
    // IDs novos começam em 1000 para nunca reaproveitar o histórico de outro operador
    const FIRST_CUSTOM_ID = 1000;

    const readCustomOperators = () => {
        try {
            return JSON.parse(localStorage.getItem(OPERATORS_KEY)) || {};
        } catch {
            return {};
        }
    };

    // "Outro" continua sempre no final da lista
    const insertOperator = (storeId, user) => {
        const list = STORES[storeId];
        const otherIndex = list.findIndex(u => u.name === 'Outro');
        list.splice(otherIndex === -1 ? list.length : otherIndex, 0, user);
    };

    Object.entries(readCustomOperators()).forEach(([storeId, users]) => {
        if (STORES[storeId]) users.forEach(user => insertOperator(storeId, user));
    });

    // --- ESTADO DA APLICAÇÃO ---
    let currentUser = null;
    let currentStore = null;
    let currentStoreName = '';
    let currentDate = '';

    // --- ELEMENTOS DO DOM ---
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app');
    const loginForm = document.getElementById('login-form');
    const storeSelect = document.getElementById('store-name');
    const cashierSelect = document.getElementById('cashier-name');
    const passwordInput = document.getElementById('password');
    const loginDateInput = document.getElementById('current-date');
    const loginError = document.getElementById('login-error');
    const displayCashierName = document.getElementById('display-cashier-name');
    const displayStoreName = document.getElementById('display-store-name');
    const headerDateInput = document.getElementById('header-date');
    const grandTotalEl = document.getElementById('grand-total');
    const reportTotalInput = document.getElementById('report-total');
    const differenceTotalEl = document.getElementById('difference-total');
    const clearAllBtn = document.getElementById('clear-all-btn');
    const pdfBtn = document.getElementById('pdf-btn');
    const mainContent = document.getElementById('main-content');
    const importBtn = document.getElementById('import-btn');
    const importInput = document.getElementById('import-input');

    // --- FUNÇÕES ---
    const formatCurrency = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

    const createTableCard = (config) => {
        const container = document.getElementById(`card-${config.id}`);
        const reasonInputHTML = config.hasReason
            ? `<input type="text" placeholder="Motivo" class="new-reason-input w-full bg-slate-700 border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm" data-table="${config.id}">`
            : '';

        container.innerHTML = `
            <div class="flex justify-between items-center mb-3">
                <h2 class="text-lg font-bold text-white print-text-black">${config.title}</h2>
                <button class="clear-table-btn text-xs bg-slate-600 hover:bg-slate-700 text-slate-300 font-semibold py-1 px-2 rounded-md transition-colors no-print" data-table="${config.id}">Limpar</button>
            </div>
            <div class="flex flex-col gap-2 mb-3 no-print">
                <div class="flex gap-2">
                    <input type="number" placeholder="0,00" step="0.01" class="no-spinner new-value-input w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500" data-table="${config.id}">
                    <button class="add-value-btn bg-red-600 hover:bg-red-700 text-white font-bold px-4 rounded-lg transition-colors" data-table="${config.id}">Add</button>
                </div>
                ${reasonInputHTML}
            </div>
            <div id="list-${config.id}" class="value-list bg-slate-900/50 max-h-48 overflow-y-auto p-2 rounded-lg border border-slate-700 space-y-1">
                </div>
            <hr class="border-slate-700 my-3">
            <div class="space-y-3">
                 <div class="flex justify-between items-center">
                    <span class="font-semibold print-text-black">Total</span>
                    <span id="total-${config.id}" class="text-lg font-bold text-yellow-400 print-text-black">R$ 0,00</span>
                </div>
                <div class="no-print">
                    <label for="report-${config.id}" class="text-xs text-slate-400">Total Relatório Sistema</label>
                    <input type="number" id="report-${config.id}" placeholder="0,00" step="0.01" class="no-spinner report-input w-full bg-slate-700 border-slate-600 rounded-md px-2 py-1 text-white text-sm focus:outline-none focus:ring-1 focus:ring-red-500" data-table="${config.id}">
                </div>
                <div id="diff-${config.id}" class="diff-box text-sm font-semibold p-2 rounded-md text-center no-print">--</div>
            </div>
        `;
    };

     const calculateTableDifference = (tableId) => {
        const totalEl = document.getElementById(`total-${tableId}`);
        const reportInput = document.getElementById(`report-${tableId}`);
        const diffBox = document.getElementById(`diff-${tableId}`);

        const tableTotal = parseFloat(totalEl.textContent.replace('R$', '').replace(/\./g, '').replace(',', '.')) || 0;
        const reportTotal = parseFloat(reportInput.value) || 0;
        const difference = tableTotal - reportTotal;

        diffBox.classList.remove('bg-green-900/50', 'text-green-300', 'bg-red-900/50', 'text-red-300', 'bg-yellow-900/50', 'text-yellow-300');

        if (tableTotal === 0 && reportTotal === 0) {
            diffBox.textContent = '--';
            return;
        }

        if (difference === 0) {
            diffBox.textContent = 'Valores Batem';
            diffBox.classList.add('bg-green-900/50', 'text-green-300');
        } else {
            diffBox.textContent = `Diferença: ${formatCurrency(difference)}`;
            if (difference < 0) {
                diffBox.classList.add('bg-red-900/50', 'text-red-300');
            } else {
                diffBox.classList.add('bg-yellow-900/50', 'text-yellow-300');
            }
        }
    };
    
    const calculateSubtotal = (tableId) => {
        const valueElements = document.querySelectorAll(`#list-${tableId} .value-item`);
        let total = 0;
        valueElements.forEach(item => {
            total += parseFloat(item.dataset.value) || 0;
        });
        document.getElementById(`total-${tableId}`).textContent = formatCurrency(total);
        calculateTableDifference(tableId);
        calculateGrandTotal();
    };

    const calculateGrandTotal = () => {
        let grandTotal = 0;
        tablesConfig.forEach(table => {
            const totalText = document.getElementById(`total-${table.id}`).textContent;
            const totalValue = parseFloat(totalText.replace('R$', '').replace(/\./g, '').replace(',', '.')) || 0;
            grandTotal += totalValue;
        });
        grandTotalEl.textContent = formatCurrency(grandTotal);
        calculateFinalDifference();
    };
    
    const calculateFinalDifference = () => {
        const grandTotalText = grandTotalEl.textContent;
        const grandTotal = parseFloat(grandTotalText.replace('R$', '').replace(/\./g, '').replace(',', '.')) || 0;
        const reportTotal = parseFloat(reportTotalInput.value) || 0;
        const difference = grandTotal - reportTotal;
        const diffSpan = differenceTotalEl.querySelector('span');
        
        differenceTotalEl.classList.remove('bg-green-500', 'bg-red-500', 'bg-yellow-500', 'text-white');

        if (grandTotal === 0 && reportTotal === 0 && reportTotalInput.value === '') {
             diffSpan.textContent = '--';
             return;
        }
        diffSpan.textContent = formatCurrency(difference);

        if (difference === 0) {
            differenceTotalEl.classList.add('bg-green-500', 'text-white');
            diffSpan.innerHTML += '<br><span class="text-sm font-normal">Caixa Correto</span>';
        } else if (difference < 0) {
            differenceTotalEl.classList.add('bg-red-500', 'text-white');
            diffSpan.innerHTML += '<br><span class="text-sm font-normal">Está faltando</span>';
        } else {
            differenceTotalEl.classList.add('bg-yellow-500', 'text-white');
             diffSpan.innerHTML += '<br><span class="text-sm font-normal">Está sobrando</span>';
        }
    };
    
    // --- FUNÇÕES DE DADOS (localStorage) ---
    const saveData = () => {
        if (!currentUser || !currentDate) return;

        const dataToSave = {
            reportTotal: reportTotalInput.value,
            tables: {}
        };

        tablesConfig.forEach(table => {
            const valueElements = document.querySelectorAll(`#list-${table.id} .value-item`);
            const reportInput = document.getElementById(`report-${table.id}`);
            dataToSave.tables[table.id] = {
                values: [],
                report: reportInput.value
            };
            valueElements.forEach(item => {
                const itemData = { value: parseFloat(item.dataset.value) };
                if (item.dataset.reason) {
                    itemData.reason = item.dataset.reason;
                }
                if (item.dataset.imported) {
                    itemData.imported = true;
                }
                dataToSave.tables[table.id].values.push(itemData);
            });
        });

        // Adicionada identificação por loja também para evitar conflitos de cache
        const key = `cashClosing_${currentStore}_${currentUser.id}_${currentDate}`;
        localStorage.setItem(key, JSON.stringify(dataToSave));
    };

    const loadData = () => {
        clearAllTables(false); 
        if (!currentUser || !currentDate || !currentStore) return;

        const key = `cashClosing_${currentStore}_${currentUser.id}_${currentDate}`;
        const savedData = localStorage.getItem(key);

        if (savedData) {
            const data = JSON.parse(savedData);
            reportTotalInput.value = data.reportTotal || '';
            
            tablesConfig.forEach(table => {
                if (data.tables[table.id]) {
                    const list = document.getElementById(`list-${table.id}`);
                    const reportInput = document.getElementById(`report-${table.id}`);
                    reportInput.value = data.tables[table.id].report || '';
                    data.tables[table.id].values.forEach(valueData => {
                        renderValueItem(list, valueData);
                    });
                    // Fechamentos importados antes de o campo ser preenchido pela importação
                    const imported = data.tables[table.id].values.filter(v => v.imported);
                    if (imported.length && !reportInput.value) {
                        reportInput.value = imported.reduce((sum, v) => sum + v.value, 0).toFixed(2);
                    }
                }
            });
        }
        tablesConfig.forEach(table => calculateSubtotal(table.id));
    };

    const renderValueItem = (list, valueData) => {
        const value = typeof valueData === 'object' ? valueData.value : valueData;
        const reason = typeof valueData === 'object' ? valueData.reason : null;

        const listItem = document.createElement('div');
        listItem.className = 'value-item flex justify-between items-center bg-slate-700/50 p-2 rounded-md print-text-black';
        listItem.dataset.value = value;
        if(reason) listItem.dataset.reason = reason;
        if(valueData.imported) listItem.dataset.imported = 'true';

        const valueHTML = reason 
            ? `<div class="flex flex-col text-left"><span class="font-semibold">${formatCurrency(value)}</span><span class="text-xs text-slate-400">${reason}</span></div>`
            : `<span>${formatCurrency(value)}</span>`;

        listItem.innerHTML = `
            ${valueHTML}
            <button class="remove-value-btn text-xl text-red-500 hover:text-red-400 no-print leading-none">&times;</button>
        `;
        list.appendChild(listItem);
        list.scrollTop = list.scrollHeight;
    }

    // --- FUNÇÕES DE INTERAÇÃO ---
    const clearTable = (tableId) => {
        document.getElementById(`list-${tableId}`).innerHTML = '';
        document.getElementById(`report-${tableId}`).value = '';
        const reasonInput = document.querySelector(`.new-reason-input[data-table="${tableId}"]`);
        if (reasonInput) reasonInput.value = '';
        calculateSubtotal(tableId);
        saveData();
    };

    const clearAllTables = (shouldSave = true) => {
        document.querySelectorAll('.value-list').forEach(list => list.innerHTML = '');
        document.querySelectorAll('.report-input').forEach(input => input.value = '');
        document.querySelectorAll('.new-reason-input').forEach(input => input.value = '');
        reportTotalInput.value = '';
        tablesConfig.forEach(table => calculateSubtotal(table.id));

        if (shouldSave && currentUser && currentDate && currentStore) {
            const key = `cashClosing_${currentStore}_${currentUser.id}_${currentDate}`;
            localStorage.removeItem(key);
        }
    };
    
    const generatePDF = () => {
        const operatorName = currentUser.name;
        const reportDate = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(currentDate));
        const grandTotal = grandTotalEl.textContent;
        const reportTotalValue = parseFloat(reportTotalInput.value) || 0;
        const reportTotal = formatCurrency(reportTotalValue);
        const differenceEl = differenceTotalEl.querySelector('span');
        const differenceText = differenceEl.childNodes[0].nodeValue || '';
        const differenceStatus = differenceEl.querySelector('span')?.textContent || "Caixa Correto";

        let tableSummaryHTML = '';
        tablesConfig.forEach(table => {
            const totalText = document.getElementById(`total-${table.id}`).textContent;
            const totalValue = parseFloat(totalText.replace(/[R$\s.,]/g, '')) / 100;
            
            const tableReportInput = document.getElementById(`report-${table.id}`);
            const tableReportValue = parseFloat(tableReportInput.value) || 0;
            const tableReportText = formatCurrency(tableReportValue);

            if (totalValue > 0 || tableReportValue > 0) {
                tableSummaryHTML += `
                    <tr style="border-bottom: 1px solid #eee;">
                        <td style="padding: 8px;">${table.title}</td>
                        <td style="padding: 8px; text-align: right;">${totalText}</td>
                        <td style="padding: 8px; text-align: right;">${tableReportText}</td>
                    </tr>
                `;
                
                if (table.hasReason) {
                    const valueElements = document.querySelectorAll(`#list-${table.id} .value-item`);
                    let hasReasons = false;
                    let reasonsHTML = '<table style="width: 95%; margin-left: 5%; margin-top: 4px; font-size: 10px; color: #333;">';
                    valueElements.forEach(item => {
                        if (item.dataset.reason) {
                            hasReasons = true;
                            reasonsHTML += `<tr><td style="padding: 1px 2px;">- ${item.dataset.reason}</td><td style="padding: 1px 2px; text-align:right;">${formatCurrency(parseFloat(item.dataset.value))}</td></tr>`;
                        }
                    });
                    reasonsHTML += '</table>';
                    if (hasReasons) {
                        tableSummaryHTML += `
                            <tr style="border-bottom: 1px solid #eee;">
                                <td colspan="3" style="padding: 0 8px 8px 8px;">${reasonsHTML}</td>
                            </tr>
                        `;
                    }
                }
            }
        });

        const reportHTML = `
            <div style="font-family: Arial, sans-serif; width: 210mm; padding: 15mm; box-sizing: border-box; color: #000000;">
                <div style="text-align: center; margin-bottom: 20px;">
                    <h1 style="margin: 0; font-size: 24px;">Clip<span style="color: #FBBF24;">.</span></h1>
                    <h2 style="margin: 0; font-size: 20px;">Ordem de Fechamento</h2>
                    <h3 style="margin: 5px 0 0 0; font-size: 16px; color: #555;">${currentStoreName}</h3>
                </div>
                <div style="margin-bottom: 20px; font-size: 12px;">
                    <p style="margin: 2px 0;"><strong>Operador:</strong> ${operatorName}</p>
                    <p style="margin: 2px 0;"><strong>Data:</strong> ${reportDate}</p>
                </div>
                <hr style="border: none; border-top: 1px solid #ccc; margin: 20px 0;">
                <h3 style="font-size: 16px; margin-bottom: 10px;">Resumo por Categoria</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                    <thead>
                        <tr style="border-bottom: 2px solid #000;">
                            <th style="text-align: left; padding: 8px;">Categoria</th>
                            <th style="text-align: right; padding: 8px;">Total Planilha</th>
                            <th style="text-align: right; padding: 8px;">Total Relatório</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableSummaryHTML}
                    </tbody>
                </table>
                <hr style="border: none; border-top: 1px solid #ccc; margin: 20px 0;">
                <h3 style="font-size: 16px; margin-bottom: 10px;">Resumo Final</h3>
                <div style="font-size: 14px;">
                    <div style="display: flex; justify-content: space-between; padding: 8px; background-color: #f9f9f9;">
                        <strong>Total Planilha (A)</strong>
                        <strong>${grandTotal}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px;">
                        <strong>Total do Relatório do Sistema (B)</strong>
                        <strong>${reportTotal}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px; background-color: #eee; font-weight: bold; font-size: 16px;">
                        <span>SALDO FINAL (A - B)</span>
                        <span>${differenceText} (${differenceStatus})</span>
                    </div>
                </div>
            </div>
        `;

        const opt = {
            margin: 0,
            filename: `Fechamento_${currentStoreName}_${currentUser.name}_${currentDate}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };
        html2pdf().set(opt).from(reportHTML).save();
    };

    // --- IMPORTAÇÃO DO RELATÓRIO TERCEIRIZADO ---
    const getTitle = (tableId) => tablesConfig.find(t => t.id === tableId).title;

    const importReport = async (file) => {
        // Guarda o fechamento atual: a leitura é assíncrona e a data pode mudar durante ela
        const closing = `${currentStore}_${currentUser.id}_${currentDate}`;
        const report = await RelatorioImport.read(file);

        if (closing !== `${currentStore}_${currentUser.id}_${currentDate}`) {
            throw new Error('O fechamento mudou durante a leitura. Importe novamente.');
        }
        RelatorioImport.checkCompatibility(report, currentStore, currentDate);

        const importedItems = document.querySelectorAll('.value-item[data-imported]');
        if (importedItems.length && !confirm('Este fechamento já tem valores importados. Deseja substituí-los?\n\nOs lançamentos manuais serão mantidos.')) {
            return;
        }

        const affected = new Set(Object.keys(report.values));
        importedItems.forEach(item => {
            const tableId = item.parentElement.id.replace('list-', '');
            affected.add(tableId);
            // Apaga o "Total Relatório Sistema" que veio da importação anterior
            document.getElementById(`report-${tableId}`).value = '';
            item.remove();
        });

        Object.entries(report.values).forEach(([tableId, cents]) => {
            if (cents > 0) {
                const list = document.getElementById(`list-${tableId}`);
                const items = report.sangrias[tableId] || [{ cents }];
                items.forEach(item => renderValueItem(list, { value: item.cents / 100, reason: item.reason, imported: true }));
                document.getElementById(`report-${tableId}`).value = (cents / 100).toFixed(2);
            }
        });
        affected.forEach(calculateSubtotal);

        // Dinheiro e PGT Cartão Clip: só o "Total Relatório Sistema"; o lançamento continua manual
        [['dinheiro', report.cash], ['pgt-cartao-clip', report.clipPayment]].forEach(([tableId, cents]) => {
            if (cents > 0 || importedItems.length) {
                document.getElementById(`report-${tableId}`).value = cents > 0 ? (cents / 100).toFixed(2) : '';
                calculateTableDifference(tableId);
            }
        });
        saveData();

        const money = (cents) => formatCurrency(cents / 100);
        let message = 'Valores importados com sucesso!\n\n';
        Object.entries(report.values).forEach(([tableId, cents]) => {
            message += `${getTitle(tableId)}: ${money(cents)}\n`;
        });
        if (report.manual.length) {
            message += '\nLance manualmente:\n';
            report.manual.forEach(item => message += `${item.name}: ${money(item.cents)}\n`);
        }
        if (report.unknown.length) {
            message += '\nATENÇÃO - valores NÃO IDENTIFICADOS (não foram lançados):\n';
            report.unknown.forEach(item => message += `${item.name}: ${money(item.cents)}\n`);
        }
        alert(message);
    };

    importBtn.addEventListener('click', () => {
        if (!currentUser || !currentDate) {
            alert('Selecione a data do fechamento antes de importar.');
            return;
        }
        importInput.value = '';
        importInput.click();
    });

    importInput.addEventListener('change', async () => {
        const file = importInput.files[0];
        if (!file) return;
        importBtn.disabled = true;
        try {
            await importReport(file);
        } catch (error) {
            alert(`Não foi possível importar o relatório.\n\n${error.message}`);
        } finally {
            importBtn.disabled = false;
        }
    });

    // --- CADASTRO DE OPERADOR ---
    const operatorModal = document.getElementById('operator-modal');
    const operatorForm = document.getElementById('operator-form');
    const operatorPasswordStep = document.getElementById('operator-password-step');
    const operatorNameStep = document.getElementById('operator-name-step');
    const operatorPasswordInput = document.getElementById('operator-password');
    const operatorNameInput = document.getElementById('operator-name');
    const operatorError = document.getElementById('operator-error');
    let operatorAuthorized = false;

    const showOperatorError = (message) => {
        operatorError.textContent = message;
        operatorError.classList.remove('hidden');
    };

    const closeOperatorModal = () => {
        operatorModal.classList.add('hidden');
        operatorModal.classList.remove('flex');
    };

    document.getElementById('add-operator-btn').addEventListener('click', () => {
        if (!storeSelect.value) {
            loginError.textContent = 'Por favor, selecione uma loja.';
            loginError.classList.remove('hidden');
            return;
        }
        loginError.classList.add('hidden');
        operatorAuthorized = false;
        operatorForm.reset();
        operatorError.classList.add('hidden');
        operatorPasswordStep.classList.remove('hidden');
        operatorNameStep.classList.add('hidden');
        operatorModal.classList.remove('hidden');
        operatorModal.classList.add('flex');
        operatorPasswordInput.focus();
    });

    document.getElementById('operator-cancel-btn').addEventListener('click', closeOperatorModal);

    operatorForm.addEventListener('submit', (e) => {
        e.preventDefault();
        operatorError.classList.add('hidden');

        if (!operatorAuthorized) {
            if (operatorPasswordInput.value.trim().toLowerCase() !== OPERATOR_PASSWORD.toLowerCase()) {
                showOperatorError('Senha incorreta.');
                return;
            }
            operatorAuthorized = true;
            operatorPasswordStep.classList.add('hidden');
            operatorNameStep.classList.remove('hidden');
            operatorNameInput.focus();
            return;
        }

        const storeId = storeSelect.value;
        const name = operatorNameInput.value.trim().replace(/\s+/g, ' ');
        const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

        if (!name) {
            showOperatorError('Digite o nome do operador.');
            return;
        }
        if (STORES[storeId].some(u => normalize(u.name) === normalize(name))) {
            showOperatorError('Já existe um operador com esse nome nesta loja.');
            return;
        }

        const custom = readCustomOperators();
        const lastId = Math.max(FIRST_CUSTOM_ID - 1, ...Object.values(custom).flat().map(u => u.id));
        const user = { id: lastId + 1, name };
        custom[storeId] = [...(custom[storeId] || []), user];
        localStorage.setItem(OPERATORS_KEY, JSON.stringify(custom));

        insertOperator(storeId, user);
        fillOperators();
        cashierSelect.value = user.id;
        closeOperatorModal();
    });

    // --- INICIALIZAÇÃO E EVENTOS ---

    // Preenche operadores ao selecionar loja
    const fillOperators = () => {
        cashierSelect.innerHTML = '<option value="" disabled selected>Selecione o seu nome</option>';
        const selectedStore = storeSelect.value;
        
        if (STORES[selectedStore]) {
            STORES[selectedStore].forEach(user => {
                const option = document.createElement('option');
                option.value = user.id;
                option.textContent = user.name;
                cashierSelect.appendChild(option);
            });
        }
    };
    storeSelect.addEventListener('change', fillOperators);

    loginDateInput.value = new Date().toISOString().split('T')[0];
    tablesConfig.forEach(createTableCard);

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const selectedStoreId = storeSelect.value;
        const selectedUserId = parseInt(cashierSelect.value);
        const enteredPassword = passwordInput.value;
        
        if (!selectedStoreId) {
            loginError.textContent = 'Por favor, selecione uma loja.';
            loginError.classList.remove('hidden');
            return;
        }

        if (isNaN(selectedUserId)) {
            loginError.textContent = 'Por favor, selecione um operador.';
            loginError.classList.remove('hidden');
            return;
        }

        const user = STORES[selectedStoreId].find(u => u.id === selectedUserId);

        if (user.name === 'Outro' || enteredPassword) {
            loginError.classList.add('hidden');
            currentUser = user;
            currentStore = selectedStoreId;
            currentStoreName = storeSelect.options[storeSelect.selectedIndex].text;
            currentDate = loginDateInput.value;
            
            displayStoreName.textContent = currentStoreName;
            displayCashierName.textContent = user.name;
            headerDateInput.value = currentDate;
            
            loginScreen.classList.add('opacity-0');
            setTimeout(() => {
                loginScreen.classList.add('hidden');
                mainApp.classList.remove('hidden');
                mainApp.classList.add('flex');
                loadData();
            }, 500);
        } else {
            loginError.textContent = 'Por favor, digite a sua palavra-passe.';
            loginError.classList.remove('hidden');
        }
    });

    headerDateInput.addEventListener('input', () => {
        currentDate = headerDateInput.value;
        loadData();
    });
    
    const handleAppInteraction = (e) => {
        const target = e.target;
         if (target.classList.contains('add-value-btn')) {
            const tableId = target.dataset.table;
            const input = document.querySelector(`.new-value-input[data-table="${tableId}"]`);
            addValue(tableId, input);
        } else if (target.classList.contains('remove-value-btn')) {
            const listItem = target.closest('.value-item');
            const list = listItem.parentElement;
            const tableId = list.id.replace('list-', '');
            listItem.remove();
            calculateSubtotal(tableId);
            saveData();
        } else if (target.classList.contains('clear-table-btn')) {
            clearTable(target.dataset.table);
        }
    };
    
    mainApp.addEventListener('input', (e) => {
         if (e.target.classList.contains('report-input')) {
            calculateTableDifference(e.target.dataset.table);
            saveData();
         }
    });

    mainApp.addEventListener('click', handleAppInteraction);
    
    mainApp.addEventListener('keydown', (e) => {
         if (e.key === 'Enter' && e.target.classList.contains('new-value-input')) {
            e.preventDefault();
            const tableId = e.target.dataset.table;
            addValue(tableId, e.target);
         }
    });

    const addValue = (tableId, input) => {
        const value = parseFloat(input.value);
        if (isNaN(value) || value <= 0) return;

        const reasonInput = document.querySelector(`.new-reason-input[data-table="${tableId}"]`);
        const reason = reasonInput ? reasonInput.value.trim() : null;
        
        if (reasonInput && !reason) {
            reasonInput.focus();
            reasonInput.classList.add('ring-2', 'ring-red-500');
            setTimeout(() => reasonInput.classList.remove('ring-2', 'ring-red-500'), 2000);
            return;
        }
        
        const list = document.getElementById(`list-${tableId}`);
        renderValueItem(list, {value, reason});
        
        input.value = '';
        if (reasonInput) reasonInput.value = '';
        input.focus();
        
        calculateSubtotal(tableId);
        saveData();
    };

    reportTotalInput.addEventListener('input', () => {
        calculateFinalDifference();
        saveData();
    });

    clearAllBtn.addEventListener('click', () => clearAllTables(true));
    pdfBtn.addEventListener('click', generatePDF);
});