// State Management
let settings = {
    keywords: ['leche', 'clavos', 'seguridad'],
    emails: ['cvergarach@gmail.com', 'xretamalesr@gmail.com'],
    autoSend: false
};

let searchHistory = [];

// DOM Elements
const chatContainer = document.getElementById('chatContainer');
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const welcomeScreen = document.getElementById('welcomeScreen');
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menuToggle');
const historyContainer = document.getElementById('historyContainer');
const settingsModal = document.getElementById('settingsModal');
const openSettings = document.getElementById('openSettings');
const closeSettings = document.getElementById('closeSettings');
const keywordTags = document.getElementById('keywordTags');
const emailTags = document.getElementById('emailTags');
const addKeyword = document.getElementById('addKeyword');
const addEmail = document.getElementById('addEmail');
const saveSettings = document.getElementById('saveSettings');
const detailModal = document.getElementById('detailModal');
const closeModal = document.getElementById('closeModal');
const modalBody = document.getElementById('modalBody');

// Info Modal Elements
const xiceBrandBtn = document.getElementById('xiceBrandBtn');
const infoModal = document.getElementById('infoModal');
const closeInfo = document.getElementById('closeInfo');

// Load settings from localStorage
function loadSettings() {
    const saved = localStorage.getItem('mp_settings');
    if (saved) settings = JSON.parse(saved);
    renderSettings();
}

function saveToStorage() {
    localStorage.setItem('mp_settings', JSON.stringify(settings));
}

// UI Handlers
menuToggle.onclick = () => sidebar.classList.toggle('active');

openSettings.onclick = () => {
    renderSettings();
    settingsModal.style.display = 'flex';
};

closeSettings.onclick = () => settingsModal.style.display = 'none';

// Info Modal Handlers
const xiceBrandBtnMobile = document.getElementById('xiceBrandBtnMobile');

if (xiceBrandBtn) {
    xiceBrandBtn.onclick = () => {
        infoModal.style.display = 'flex';
    };
}

if (xiceBrandBtnMobile) {
    xiceBrandBtnMobile.onclick = () => {
        infoModal.style.display = 'flex';
    };
}

if (closeInfo) {
    closeInfo.onclick = () => infoModal.style.display = 'none';
}

function renderSettings() {
    keywordTags.innerHTML = settings.keywords.map((k, i) => `
        <div class="tag">${k} <span class="tag-remove" onclick="removeTag('keywords', ${i})">&times;</span></div>
    `).join('');

    emailTags.innerHTML = settings.emails.map((e, i) => `
        <div class="tag">${e} <span class="tag-remove" onclick="removeTag('emails', ${i})">&times;</span></div>
    `).join('');

    document.getElementById('autoSend').checked = settings.autoSend;
}

window.removeTag = (type, index) => {
    settings[type].splice(index, 1);
    renderSettings();
};

addKeyword.onclick = () => {
    const val = document.getElementById('newKeyword').value.trim();
    if (val) {
        settings.keywords.push(val);
        document.getElementById('newKeyword').value = '';
        renderSettings();
    }
};

addEmail.onclick = () => {
    const val = document.getElementById('newEmail').value.trim();
    if (val) {
        settings.emails.push(val);
        document.getElementById('newEmail').value = '';
        renderSettings();
    }
};

saveSettings.onclick = async () => {
    settings.autoSend = document.getElementById('autoSend').checked;
    saveToStorage();
    await syncSettingsWithBackend();
    settingsModal.style.display = 'none';
};

async function syncSettingsWithBackend() {
    try {
        await fetch('http://localhost:3000/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
    } catch (e) {
        console.error("Failed to sync settings with backend");
    }
}

document.getElementById('triggerSweep').onclick = async () => {
    const btn = document.getElementById('triggerSweep');
    const originalText = btn.innerText;
    btn.innerText = "Enviando...";
    btn.disabled = true;

    try {
        const response = await fetch('http://localhost:3000/api/trigger-sweep', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        const data = await response.json();
        alert(data.message || "Barrido completado");
    } catch (e) {
        alert("Error al ejecutar el barrido.");
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
};

// Search Logic
searchForm.onsubmit = async (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (query) await performSearch(query);
};

window.searchExample = (query) => {
    performSearch(query);
};

async function performSearch(query) {
    if (welcomeScreen) welcomeScreen.style.display = 'none';
    searchInput.value = '';

    // Add user message
    addMessage(query, 'user');

    // Add AI loading message
    const aiMsgId = 'ai_' + Date.now();
    addMessage('Buscando en Mercado Público...', 'system', aiMsgId);

    try {
        const response = await fetch('http://localhost:3000/api/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keyword: query })
        });

        const data = await response.json();
        updateAiMessage(aiMsgId, data);
        addToHistory(query);
    } catch (error) {
        updateAiMessage(aiMsgId, { error: 'Error en la búsqueda' });
    }
}

function addMessage(content, role, id = null) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role}-msg`;
    if (id) msgDiv.id = id;

    msgDiv.innerHTML = `
        <div class="message-content">
            <div class="avatar ${role}-avatar">${role === 'user' ? 'U' : 'AI'}</div>
            <div class="text">
                ${role === 'user' ? `<p>${content}</p>` : content}
            </div>
        </div>
    `;
    chatContainer.appendChild(msgDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function updateAiMessage(id, data) {
    const msgDiv = document.getElementById(id);
    const textDiv = msgDiv.querySelector('.text');

    if (data.error) {
        textDiv.innerHTML = `<p style="color: #ff4d4d;">${data.error}</p>`;
        return;
    }

    const { results, count, keyword } = data;

    textDiv.innerHTML = `
        <p>He encontrado <strong>${count}</strong> resultados para "${keyword}":</p>
        <div class="results-grid">
            ${results.map(r => `
                <div class="result-card">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                        <span class="card-code">${r.code}</span>
                        <span class="status-badge" style="background: rgba(16, 163, 127, 0.1); color: #0e7a5d; border: 1px solid rgba(16, 163, 127, 0.2); font-weight: 700;">${r.monto}</span>
                    </div>
                    <div class="card-title" style="margin-bottom: 12px; font-weight: 600;">${r.title}</div>
                    <div style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 10px;">
                        <div style="margin-bottom: 4px;"><strong>Org:</strong> ${r.organismo}</div>
                        <div style="display: flex; gap: 15px;">
                            <span><strong>Cierre:</strong> ${r.fechaCierre || 'N/A'}</span>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: flex-end; margin-top: auto;">
                        <button class="sidebar-btn" onclick="showDetails('${r.code}')" style="padding: 6px 12px; font-size: 0.75rem; width: auto; background: rgba(255,255,255,0.05);">
                            Ver más detalles
                        </button>
                    </div>
                </div>
            `).join('')}
        </div>
        <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button class="sidebar-btn" onclick="sendToEmails(${JSON.stringify(results).replace(/"/g, '&quot;')}, '${keyword}')" style="background: #ffffff; width: auto; color: #000000; font-weight: 600;">
                Enviar reporte por correo
            </button>
        </div>
    `;
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

window.sendToEmails = async (results, keyword) => {
    if (settings.emails.length === 0) {
        alert("Configura al menos un correo en los ajustes.");
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                emails: settings.emails,
                results: results,
                keyword: keyword
            })
        });
        const data = await response.json();
        alert("Reporte enviado correctamente a: " + settings.emails.join(', '));
    } catch (e) {
        alert("Error al enviar el correo.");
    }
};

window.showDetails = async (code) => {
    detailModal.style.display = 'flex';
    modalBody.innerHTML = `
        <div class="loading-spinner"></div>
        <p style="text-align: center; margin-top: 10px;">Consultando ficha completa...</p>
    `;

    try {
        const response = await fetch('http://localhost:3000/api/details', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
        });
        const data = await response.json();
        modalBody.innerHTML = `
            <div style="margin-bottom: 20px;">
                <h2 style="font-size: 1.5rem; margin-bottom: 5px;">${data.nombre}</h2>
                <div style="color: var(--accent); font-weight: 600; font-size: 1.1rem;">${data.code}</div>
            </div>

            <div class="detail-section">
                <h4>Descripción</h4>
                <div class="detail-content">${data.descripcion}</div>
            </div>

            <div class="detail-grid">
                <div class="detail-item">
                    <label>Presupuesto Estimado</label>
                    <div>${data.presupuestoEstimado}</div>
                </div>
                <div class="detail-item">
                    <label>Plazo de entrega</label>
                    <div>${data.plazoEntrega}</div>
                </div>
                <div class="detail-item">
                    <label>Fecha de publicación</label>
                    <div>${data.fechaPublicacion}</div>
                </div>
                <div class="detail-item">
                    <label>Fecha de cierre</label>
                    <div>${data.fechaCierre}</div>
                </div>
                <div class="detail-item">
                    <label>Tipo de Presupuesto</label>
                    <div>${data.tipoPresupuesto}</div>
                </div>
                <div class="detail-item" style="grid-column: span 2;">
                    <label>Dirección de Entrega</label>
                    <div>${data.direccionEntrega}</div>
                </div>
            </div>

            ${data.items && data.items.length > 0 ? `
            <div class="detail-section">
                <h4>Productos Solicitados</h4>
                <div class="items-list">
                    ${data.items.map(item => `
                        <div class="item-entry">
                            <div style="font-weight: 700; color: var(--accent); margin-bottom: 5px;">${item.name}</div>
                            <div style="font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 5px;">ID: ${item.id}</div>
                            <div style="font-size: 0.85rem; line-height: 1.4; margin-bottom: 8px;">${item.description}</div>
                            <div style="font-weight: 600; font-size: 0.85rem;">${item.quantity}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}

            <div class="detail-section">
                <h4>Listado de proveedores que cotizaron</h4>
                <div class="detail-content" style="background: rgba(16, 163, 127, 0.03); border: 1px solid rgba(16, 163, 127, 0.1);">
                    ${data.cotizacionesStatus}
                </div>
            </div>

            ${data.adjuntos && data.adjuntos.length > 0 ? `
            <div class="detail-section">
                <h4>Archivos Adjuntos</h4>
                <div class="adjuntos-container">
                    ${data.adjuntos.map(adj => `<div class="adjunto-tag">${adj}</div>`).join('')}
                </div>
            </div>
            ` : ''}

            <div style="margin-top: 30px; text-align: center;">
                <a href="https://buscador.mercadopublico.cl/ficha?code=${data.code}" target="_blank" class="sidebar-btn" style="display: inline-block; width: auto; background: #00ff95; color: #000; font-weight: bold; padding: 10px 20px;">
                    Ver Ficha Oficial en Mercado Público
                </a>
            </div>
        `;
    } catch (e) {
        modalBody.innerHTML = '<p>Error al cargar detalles. Mercado Público podría estar bloqueado temporalmente.</p>';
    }
};

closeModal.onclick = () => detailModal.style.display = 'none';

function addToHistory(query) {
    if (!searchHistory.includes(query)) {
        searchHistory.unshift(query);
        renderHistory();
    }
}

function renderHistory() {
    historyContainer.innerHTML = '<div class="sidebar-label">Reciente</div>' +
        searchHistory.slice(0, 10).map(h => `
            <button class="sidebar-btn" onclick="performSearch('${h}')">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${h}</span>
            </button>
        `).join('');
}

// Init
loadSettings();
renderHistory();
