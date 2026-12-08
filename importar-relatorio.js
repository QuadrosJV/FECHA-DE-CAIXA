// Leitura do relatório "FECHAMENTO DE CAIXA" do sistema terceirizado (PDF).
// Os valores são tratados em centavos para evitar erros de arredondamento.
const RelatorioImport = (() => {
    const WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const STORE_NAMES = {
        'torres': 'TORRES',
        'tres-cachoeiras': 'TRES CACHOEIRAS',
        'arroio-do-sal': 'ARROIO DO SAL'
    };

    // Tabelas preenchidas pela importação (Dinheiro e PGT Cartão Clip são sempre manuais)
    const AUTO_TABLES = [
        'sangria-despesa', 'sangria-retirada', 'vales', 'cheque',
        'fiado','carne', 'credito-tef', 'debito-tef', 'debito-cr', 'cartoes-debito',
        'cartoes-credito', 'simpto-cepemto', 'pix', 'pix-tef', 'pix-cr', 'cartao-clip', 'ccc', 'vale-cultura'
    ];

    const MONEY = /^-?\d{1,3}(\.\d{3})*,\d{2}$/;

    const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toUpperCase().replace(/\s+/g, ' ').trim();

    const toCents = (text) => Math.round(parseFloat(text.replace(/\./g, '').replace(',', '.')) * 100);

    // Define a tabela de cada grupo (forma de pagamento) e operação.
    // Retorna um id de tabela, 'manual' ou null (não identificado).
    const classify = (groupName, groupType, operation) => {
        const name = normalize(groupName);
        const type = normalize(groupType);
        const isCR = operation === 'CR';

        // A sangria pode vir como forma de pagamento ou como operação (ex.: dentro de DINHEIRO)
        const full = `${name} ${normalize(operation)}`;
        if (/SANGRIA|DESPESA|RETIRADA/.test(full)) {
            // Sem a palavra "despesa", a sangria é lançada como retirada
            return /DESPESA/.test(full) ? 'sangria-despesa' : 'sangria-retirada';
        }

        // Formas que o operador sempre informa à mão
        if (/^DINHEIRO\b/.test(name) || /^(PGT|PGTO|PAGTO|PAGAMENTO)\b.*CARTAO CLIP/.test(name)) return 'manual';

        if (/^CHEQUES?\b/.test(name)) return 'cheque';
        if (/^VALES?[ -]?(ESCOLAS?|PRESENTES?)\b/.test(name)) return 'vales';
        if (name === 'CARTAO CLIP') return 'cartao-clip';
        if (name === 'CARNE') return 'carne';
        if (name === 'FIADO') return 'fiado';
        if (name === 'CCC') return 'ccc';
        if (name === 'VALE CULTURA') return 'vale-cultura';
        // O nome pode vir acompanhado de outras palavras ou na coluna do tipo
        if (/SIMP?TO|CEPEMTO/.test(`${name} ${type}`)) return 'simpto-cepemto';

        if (name === 'PIX TEF') return isCR ? 'pix-cr' : 'pix-tef';
        if (name === 'PIX') return isCR ? 'pix-cr' : 'pix';
        if (name === 'DEBITO TEF') return isCR ? 'debito-cr' : 'debito-tef';
        if (name === 'CREDITO TEF') return 'credito-tef';

        // Bandeiras em maquininha comum, ex.: "VISA CREDITO" do tipo "CARTAO"
        if (type === 'CARTAO' && /\bCREDITO$/.test(name)) return 'cartoes-credito';
        if (type === 'CARTAO' && /\bDEBITO$/.test(name)) return isCR ? 'debito-cr' : 'cartoes-debito';

        return null;
    };

    // Junta os trechos de texto de uma página em linhas (de cima para baixo)
    const toLines = (items) => {
        const lines = [];
        items.filter(item => item.str.trim()).forEach(item => {
            const x = item.transform[4];
            const y = item.transform[5];
            let line = lines.find(l => Math.abs(l.y - y) < 2.5);
            if (!line) {
                line = { y, cells: [] };
                lines.push(line);
            }
            line.cells.push({ x, text: item.str.trim() });
        });
        lines.sort((a, b) => b.y - a.y);
        lines.forEach(line => {
            line.cells.sort((a, b) => a.x - b.x);
            line.text = line.cells.map(c => c.text).join(' ').replace(/\s+/g, ' ');
        });
        return lines;
    };

    // Os dois primeiros números depois do rótulo são "Vlr Entrada" e "Vlr Saída"
    const totalValues = (line, label) => {
        const rest = line.text.slice(line.text.search(label)).replace(label, '');
        const values = rest.split(' ').filter(token => MONEY.test(token));
        if (!values.length) throw new Error(`Não foi possível ler o valor da linha: "${line.text}"`);
        return { cents: toCents(values[0]), out: values[1] ? Math.abs(toCents(values[1])) : 0 };
    };
    const entryValue = (line, label) => totalValues(line, label).cents;

    // pages: lista com os trechos de texto (PDF.js) de cada página
    const parse = (pages) => {
        const allLines = pages.map(toLines);
        const fullText = normalize(allLines.flat().map(l => l.text).join(' '));

        if (!fullText) {
            throw new Error('O PDF não contém texto legível (pode ser uma imagem digitalizada).');
        }
        if (!fullText.includes('FECHAMENTO DE CAIXA') || !fullText.includes('TOTAL GERAL')) {
            throw new Error('Este arquivo não é um relatório de fechamento de caixa completo.');
        }

        const stores = new Set();
        const periods = new Set();
        const operations = []; // { name, type, operation, cents }
        let group = null;
        let rows = [];         // lançamentos de Sangria e Suprimento ainda sem total
        let groupSum = 0;      // soma dos "TOTAL OPERAÇÃO" do grupo aberto
        let groupsTotal = 0;   // soma dos "TOTAL DA OPERAÇÃO"
        let grandTotal = null;

        allLines.forEach(lines => {
            // O cabeçalho repetido de cada página termina na linha "Documento ... Operação"
            const headerEnd = lines.findIndex(l => /^Documento\b.*Vlr Entrada/i.test(l.text));
            if (headerEnd === -1) {
                throw new Error('O formato de uma das páginas não foi reconhecido.');
            }
            const margin = lines[headerEnd].cells[0].x;

            lines.forEach(line => {
                const store = line.text.match(/Loja:\s*\d+\s+(.+?)(?=\s+Período|$)/i);
                if (store) stores.add(normalize(store[1]));
                const period = line.text.match(/Período de\s+(\d{2}\/\d{2}\/\d{4})\s+até\s+(\d{2}\/\d{2}\/\d{4})/i);
                if (period) periods.add(`${period[1]} ${period[2]}`);
            });

            lines.slice(headerEnd + 1).forEach(line => {
                const text = line.text;
                if (/^(Data de impressão|DATA:|Caixa:|Outros|Descontos|Desenvolvido)/i.test(text)) return;

                const operationTotal = text.match(/TOTAL OPERAÇÃO (\S+)/);
                if (operationTotal) {
                    if (!group) throw new Error('Há um total de operação sem forma de pagamento.');
                    const { cents, out } = totalValues(line, /TOTAL OPERAÇÃO \S+/);
                    operations.push({ ...group, operation: operationTotal[1].toUpperCase(), cents, out, rows });
                    rows = [];
                    groupSum += cents;
                } else if (text.includes('TOTAL DA OPERAÇÃO')) {
                    const cents = entryValue(line, /TOTAL DA OPERAÇÃO/);
                    if (!group || cents !== groupSum) {
                        throw new Error(`Os totais de "${group?.name}" não conferem. Nada foi importado.`);
                    }
                    groupsTotal += cents;
                    groupSum = 0;
                    group = null;
                } else if (text.includes('TOTAL GERAL')) {
                    grandTotal = entryValue(line, /TOTAL GERAL/);
                } else if (text.includes('TOTAL DO DIA')) {
                    return;
                } else {
                    const operationCell = line.cells.findIndex(c => /^(SANGRIA|SUPRIMENTO)$/i.test(c.text));
                    const amounts = line.cells.filter(c => MONEY.test(c.text)).map(c => toCents(c.text));
                    if (operationCell !== -1 && amounts.length > 1) {
                        // A descrição vem do PDF e é exibida na tela: remove caracteres de HTML
                        const description = line.cells.slice(0, operationCell).map(c => c.text).join(' ')
                            .replace(/[<>&"']/g, '').trim();
                        rows.push({ description, cents: amounts[0], out: Math.abs(amounts[1]) });
                        return;
                    }
                    // Título da forma de pagamento: começa na margem e não tem valores
                    const first = line.cells[0];
                    const isTitle = Math.abs(first.x - margin) < 6 && !line.cells.some(c => MONEY.test(c.text))
                        && !/^\d+\/\d+/.test(first.text) && line.cells.length <= 3
                        && /^[A-ZÀ-Ü]/.test(first.text);
                    if (!isTitle) return;
                    // O tipo (CARTAO, CARTAO-TEF, NENHUMA...) fica na parte direita da linha
                    const nameCells = line.cells.filter(c => c.x < 400);
                    const typeCells = line.cells.filter(c => c.x >= 400);
                    const name = nameCells.map(c => c.text).join(' ');
                    // Na quebra de página o mesmo título se repete e o grupo continua
                    if (group && group.name !== name) {
                        throw new Error(`O grupo "${group.name}" terminou sem total. Nada foi importado.`);
                    }
                    group = { name, type: typeCells.map(c => c.text).join(' ') };
                }
            });
        });

        if (group || grandTotal === null || groupsTotal !== grandTotal) {
            throw new Error('A soma das formas de pagamento não confere com o Total Geral. Nada foi importado.');
        }

        const values = Object.fromEntries(AUTO_TABLES.map(id => [id, 0]));
        const others = { manual: new Map(), unknown: new Map() };
        const sangrias = { 'sangria-despesa': [], 'sangria-retirada': [] };
        let cash = 0;
        const add = (map, label, cents) => map.set(label, (map.get(label) || 0) + cents);
        operations.forEach(({ name, type, operation, cents, out, rows }) => {
            // Suprimento não é venda: o pagamento do Cartão Clip fica separado do Dinheiro
            if (operation === 'SUPRIMENTO') {
                const clip = rows
                    .filter(r => /^(PG|PGT|PGTO|PAGTO|PAGAMENTO)\b.*CARTAO CLIP/.test(normalize(r.description)))
                    .reduce((sum, r) => sum + r.cents, 0);
                if (clip) add(others.manual, 'PGT CARTAO CLIP', clip);
                if (cents - clip) add(others.unknown, `${name} (Suprimento)`, cents - clip);
                return;
            }
            const target = classify(name, type, operation);
            // Sangria é dinheiro que sai: se não houver entrada, vale a coluna "Vlr Saída"
            if (target?.startsWith('sangria')) {
                const total = cents || out;
                values[target] += total;
                // Um lançamento por sangria, com a descrição como motivo
                const items = rows.map(r => ({ cents: r.cents || r.out, reason: r.description || 'Sangria' }));
                const matches = items.reduce((sum, item) => sum + item.cents, 0) === total;
                sangrias[target].push(...(matches ? items : [{ cents: total, reason: 'Sangria' }]));
                return;
            }
            // Qualquer outra saída não é lançada, mas o operador é avisado
            if (out) add(others.unknown, `${name} (${operation}) - Vlr Saída`, out);

            if (target === 'manual') {
                add(others.manual, name, cents);
                if (normalize(name).startsWith('DINHEIRO')) cash += cents;
            }
            else if (target) values[target] += cents;
            else add(others.unknown, `${name} (${operation})`, cents || 0);
        });
        // A sangria já saiu da gaveta e é lançada à parte: não conta de novo no Dinheiro
        const sangriaTotal = values['sangria-despesa'] + values['sangria-retirada'];
        const cashName = [...others.manual.keys()].find(name => normalize(name).startsWith('DINHEIRO'));
        if (cashName) {
            cash -= sangriaTotal;
            others.manual.set(cashName, cash);
        }
        // Pagamento do Cartão Clip: também só preenche o "Total Relatório Sistema"
        const clipPayment = [...others.manual]
            .filter(([name]) => normalize(name).includes('CARTAO CLIP'))
            .reduce((sum, [, cents]) => sum + cents, 0);
        const toList = (map) => [...map].map(([name, cents]) => ({ name, cents }));

        return {
            stores: [...stores],
            periods: [...periods],
            operations,
            grandTotal,
            values,
            cash,       // dinheiro na gaveta (vendas - sangrias): só o "Total Relatório Sistema"
            sangrias,
            clipPayment,
            manual: toList(others.manual),
            unknown: toList(others.unknown)
        };
    };

    // date no formato AAAA-MM-DD
    const checkCompatibility = (report, storeId, date) => {
        const expectedStore = STORE_NAMES[storeId];
        const wrongStore = report.stores.find(name => !name.includes(expectedStore));
        if (wrongStore) {
            throw new Error(`O relatório é da loja "${wrongStore}", diferente da loja deste fechamento.`);
        }
        const expectedDate = date.split('-').reverse().join('/');
        const wrongPeriod = report.periods.find(p => p !== `${expectedDate} ${expectedDate}`);
        if (wrongPeriod) {
            throw new Error(`O relatório é do período ${wrongPeriod.replace(' ', ' até ')}, mas o fechamento é de ${expectedDate}.`);
        }
    };

    const read = async (file) => {
        if (!window.pdfjsLib) {
            throw new Error('O leitor de PDF não carregou. Verifique a internet e recarregue a página.');
        }
        const data = new Uint8Array(await file.arrayBuffer());
        if (!String.fromCharCode(...data.subarray(0, 1024)).includes('%PDF-')) {
            throw new Error('O arquivo selecionado não é um PDF.');
        }

        pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER_URL;
        const pages = [];
        try {
            const pdf = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
            for (let number = 1; number <= pdf.numPages; number++) {
                const page = await pdf.getPage(number);
                pages.push((await page.getTextContent()).items);
            }
        } catch {
            throw new Error('Não foi possível abrir o PDF (arquivo danificado ou protegido).');
        }
        return parse(pages);
    };

    return { read, parse, classify, checkCompatibility };
})();
