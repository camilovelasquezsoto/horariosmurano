/**
 * MÓDULO DE FINANZAS Y PLAN DE GASTOS - MURANO VOLEY PUERTO MONTT
 * Exclusivo para administradores autenticados.
 */

const FINANCE_MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const EXPENSE_CATEGORY_LABELS = {
    INFRAESTRUCTURA: '🏟️ Infraestructura / Arriendo',
    CREDITOS: '🏦 Créditos / Cuotas',
    INSUMOS: '🏐 Insumos / Balones',
    TORNEOS: '🏆 Torneos / Ligas',
    OPERACION: '⚙️ Operación / Servicios',
    OTROS: '📦 Otros'
};

const ROLE_TYPE_LABELS = {
    ENTRENADOR: 'Entrenador',
    AYUDANTE: 'Ayudante',
    PF: 'Preparador Físico',
    STAFF: 'Staff / Finanzas'
};

let currentFinanceState = null;
let currentYearPlanData = null;
let activeFinanceTab = 'overview';

function formatCLP(val) {
    const num = Math.round(Number(val) || 0);
    const sign = num < 0 ? '-' : '';
    return `${sign}$${Math.abs(num).toLocaleString('es-CL')}`;
}

function getSelectedPeriod() {
    const yearSel = document.getElementById('f-year-select');
    const monthSel = document.getElementById('f-month-select');
    const now = new Date();
    const y = yearSel ? yearSel.value : String(now.getFullYear());
    const m = monthSel ? monthSel.value : String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
}

function setPeriodSelectors(period) {
    const [y, m] = String(period || '').split('-');
    const yearSel = document.getElementById('f-year-select');
    const monthSel = document.getElementById('f-month-select');
    if (yearSel && y) yearSel.value = y;
    if (monthSel && m) monthSel.value = m;
}

function openFinanceModule() {
    const isAdmin = localStorage.getItem('role') === 'admin' && Boolean(localStorage.getItem('auth_token'));
    if (!isAdmin) {
        toast('🔒 Acceso exclusivo para administradores');
        showView('auth-view');
        return;
    }

    const now = new Date();
    const yearSel = document.getElementById('f-year-select');
    const monthSel = document.getElementById('f-month-select');
    if (yearSel && !yearSel.dataset.initialized) {
        yearSel.value = String(now.getFullYear());
        yearSel.dataset.initialized = '1';
    }
    if (monthSel && !monthSel.dataset.initialized) {
        monthSel.value = String(now.getMonth() + 1).padStart(2, '0');
        monthSel.dataset.initialized = '1';
    }

    const planYear = document.getElementById('f-plan-year');
    const planStart = document.getElementById('f-plan-start-month');
    if (planYear && !planYear.dataset.initialized) {
        planYear.value = String(now.getFullYear());
        planYear.dataset.initialized = '1';
    }
    if (planStart && !planStart.dataset.initialized) {
        planStart.value = String(now.getMonth() + 1);
        planStart.dataset.initialized = '1';
    }

    showView('finance-view');
    loadFinanceMonth(getSelectedPeriod());
}

function onFinancePeriodChange() {
    const period = getSelectedPeriod();
    loadFinanceMonth(period);
    if (activeFinanceTab === 'year') {
        const [y] = period.split('-');
        const planYear = document.getElementById('f-plan-year');
        if (planYear) planYear.value = y;
        loadYearPlan();
    }
}

function switchFinanceTab(tabName) {
    activeFinanceTab = tabName;
    const tabs = ['overview', 'salaries', 'expenses', 'extras', 'year'];
    tabs.forEach(t => {
        document.getElementById(`f-tab-${t}`)?.classList.toggle('hidden', t !== tabName);
        document.getElementById(`f-tab-btn-${t}`)?.classList.toggle('active', t === tabName);
    });
    if (tabName === 'year') {
        loadYearPlan();
    }
}

async function loadFinanceMonth(period) {
    try {
        const res = await authFetch(`/finance/month/${encodeURIComponent(period)}`);
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            if (res.status === 403) {
                toast('🔒 Se requieren permisos de administrador.');
                showView('main-view');
                return;
            }
            return toast(err.error || 'Error cargando finanzas');
        }
        currentFinanceState = await res.json();
        renderFinanceMonth();
    } catch (err) {
        console.error(err);
        toast('Error de conexión con Finanzas');
    }
}

function renderFinanceMonth() {
    if (!currentFinanceState) return;
    const { config, salaries, expenses, extras, summary } = currentFinanceState;

    // 1. Campos Jugadores y Tarifas
    setInputVal('f-players-normal', config.players_normal);
    setInputVal('f-fee-normal', config.fee_normal);
    setInputVal('f-players-tc', config.players_tc);
    setInputVal('f-fee-tc', config.fee_tc);
    setInputVal('f-players-mini', config.players_mini);
    setInputVal('f-fee-mini', config.fee_mini);
    setInputVal('f-players-becados', config.players_becados);
    setInputVal('f-matriculas-count', config.matriculas_count);
    setInputVal('f-fee-matricula', config.fee_matricula);
    setInputVal('f-month-notes', config.notes || '');

    // 2. Parámetros Sueldos
    setInputVal('rate-trainer-session', config.trainer_session_rate);
    setInputVal('rate-trainer-replacement', config.trainer_replacement_rate);
    setInputVal('rate-assistant-session', config.assistant_session_rate);
    setInputVal('rate-assistant-replacement', config.assistant_replacement_rate);
    setInputVal('rate-tournament-day', config.tournament_day_rate);
    setInputVal('rate-tax-pct', Number((config.tax_rate * 100).toFixed(2)));

    // Fecha por defecto en Extra
    const extDate = document.getElementById('new-ext-date');
    if (extDate && !extDate.value) {
        extDate.value = `${currentFinanceState.period}-01`;
    }

    // 3. Badges
    const pillSal = document.getElementById('f-pill-salaries');
    const pillExp = document.getElementById('f-pill-expenses');
    const pillExt = document.getElementById('f-pill-extras');
    if (pillSal) pillSal.textContent = salaries.filter(s => s.is_active).length;
    if (pillExp) pillExp.textContent = expenses.filter(e => e.is_active).length;
    if (pillExt) pillExt.textContent = extras.length;

    updateSummaryKPIs(summary);
    renderOverviewBreakdown(summary);
    renderSalariesTable(salaries, summary);
    renderExpensesTable(expenses, summary);
    renderExtrasTable(extras, summary);
}

function setInputVal(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value;
}

function getNumVal(id) {
    const el = document.getElementById(id);
    const n = Number(el?.value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
}

function stepPlayerCount(fieldKey, delta) {
    const idMap = {
        players_normal: 'f-players-normal',
        players_tc: 'f-players-tc',
        players_mini: 'f-players-mini',
        players_becados: 'f-players-becados'
    };
    const input = document.getElementById(idMap[fieldKey]);
    if (!input) return;
    const next = Math.max(0, (parseInt(input.value, 10) || 0) + delta);
    input.value = next;
    recalcLivePlayers();
}

function recalcLivePlayers() {
    if (!currentFinanceState) return;

    const pNormal = Math.round(getNumVal('f-players-normal'));
    const fNormal = getNumVal('f-fee-normal');
    const pTc = Math.round(getNumVal('f-players-tc'));
    const fTc = getNumVal('f-fee-tc');
    const pMini = Math.round(getNumVal('f-players-mini'));
    const fMini = getNumVal('f-fee-mini');
    const pBecados = Math.round(getNumVal('f-players-becados'));
    const matCount = Math.round(getNumVal('f-matriculas-count'));
    const matFee = getNumVal('f-fee-matricula');

    const incNormal = Math.round(pNormal * fNormal);
    const incTc = Math.round(pTc * fTc);
    const incMini = Math.round(pMini * fMini);
    const incMat = Math.round(matCount * matFee);

    const paying = pNormal + pTc + pMini;
    const totalPlayers = paying + pBecados;
    const becaPct = totalPlayers > 0 ? Math.round((pBecados / totalPlayers) * 100) : 0;

    setText('tier-sub-normal', formatCLP(incNormal));
    setText('tier-sub-tc', formatCLP(incTc));
    setText('tier-sub-mini', formatCLP(incMini));
    setText('tier-sub-matricula', formatCLP(incMat));
    setText('f-becados-pct', `${becaPct}%`);

    const tuitionTotal = incNormal + incTc + incMini + incMat;
    const extrasIn = currentFinanceState.summary.income.extras_total;
    const totalIncome = tuitionTotal + extrasIn;
    const totalExpenses = currentFinanceState.summary.expenses.total;

    const liveSummary = {
        ...currentFinanceState.summary,
        players: {
            normal: pNormal,
            tc: pTc,
            mini: pMini,
            becados: pBecados,
            matriculas: matCount,
            paying,
            total: totalPlayers
        },
        income: {
            normal: incNormal,
            tc: incTc,
            mini: incMini,
            matriculas: incMat,
            tuition_total: tuitionTotal,
            extras_total: extrasIn,
            total: totalIncome
        },
        net_balance: totalIncome - totalExpenses
    };

    updateSummaryKPIs(liveSummary);
    renderOverviewBreakdown(liveSummary);
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

function updateSummaryKPIs(summary) {
    const inc = summary.income;
    const exp = summary.expenses;
    const pl = summary.players;
    const bal = summary.net_balance;

    setText('tier-sub-normal', formatCLP(inc.normal));
    setText('tier-sub-tc', formatCLP(inc.tc));
    setText('tier-sub-mini', formatCLP(inc.mini));
    setText('tier-sub-matricula', formatCLP(inc.matriculas));
    const becaPct = pl.total > 0 ? Math.round((pl.becados / pl.total) * 100) : 0;
    setText('f-becados-pct', `${becaPct}%`);

    setText('f-kpi-income', formatCLP(inc.total));
    setText('f-kpi-income-sub', `Mensualidades ${formatCLP(inc.tuition_total)} · Extras ${formatCLP(inc.extras_total)}`);

    setText('f-kpi-expense', formatCLP(exp.total));
    setText('f-kpi-expense-sub', `Sueldos ${formatCLP(exp.salaries_total)} · Club ${formatCLP(exp.club_expenses_total)} · Extras ${formatCLP(exp.extras_total)}`);

    setText('f-kpi-balance', formatCLP(bal));
    const margin = inc.total > 0 ? Math.round((bal / inc.total) * 100) : 0;
    setText('f-kpi-balance-sub', bal >= 0 ? `Superávit (${margin}% margen)` : `Déficit mensual (${margin}%)`);

    const balCard = document.getElementById('f-kpi-balance-card');
    if (balCard) {
        balCard.classList.toggle('is-positive', bal >= 0);
        balCard.classList.toggle('is-negative', bal < 0);
    }

    setText('f-kpi-players', `${pl.total}`);
    setText('f-kpi-players-sub', `${pl.paying} pagan (${pl.normal}N / ${pl.tc}TC / ${pl.mini}M) · ${pl.becados} becados`);
}

function renderOverviewBreakdown(summary) {
    const box = document.getElementById('f-overview-breakdown');
    if (!box) return;

    const maxVal = Math.max(1, summary.income.total, summary.expenses.total);
    const rows = [
        { label: 'Mensualidad Normal', value: summary.income.normal, color: '#0e1530', kind: 'in' },
        { label: 'Jugadores TC', value: summary.income.tc, color: '#2d8fd8', kind: 'in' },
        { label: 'Mini Voley', value: summary.income.mini, color: '#0e9f6e', kind: 'in' },
        { label: 'Matrículas + Ingresos Extra', value: summary.income.matriculas + summary.income.extras_total, color: '#10b981', kind: 'in' },
        { label: 'Sueldos del Equipo', value: summary.expenses.salaries_total, color: '#f15a24', kind: 'out' },
        { label: 'Plan de Gastos Club', value: summary.expenses.club_expenses_total, color: '#dc2626', kind: 'out' },
        { label: 'Egresos Extra', value: summary.expenses.extras_total, color: '#991b1b', kind: 'out' }
    ];

    const incomeRows = rows.filter(r => r.kind === 'in');
    const expenseRows = rows.filter(r => r.kind === 'out');

    const renderGroup = (title, items) => `
        <div class="f-breakdown-col">
            <h4>${title}</h4>
            ${items.map(r => {
                const pct = Math.min(100, Math.round((r.value / maxVal) * 100));
                return `
                    <div class="f-bar-row">
                        <div class="f-bar-meta">
                            <span>${escapeHtml(r.label)}</span>
                            <strong>${formatCLP(r.value)}</strong>
                        </div>
                        <div class="f-bar-track">
                            <div class="f-bar-fill" style="width:${pct}%; background:${r.color};"></div>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;

    box.innerHTML = renderGroup('💵 Fuentes de Ingreso', incomeRows) + renderGroup('📉 Estructura de Gastos', expenseRows);
}

async function saveMonthConfig() {
    const period = getSelectedPeriod();
    const payload = {
        players_normal: Math.round(getNumVal('f-players-normal')),
        fee_normal: getNumVal('f-fee-normal'),
        players_tc: Math.round(getNumVal('f-players-tc')),
        fee_tc: getNumVal('f-fee-tc'),
        players_mini: Math.round(getNumVal('f-players-mini')),
        fee_mini: getNumVal('f-fee-mini'),
        players_becados: Math.round(getNumVal('f-players-becados')),
        matriculas_count: Math.round(getNumVal('f-matriculas-count')),
        fee_matricula: getNumVal('f-fee-matricula'),
        notes: document.getElementById('f-month-notes')?.value || ''
    };

    try {
        const res = await authFetch(`/finance/month/${encodeURIComponent(period)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) return toast('Error guardando jugadores y tarifas');
        currentFinanceState = await res.json();
        renderFinanceMonth();
        toast('✅ Ingresos y jugadores actualizados');
    } catch (err) {
        toast('Error de conexión al guardar');
    }
}

async function saveSalaryRates() {
    const period = getSelectedPeriod();
    const taxPct = getNumVal('rate-tax-pct');
    const payload = {
        trainer_session_rate: getNumVal('rate-trainer-session'),
        trainer_replacement_rate: getNumVal('rate-trainer-replacement'),
        assistant_session_rate: getNumVal('rate-assistant-session'),
        assistant_replacement_rate: getNumVal('rate-assistant-replacement'),
        tournament_day_rate: getNumVal('rate-tournament-day'),
        tax_rate: Math.min(0.5, Math.max(0, taxPct / 100))
    };

    try {
        const res = await authFetch(`/finance/month/${encodeURIComponent(period)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) return toast('Error guardando parámetros');
        currentFinanceState = await res.json();
        renderFinanceMonth();
        toast('✅ Parámetros de sueldos actualizados');
    } catch (err) {
        toast('Error de red');
    }
}

function renderSalariesTable(salaries, summary) {
    const tbody = document.getElementById('f-salaries-tbody');
    const badge = document.getElementById('f-salaries-total-badge');
    if (badge) {
        badge.textContent = `Líquido: ${formatCLP(summary.expenses.salaries_liquid)} · Costo Club: ${formatCLP(summary.expenses.salaries_total)}`;
    }
    if (!tbody) return;

    if (!salaries || salaries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="13" style="text-align:center; padding:24px; color:var(--ink-soft);">No hay personal cargado en este mes.</td></tr>';
        return;
    }

    tbody.innerHTML = salaries.map(s => `
        <tr class="${s.is_active ? '' : 'f-row-inactive'}">
            <td><input type="checkbox" ${s.is_active ? 'checked' : ''} onchange="patchSalary(${s.id}, { is_active: this.checked })" title="Activo en este mes"></td>
            <td>
                <input type="text" class="f-cell-input f-cell-name" value="${escapeHtml(s.staff_name)}" onchange="patchSalary(${s.id}, { staff_name: this.value })">
            </td>
            <td>
                <select class="f-cell-select" onchange="patchSalary(${s.id}, { role_type: this.value })">
                    ${Object.entries(ROLE_TYPE_LABELS).map(([k, lbl]) => `<option value="${k}" ${s.role_type === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                </select>
                <input type="text" class="f-cell-input f-cell-sub" value="${escapeHtml(s.categories_desc || '')}" placeholder="Categorías" onchange="patchSalary(${s.id}, { categories_desc: this.value })">
            </td>
            <td><input type="number" min="0" step="5000" class="f-cell-num" value="${Math.round(s.base_salary)}" onchange="patchSalary(${s.id}, { base_salary: Number(this.value) })"></td>
            <td><input type="number" min="0" class="f-cell-mini" value="${s.replacements_count}" onchange="patchSalary(${s.id}, { replacements_count: parseInt(this.value, 10) || 0 })"></td>
            <td><input type="number" min="0" class="f-cell-mini" value="${s.absences_count}" onchange="patchSalary(${s.id}, { absences_count: parseInt(this.value, 10) || 0 })"></td>
            <td><input type="number" min="0" class="f-cell-mini" value="${s.tournament_days}" onchange="patchSalary(${s.id}, { tournament_days: parseInt(this.value, 10) || 0 })"></td>
            <td><input type="number" min="0" step="5000" class="f-cell-num" value="${Math.round(s.bonus)}" onchange="patchSalary(${s.id}, { bonus: Number(this.value) })"></td>
            <td><input type="number" min="0" step="5000" class="f-cell-num" value="${Math.round(s.extra_discount)}" onchange="patchSalary(${s.id}, { extra_discount: Number(this.value) })"></td>
            <td style="text-align:center;">
                <input type="checkbox" ${s.apply_tax ? 'checked' : ''} onchange="patchSalary(${s.id}, { apply_tax: this.checked })" title="Aplicar retención boleta">
                ${s.tax_amount > 0 ? `<div class="f-tax-hint">+${formatCLP(s.tax_amount)}</div>` : ''}
            </td>
            <td><strong>${formatCLP(s.liquid_to_pay)}</strong></td>
            <td><strong class="f-cost-cell">${formatCLP(s.club_cost)}</strong></td>
            <td><button type="button" class="btn-del-row" onclick="deleteSalaryRow(${s.id})" title="Eliminar">✕</button></td>
        </tr>
    `).join('');
}

async function addSalaryPerson(e) {
    e.preventDefault();
    const period = getSelectedPeriod();
    const name = document.getElementById('new-sal-name')?.value.trim();
    const roleType = document.getElementById('new-sal-role-type')?.value || 'ENTRENADOR';
    const desc = document.getElementById('new-sal-desc')?.value.trim() || '';
    const base = Number(document.getElementById('new-sal-base')?.value) || 0;
    const applyTax = Boolean(document.getElementById('new-sal-tax')?.checked);

    if (!name) return toast('Ingresa el nombre');

    try {
        const res = await authFetch(`/finance/month/${encodeURIComponent(period)}/salaries`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                staff_name: name,
                role_type: roleType,
                role_label: ROLE_TYPE_LABELS[roleType] || roleType,
                categories_desc: desc,
                base_salary: base,
                apply_tax: applyTax
            })
        });
        if (!res.ok) return toast('Error al agregar persona');
        currentFinanceState = await res.json();
        e.target.reset();
        renderFinanceMonth();
        toast('✅ Sueldo agregado');
    } catch (err) {
        toast('Error de conexión');
    }
}

async function patchSalary(id, patch) {
    try {
        const res = await authFetch(`/finance/salaries/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch)
        });
        if (!res.ok) return toast('Error al actualizar sueldo');
        currentFinanceState = await res.json();
        renderFinanceMonth();
    } catch (err) {
        toast('Error de conexión');
    }
}

async function deleteSalaryRow(id) {
    if (!confirm('¿Eliminar este registro de sueldo del mes?')) return;
    try {
        const res = await authFetch(`/finance/salaries/${id}`, { method: 'DELETE' });
        if (!res.ok) return toast('Error al eliminar');
        currentFinanceState = await res.json();
        renderFinanceMonth();
        toast('Registro eliminado');
    } catch (err) {
        toast('Error de conexión');
    }
}

function renderExpensesTable(expenses, summary) {
    const tbody = document.getElementById('f-expenses-tbody');
    const badge = document.getElementById('f-expenses-total-badge');
    const pillsBox = document.getElementById('f-expenses-cat-pills');

    if (badge) badge.textContent = `Total Gastos Club: ${formatCLP(summary.expenses.club_expenses_total)}`;

    if (pillsBox) {
        const byCat = summary.expenses.by_category || {};
        const entries = Object.entries(byCat);
        pillsBox.innerHTML = entries.length
            ? entries.map(([cat, amt]) => `<span class="f-cat-pill">${escapeHtml(EXPENSE_CATEGORY_LABELS[cat] || cat)}: <strong>${formatCLP(amt)}</strong></span>`).join('')
            : '';
    }

    if (!tbody) return;
    if (!expenses || expenses.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:var(--ink-soft);">No hay gastos implementados en este mes.</td></tr>';
        return;
    }

    tbody.innerHTML = expenses.map(exp => `
        <tr class="${exp.is_active ? '' : 'f-row-inactive'}">
            <td><input type="checkbox" ${exp.is_active ? 'checked' : ''} onchange="patchExpense(${exp.id}, { is_active: this.checked })"></td>
            <td><input type="text" class="f-cell-input f-cell-name" value="${escapeHtml(exp.name)}" onchange="patchExpense(${exp.id}, { name: this.value })"></td>
            <td>
                <select class="f-cell-select" onchange="patchExpense(${exp.id}, { category: this.value })">
                    ${Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, lbl]) => `<option value="${k}" ${exp.category === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                </select>
            </td>
            <td><input type="number" min="0" step="1000" class="f-cell-num" value="${Math.round(exp.amount)}" onchange="patchExpense(${exp.id}, { amount: Number(this.value) })"></td>
            <td style="text-align:center;"><input type="checkbox" ${exp.is_recurring ? 'checked' : ''} onchange="patchExpense(${exp.id}, { is_recurring: this.checked })" title="Recurrente mensual"></td>
            <td><input type="text" class="f-cell-input" value="${escapeHtml(exp.notes || '')}" placeholder="Notas" onchange="patchExpense(${exp.id}, { notes: this.value })"></td>
            <td><button type="button" class="btn-del-row" onclick="deleteExpenseRow(${exp.id})" title="Eliminar">✕</button></td>
        </tr>
    `).join('');
}

async function addClubExpense(e) {
    e.preventDefault();
    const period = getSelectedPeriod();
    const name = document.getElementById('new-exp-name')?.value.trim();
    const category = document.getElementById('new-exp-cat')?.value || 'OPERACION';
    const amount = Number(document.getElementById('new-exp-amount')?.value) || 0;
    const notes = document.getElementById('new-exp-notes')?.value.trim() || '';
    const isRecurring = Boolean(document.getElementById('new-exp-recurring')?.checked);

    if (!name) return toast('Ingresa el nombre del gasto');

    try {
        const res = await authFetch(`/finance/month/${encodeURIComponent(period)}/expenses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, category, amount, notes, is_recurring: isRecurring })
        });
        if (!res.ok) return toast('Error al agregar gasto');
        currentFinanceState = await res.json();
        e.target.reset();
        const recEl = document.getElementById('new-exp-recurring');
        if (recEl) recEl.checked = true;
        renderFinanceMonth();
        toast('✅ Gasto agregado al plan');
    } catch (err) {
        toast('Error de conexión');
    }
}

async function patchExpense(id, patch) {
    try {
        const res = await authFetch(`/finance/expenses/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch)
        });
        if (!res.ok) return toast('Error al actualizar gasto');
        currentFinanceState = await res.json();
        renderFinanceMonth();
    } catch (err) {
        toast('Error de conexión');
    }
}

async function deleteExpenseRow(id) {
    if (!confirm('¿Eliminar este gasto del mes?')) return;
    try {
        const res = await authFetch(`/finance/expenses/${id}`, { method: 'DELETE' });
        if (!res.ok) return toast('Error al eliminar');
        currentFinanceState = await res.json();
        renderFinanceMonth();
        toast('Gasto eliminado');
    } catch (err) {
        toast('Error de conexión');
    }
}

function renderExtrasTable(extras, summary) {
    const tbody = document.getElementById('f-extras-tbody');
    setText('f-extras-in-pill', `+ Ingresos: ${formatCLP(summary.income.extras_total)}`);
    setText('f-extras-out-pill', `− Egresos: ${formatCLP(summary.expenses.extras_total)}`);

    if (!tbody) return;
    if (!extras || extras.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ink-soft);">No hay ingresos ni egresos extra registrados en este mes.</td></tr>';
        return;
    }

    tbody.innerHTML = extras.map(ext => {
        const isIn = ext.movement_type === 'INGRESO';
        const dateVal = String(ext.movement_date || '').slice(0, 10);
        return `
            <tr>
                <td><input type="date" class="f-cell-input" value="${escapeHtml(dateVal)}" onchange="patchExtra(${ext.id}, { movement_date: this.value })"></td>
                <td>
                    <span class="f-extra-badge ${isIn ? 'badge-in' : 'badge-out'}">
                        ${isIn ? '🟢 Ingreso' : '🔴 Egreso'}
                    </span>
                </td>
                <td><input type="text" class="f-cell-input f-cell-name" value="${escapeHtml(ext.description)}" onchange="patchExtra(${ext.id}, { description: this.value })"></td>
                <td><input type="text" class="f-cell-input" value="${escapeHtml(ext.category || 'GENERAL')}" onchange="patchExtra(${ext.id}, { category: this.value })"></td>
                <td>
                    <input type="number" min="1" step="1000" class="f-cell-num ${isIn ? 'txt-in' : 'txt-out'}" value="${Math.round(ext.amount)}" onchange="patchExtra(${ext.id}, { amount: Number(this.value) })">
                </td>
                <td><button type="button" class="btn-del-row" onclick="deleteExtraRow(${ext.id})" title="Eliminar">✕</button></td>
            </tr>
        `;
    }).join('');
}

async function addExtraMovement(e) {
    e.preventDefault();
    const period = getSelectedPeriod();
    const movement_type = document.getElementById('new-ext-type')?.value || 'INGRESO';
    const description = document.getElementById('new-ext-desc')?.value.trim();
    const category = document.getElementById('new-ext-cat')?.value.trim() || 'GENERAL';
    const amount = Number(document.getElementById('new-ext-amount')?.value) || 0;
    const movement_date = document.getElementById('new-ext-date')?.value || `${period}-01`;

    if (!description || amount <= 0) {
        return toast('Ingresa una descripción y monto válido');
    }

    try {
        const res = await authFetch(`/finance/month/${encodeURIComponent(period)}/extras`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ movement_type, description, category, amount, movement_date })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return toast(err.error || 'Error al registrar movimiento');
        }
        currentFinanceState = await res.json();
        e.target.reset();
        const dateInput = document.getElementById('new-ext-date');
        if (dateInput) dateInput.value = `${period}-01`;
        renderFinanceMonth();
        toast(movement_type === 'INGRESO' ? '✅ Ingreso extra registrado' : '✅ Egreso extra registrado');
    } catch (err) {
        toast('Error de conexión');
    }
}

async function patchExtra(id, patch) {
    try {
        const res = await authFetch(`/finance/extras/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch)
        });
        if (!res.ok) return toast('Error al actualizar movimiento');
        currentFinanceState = await res.json();
        renderFinanceMonth();
    } catch (err) {
        toast('Error de conexión');
    }
}

async function deleteExtraRow(id) {
    if (!confirm('¿Eliminar este movimiento extra?')) return;
    try {
        const res = await authFetch(`/finance/extras/${id}`, { method: 'DELETE' });
        if (!res.ok) return toast('Error al eliminar');
        currentFinanceState = await res.json();
        renderFinanceMonth();
        toast('Movimiento eliminado');
    } catch (err) {
        toast('Error de conexión');
    }
}

async function loadYearPlan() {
    const year = document.getElementById('f-plan-year')?.value || new Date().getFullYear();
    const startMonth = document.getElementById('f-plan-start-month')?.value || 1;

    try {
        const res = await authFetch(`/finance/year-plan?year=${encodeURIComponent(year)}&startMonth=${encodeURIComponent(startMonth)}`);
        if (!res.ok) return toast('Error cargando plan del año');
        currentYearPlanData = await res.json();
        renderYearPlan();
    } catch (err) {
        toast('Error de conexión');
    }
}

function renderYearPlan() {
    if (!currentYearPlanData) return;
    const { months, totals, year, startMonth } = currentYearPlanData;
    const count = Math.max(1, months.length);
    const avg = Math.round(totals.net_balance / count);

    setText('yp-total-income', formatCLP(totals.total_income));
    setText('yp-income-sub', `${FINANCE_MONTH_NAMES[startMonth - 1]} – Diciembre ${year}`);

    setText('yp-total-expense', formatCLP(totals.total_expenses));
    setText('yp-expense-sub', `Sueldos ${formatCLP(totals.salaries_expense)} · Club ${formatCLP(totals.club_expenses)} · Extras ${formatCLP(totals.extras_expense)}`);

    setText('yp-net-balance', formatCLP(totals.net_balance));
    const balCard = document.getElementById('yp-balance-card');
    if (balCard) {
        balCard.classList.toggle('is-positive', totals.net_balance >= 0);
        balCard.classList.toggle('is-negative', totals.net_balance < 0);
    }

    setText('yp-avg-balance', formatCLP(avg));

    // Gráfico comparativo
    const chartBox = document.getElementById('yp-chart-box');
    if (chartBox) {
        const maxBar = Math.max(1, ...months.map(m => Math.max(m.income.total, m.expenses.total)));
        chartBox.innerHTML = `
            <div class="yp-chart-legend">
                <span><i style="background:#0e9f6e;"></i> Ingresos</span>
                <span><i style="background:#f15a24;"></i> Gastos</span>
            </div>
            <div class="yp-bars-grid">
                ${months.map(m => {
                    const inH = Math.max(4, Math.round((m.income.total / maxBar) * 140));
                    const outH = Math.max(4, Math.round((m.expenses.total / maxBar) * 140));
                    const shortName = FINANCE_MONTH_NAMES[m.month - 1].slice(0, 3);
                    return `
                        <div class="yp-bar-col" onclick="jumpToFinanceMonth('${m.period}')" title="Ver detalle de ${FINANCE_MONTH_NAMES[m.month - 1]}">
                            <div class="yp-bar-pair">
                                <div class="yp-bar yp-bar-in" style="height:${inH}px;" title="Ingresos: ${formatCLP(m.income.total)}"></div>
                                <div class="yp-bar yp-bar-out" style="height:${outH}px;" title="Gastos: ${formatCLP(m.expenses.total)}"></div>
                            </div>
                            <span class="yp-bar-lbl">${shortName}</span>
                            <small class="${m.net_balance >= 0 ? 'txt-in' : 'txt-out'}">${m.net_balance >= 0 ? '+' : ''}${Math.round(m.net_balance / 1000)}k</small>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    const tbody = document.getElementById('yp-tbody');
    if (!tbody) return;
    tbody.innerHTML = months.map(m => {
        const mName = FINANCE_MONTH_NAMES[m.month - 1];
        const pl = m.players;
        return `
            <tr class="yp-row-clickable" onclick="jumpToFinanceMonth('${m.period}')">
                <td><strong>${mName}</strong></td>
                <td><span class="yp-status-pill ${m.configured ? 'st-saved' : 'st-proj'}">${m.configured ? 'Guardado' : 'Proyectado'}</span></td>
                <td>${pl.normal} / ${pl.tc} / ${pl.mini} / ${pl.becados}</td>
                <td>${formatCLP(m.income.tuition_total)}</td>
                <td class="txt-in">${formatCLP(m.income.extras_total)}</td>
                <td><strong>${formatCLP(m.income.total)}</strong></td>
                <td>${formatCLP(m.expenses.salaries_total)}</td>
                <td>${formatCLP(m.expenses.club_expenses_total)}</td>
                <td class="txt-out">${formatCLP(m.expenses.extras_total)}</td>
                <td><strong>${formatCLP(m.expenses.total)}</strong></td>
                <td class="${m.net_balance >= 0 ? 'txt-in' : 'txt-out'}"><strong>${formatCLP(m.net_balance)}</strong></td>
                <td class="${m.cumulative_balance >= 0 ? 'txt-in' : 'txt-out'}"><strong>${formatCLP(m.cumulative_balance)}</strong></td>
            </tr>
        `;
    }).join('');
}

function jumpToFinanceMonth(period) {
    setPeriodSelectors(period);
    switchFinanceTab('overview');
    loadFinanceMonth(period);
}

async function applyCurrentMonthToRestOfYear() {
    const sourcePeriod = getSelectedPeriod();
    const [yearStr, monthStr] = sourcePeriod.split('-');
    const mNum = parseInt(monthStr, 10);
    if (mNum >= 12) {
        if (!confirm(`Estás en Diciembre ${yearStr}. ¿Quieres aplicar esta configuración a los 12 meses de ${Number(yearStr) + 1}?`)) return;
    } else {
        if (!confirm(`¿Aplicar jugadores, sueldos base y gastos recurrentes de ${FINANCE_MONTH_NAMES[mNum - 1]} ${yearStr} a los meses restantes hasta Diciembre ${yearStr}?\n\n(Los ingresos y egresos extra de cada mes se mantendrán intactos).`)) return;
    }

    const targetYear = mNum >= 12 ? Number(yearStr) + 1 : Number(yearStr);
    const fromMonth = mNum >= 12 ? 1 : mNum + 1;

    try {
        const res = await authFetch('/finance/year-plan/apply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sourcePeriod,
                targetYear,
                fromMonth,
                overwriteExisting: true
            })
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) return toast(d.error || 'Error aplicando plan al resto del año');
        toast(`✅ ${d.message || 'Plan aplicado al resto del año'}`);
        if (activeFinanceTab === 'year') {
            loadYearPlan();
        }
    } catch (err) {
        toast('Error de conexión');
    }
}

function exportYearPlanCSV() {
    if (!currentYearPlanData || !currentYearPlanData.months) {
        return toast('Primero carga el plan anual');
    }

    const headers = [
        'Periodo', 'Mes', 'Estado', 'Normal', 'TC', 'Mini Voley', 'Becados',
        'Mensualidades', 'Ingresos Extra', 'Total Ingresos',
        'Sueldos', 'Gastos Club', 'Egresos Extra', 'Total Gastos',
        'Balance Mes', 'Saldo Acumulado'
    ];

    const lines = [headers.join(';')];
    for (const m of currentYearPlanData.months) {
        const row = [
            m.period,
            FINANCE_MONTH_NAMES[m.month - 1],
            m.configured ? 'Guardado' : 'Proyectado',
            m.players.normal,
            m.players.tc,
            m.players.mini,
            m.players.becados,
            Math.round(m.income.tuition_total),
            Math.round(m.income.extras_total),
            Math.round(m.income.total),
            Math.round(m.expenses.salaries_total),
            Math.round(m.expenses.club_expenses_total),
            Math.round(m.expenses.extras_total),
            Math.round(m.expenses.total),
            Math.round(m.net_balance),
            Math.round(m.cumulative_balance)
        ];
        lines.push(row.join(';'));
    }

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Plan_Gastos_Murano_${currentYearPlanData.year}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('📥 Plan exportado a CSV');
}
