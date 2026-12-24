/**
 * ESCUELA DE VERANO 2027 - MURANO VOLEY PUERTO MONTT
 * Formulario público de inscripción (3 pasos + comprobante) y gestión admin (.xlsx).
 */

let summerReceiptDataUrl = '';
let summerReceiptFilename = '';
let summerReceiptMime = 'image/jpeg';

function openSummerSchoolView() {
    showView('summer-school-view');
    document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
    document.querySelector('.nav-summer-btn')?.classList.add('active');
    setMobileNav('mob-verano');
    const p = (window.location.pathname || '').replace(/\/+$/, '');
    if (p !== '/verano' && p !== '/escuela-de-verano' && window.history?.replaceState) {
        window.history.replaceState(null, '', '/verano');
    }
}

function copySummerDirectLink() {
    const url = `${window.location.origin}/verano`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url)
            .then(() => toast(`🔗 Link copiado: ${url}`))
            .catch(() => toast(url));
    } else {
        toast(url);
    }
}

function goSummerStep(step) {
    [1, 2, 3].forEach(n => {
        document.getElementById(`summer-step-${n}`)?.classList.toggle('hidden', n !== step);
    });
    document.getElementById('summer-step-done')?.classList.add('hidden');
    document.getElementById('summer-stepper')?.classList.remove('hidden');

    document.querySelectorAll('.summer-step-ind').forEach(btn => {
        const n = Number(btn.dataset.step);
        btn.classList.toggle('active', n === step);
        btn.classList.toggle('completed', n < step);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function calcAgeFromBirth(birthStr) {
    if (!birthStr) return null;
    const d = new Date(`${birthStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
    return age;
}

function onSummerBirthDateChange() {
    const birth = document.getElementById('ss_birth_date')?.value;
    const age = calcAgeFromBirth(birth);
    const isMinor = age !== null && age < 18;
    const badge = document.getElementById('ss-guardian-badge');
    const req1 = document.getElementById('ss-g-req-1');
    const req2 = document.getElementById('ss-g-req-2');
    const box = document.getElementById('ss-guardian-box');

    if (badge) {
        badge.textContent = isMinor ? 'Obligatorio (menor de 18)' : 'Opcional si es mayor de 18';
        badge.classList.toggle('is-required', isMinor);
    }
    if (req1) req1.textContent = isMinor ? '*' : '';
    if (req2) req2.textContent = isMinor ? '*' : '';
    if (box) box.classList.toggle('is-minor-required', isMinor);
}

function validateAndGoStep3() {
    const fullName = (document.getElementById('ss_full_name')?.value || '').trim();
    const rut = (document.getElementById('ss_rut')?.value || '').trim();
    const birth = (document.getElementById('ss_birth_date')?.value || '').trim();
    const phone = (document.getElementById('ss_phone')?.value || '').trim();
    const email = (document.getElementById('ss_email')?.value || '').trim();
    const gPhone = (document.getElementById('ss_guardian_phone')?.value || '').trim();
    const gEmail = (document.getElementById('ss_guardian_email')?.value || '').trim();

    if (!fullName || rut.replace(/[^0-9kK]/g, '').length < 7) {
        return toast('Ingresa tu nombre completo y un RUT válido');
    }
    if (!birth) {
        return toast('Ingresa tu fecha de nacimiento');
    }
    if (!phone || !email.includes('@')) {
        return toast('Ingresa un teléfono y correo válidos');
    }

    const age = calcAgeFromBirth(birth);
    if (age !== null && age < 18 && (!gPhone || !gEmail.includes('@'))) {
        onSummerBirthDateChange();
        return toast('Al ser menor de edad, ingresa teléfono y correo del apoderado');
    }

    goSummerStep(3);
}

function copySummerBankData() {
    const text = [
        'Nombre: Murano Puerto Montt',
        'RUT: 65.233.928-K',
        'Banco: Scotiabank',
        'Tipo de cuenta: Corriente',
        'Número de cuenta: 992666552',
        'Mail: puertomonttmurano@gmail.com',
        'Monto: $35.000'
    ].join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
            .then(() => toast('📋 Datos de transferencia copiados'))
            .catch(() => toast('Copia los datos manualmente'));
    } else {
        toast('Copia los datos manualmente');
    }
}

function compressReceiptImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Archivo de imagen inválido'));
            img.onload = () => {
                const maxSide = 1280;
                let w = img.width;
                let h = img.height;
                if (w > maxSide || h > maxSide) {
                    const ratio = Math.min(maxSide / w, maxSide / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

async function handleSummerReceiptSelect(event) {
    const file = event.target?.files?.[0];
    if (!file) return;

    try {
        summerReceiptDataUrl = await compressReceiptImage(file);
        summerReceiptFilename = file.name || 'comprobante.jpg';
        summerReceiptMime = 'image/jpeg';

        const previewImg = document.getElementById('ss-preview-img');
        const previewName = document.getElementById('ss-preview-name');
        if (previewImg) previewImg.src = summerReceiptDataUrl;
        if (previewName) previewName.textContent = summerReceiptFilename;

        document.getElementById('ss-upload-placeholder')?.classList.add('hidden');
        document.getElementById('ss-upload-preview')?.classList.remove('hidden');
        showSummerError('');
    } catch (err) {
        toast('No se pudo procesar la foto del comprobante');
    }
}

function clearSummerReceipt() {
    summerReceiptDataUrl = '';
    summerReceiptFilename = '';
    const input = document.getElementById('ss_receipt_file');
    if (input) input.value = '';
    document.getElementById('ss-upload-preview')?.classList.add('hidden');
    document.getElementById('ss-upload-placeholder')?.classList.remove('hidden');
}

function showSummerError(msg) {
    const el = document.getElementById('ss-error-msg');
    if (!el) return;
    if (!msg) {
        el.textContent = '';
        el.classList.add('hidden');
    } else {
        el.textContent = msg;
        el.classList.remove('hidden');
    }
}

async function submitSummerRegistration() {
    showSummerError('');
    if (!summerReceiptDataUrl) {
        showSummerError('Debes subir la foto de tu comprobante de pago antes de enviar.');
        return toast('Sube la foto del comprobante');
    }

    const btn = document.getElementById('ss-submit-btn');
    const origText = btn ? btn.textContent : '';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Enviando...';
    }

    const payload = {
        full_name: (document.getElementById('ss_full_name')?.value || '').trim(),
        rut: (document.getElementById('ss_rut')?.value || '').trim(),
        birth_date: (document.getElementById('ss_birth_date')?.value || '').trim(),
        phone: (document.getElementById('ss_phone')?.value || '').trim(),
        email: (document.getElementById('ss_email')?.value || '').trim(),
        guardian_phone: (document.getElementById('ss_guardian_phone')?.value || '').trim(),
        guardian_email: (document.getElementById('ss_guardian_email')?.value || '').trim(),
        receipt_filename: summerReceiptFilename,
        receipt_mime: summerReceiptMime,
        receipt_data: summerReceiptDataUrl
    };

    try {
        const res = await fetch(`${API_BASE_URL}/summer-school/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
            const msg = d.error || 'No se pudo completar la inscripción.';
            showSummerError(msg);
            toast(msg);
            return;
        }

        [1, 2, 3].forEach(n => document.getElementById(`summer-step-${n}`)?.classList.add('hidden'));
        document.getElementById('summer-stepper')?.classList.add('hidden');
        document.getElementById('summer-step-done')?.classList.remove('hidden');

        const summary = document.getElementById('ss-done-summary');
        if (summary && d.registration) {
            summary.innerHTML = `Inscripción <strong>#${d.registration.id}</strong> registrada para <strong>${escapeHtml(d.registration.full_name)}</strong> (${escapeHtml(d.registration.rut)}). El equipo de Murano PM revisará tu comprobante de $35.000.`;
        }
        toast('✅ Inscripción enviada con éxito');
    } catch (err) {
        showSummerError('Error de conexión con el servidor.');
        toast('Error de red');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
        }
    }
}

function resetSummerForm() {
    ['ss_full_name', 'ss_rut', 'ss_birth_date', 'ss_phone', 'ss_email', 'ss_guardian_phone', 'ss_guardian_email'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    clearSummerReceipt();
    onSummerBirthDateChange();
    showSummerError('');
    goSummerStep(1);
}

/**
 * --- GESTIÓN ADMIN: ESCUELA DE VERANO ---
 */

async function loadSummerRegistrations() {
    const listBox = document.getElementById('admin-summer-list');
    const statsBox = document.getElementById('admin-summer-stats');
    if (!listBox) return;

    try {
        const res = await authFetch('/summer-school/registrations');
        if (!res.ok) {
            listBox.innerHTML = '<p style="color:var(--danger); padding:10px 0;">Error cargando inscripciones.</p>';
            return;
        }
        const data = await res.json();
        const rows = data.registrations || [];

        const pending = rows.filter(r => r.status === 'PENDIENTE').length;
        const approved = rows.filter(r => r.status === 'APROBADA').length;
        const totalAmt = rows.filter(r => r.status !== 'RECHAZADA').reduce((a, r) => a + (Number(r.amount) || 35000), 0);

        if (statsBox) {
            statsBox.innerHTML = `
                <span class="ss-stat-pill">Total: <strong>${rows.length}</strong></span>
                <span class="ss-stat-pill st-pend">Pendientes: <strong>${pending}</strong></span>
                <span class="ss-stat-pill st-ok">Aprobadas: <strong>${approved}</strong></span>
                <span class="ss-stat-pill">Monto proyectado: <strong>$${totalAmt.toLocaleString('es-CL')}</strong></span>
            `;
        }

        if (rows.length === 0) {
            listBox.innerHTML = '<p style="color:var(--ink-soft); padding:14px 0;">No hay inscritos en la Escuela de Verano aún.</p>';
            return;
        }

        listBox.innerHTML = `
            <table class="f-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Participante</th>
                        <th>RUT / Edad</th>
                        <th>Contacto</th>
                        <th>Apoderado</th>
                        <th>Estado</th>
                        <th>Comprobante</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(r => `
                        <tr>
                            <td><strong>${r.id}</strong></td>
                            <td>
                                <strong>${escapeHtml(r.full_name)}</strong>
                                <div class="ss-cell-sub">Nac: ${escapeHtml(r.birth_date)}</div>
                            </td>
                            <td>
                                <div>${escapeHtml(r.rut)}</div>
                                <div class="ss-cell-sub">${r.age !== '' ? `${r.age} años` : ''}</div>
                            </td>
                            <td>
                                <div>${escapeHtml(r.phone)}</div>
                                <div class="ss-cell-sub">${escapeHtml(r.email)}</div>
                            </td>
                            <td>
                                ${r.guardian_phone || r.guardian_email
                                    ? `<div>${escapeHtml(r.guardian_phone || '')}</div><div class="ss-cell-sub">${escapeHtml(r.guardian_email || '')}</div>`
                                    : '<span class="ss-cell-sub">—</span>'}
                            </td>
                            <td>
                                <select class="f-cell-select ss-status-sel st-${String(r.status).toLowerCase()}" onchange="updateSummerStatus(${r.id}, this.value)">
                                    <option value="PENDIENTE" ${r.status === 'PENDIENTE' ? 'selected' : ''}>⏳ Pendiente</option>
                                    <option value="APROBADA" ${r.status === 'APROBADA' ? 'selected' : ''}>✅ Aprobada</option>
                                    <option value="RECHAZADA" ${r.status === 'RECHAZADA' ? 'selected' : ''}>❌ Rechazada</option>
                                </select>
                            </td>
                            <td>
                                <button type="button" class="btn-view-receipt" onclick="viewSummerReceipt(${r.id})">🖼️ Ver foto</button>
                            </td>
                            <td>
                                <button type="button" class="btn-del-row" onclick="deleteSummerRegistration(${r.id})" title="Eliminar">✕</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } catch (err) {
        listBox.innerHTML = '<p style="color:var(--danger); padding:10px 0;">Error de conexión.</p>';
    }
}

async function viewSummerReceipt(id) {
    try {
        const res = await authFetch(`/summer-school/registrations/${id}/receipt`);
        if (!res.ok) return toast('No se pudo cargar el comprobante');
        const d = await res.json();
        const modal = document.getElementById('summer-receipt-modal');
        const title = document.getElementById('summer-modal-title');
        const img = document.getElementById('summer-modal-img');
        const dl = document.getElementById('summer-modal-download');
        if (title) title.textContent = `Comprobante #${d.id} · ${d.full_name}`;
        if (img) img.src = d.receipt_data;
        if (dl) {
            dl.href = d.receipt_data || '#';
            dl.download = d.receipt_filename || `comprobante_${d.id}.jpg`;
        }
        if (modal) modal.classList.remove('hidden');
    } catch (err) {
        toast('Error de conexión');
    }
}

function closeSummerReceiptModal() {
    document.getElementById('summer-receipt-modal')?.classList.add('hidden');
    const img = document.getElementById('summer-modal-img');
    if (img) img.src = '';
}

async function updateSummerStatus(id, status) {
    try {
        const res = await authFetch(`/summer-school/registrations/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        if (!res.ok) return toast('Error actualizando estado');
        toast(`Estado actualizado a ${status}`);
        loadSummerRegistrations();
    } catch (err) {
        toast('Error de conexión');
    }
}

async function deleteSummerRegistration(id) {
    if (!confirm('¿Eliminar esta inscripción de la Escuela de Verano?')) return;
    try {
        const res = await authFetch(`/summer-school/registrations/${id}`, { method: 'DELETE' });
        if (!res.ok) return toast('Error al eliminar');
        toast('Inscripción eliminada');
        loadSummerRegistrations();
    } catch (err) {
        toast('Error de conexión');
    }
}

async function downloadSummerExcel() {
    try {
        const res = await authFetch('/summer-school/export');
        if (!res.ok) return toast('Error al generar planilla Excel');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Escuela_Verano_Murano_2027.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('📥 Planilla Excel (.xlsx) descargada');
    } catch (err) {
        toast('Error de conexión al descargar');
    }
}
