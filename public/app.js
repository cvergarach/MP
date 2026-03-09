let settings = {
    keywords: ['leche', 'clavos', 'seguridad'],
    emails: ['cvergarach@gmail.com', 'xretamalesr@gmail.com'],
    autoSend: false,
    geminiApiKey: ''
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
    document.getElementById('geminiApiKey').value = settings.geminiApiKey || '';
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

const saveSettingsBtn = document.getElementById('saveSettings');
const geminiKeyInput = document.getElementById('geminiApiKey');
const autoSendCheckbox = document.getElementById('autoSend');

saveSettingsBtn.onclick = async () => {
    settings.autoSend = autoSendCheckbox.checked;
    settings.geminiApiKey = geminiKeyInput.value.trim();
    saveToStorage();
    const success = await syncSettingsWithBackend();
    if (success) {
        alert("Configuración guardada correctamente.");
        settingsModal.style.display = 'none';
    } else {
        alert("Error al guardar en el servidor. Revisa si el servidor está corriendo.");
    }
};

async function syncSettingsWithBackend() {
    try {
        const response = await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        return response.ok;
    } catch (e) {
        console.error("Failed to sync settings with backend", e);
        return false;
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

// --- Radical Changes (Catalog & ML) ---

window.switchView = (view) => {
    const chatView = document.getElementById('chat-view');
    const catalogView = document.getElementById('catalog-view');
    const searchArea = document.querySelector('.input-area');

    if (view === 'chat') {
        chatView.style.display = 'block';
        catalogView.style.display = 'none';
        searchArea.style.display = 'block';
        document.getElementById('btnChatView').style.backgroundColor = 'rgba(0,0,0,0.05)';
        document.getElementById('btnCatalogView').style.backgroundColor = 'transparent';
    } else if (view === 'catalog') {
        chatView.style.display = 'none';
        catalogView.style.display = 'block';
        searchArea.style.display = 'none';
        document.getElementById('btnChatView').style.backgroundColor = 'transparent';
        document.getElementById('btnCatalogView').style.backgroundColor = 'rgba(0,0,0,0.05)';
        loadCatalog();
    }
};

async function loadCatalog() {
    const container = document.getElementById('catalogContainer');
    container.innerHTML = '<div class="loading-spinner"></div>';

    try {
        const response = await fetch('/api/catalog');
        const catalog = await response.json();

        let html = '';
        for (const category in catalog) {
            html += `<h3 class="category-title" style="margin: 30px 0 15px; border-bottom: 2px solid var(--accent); padding-bottom: 10px; font-weight: 800; color: var(--text-primary); text-transform: uppercase; font-size: 0.9rem;">${category}</h3>`;
            html += `<div class="catalog-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px;">`;
            catalog[category].forEach(prod => {
                html += `
                    <div class="result-card" id="prod-${prod.model.replace(/\s+/g, '-')}">
                        <div style="font-weight: 700; font-size: 1.1rem; margin-bottom: 8px;">${prod.model}</div>
                        <div style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 12px; line-height: 1.4;">${prod.specs}</div>
                        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); pt: 10px;">
                            <span style="font-weight: 800; font-size: 1.2rem; color: var(--accent);">${prod.currency} ${prod.price.toLocaleString()}</span>
                            <div class="ai-status" style="font-size: 0.75rem; font-weight: 800; text-transform: uppercase;">Pendiente</div>
                        </div>
                        <div class="analysis-result" style="margin-top: 15px; font-size: 0.85rem; display: none; background: #fcfcfc; padding: 10px; border-radius: 8px; border: 1px dashed var(--border);"></div>
                    </div>
                `;
            });
            html += `</div>`;
        }
        container.innerHTML = html;
    } catch (e) {
        container.innerHTML = '<p>Error al cargar el catálogo.</p>';
    }
}

document.getElementById('startAnalysis').onclick = async () => {
    const startBtn = document.getElementById('startAnalysis');
    startBtn.disabled = true;
    startBtn.innerText = "Analizando catálogo...";

    const cards = document.querySelectorAll('.result-card[id^="prod-"]');
    for (const card of cards) {
        const model = card.querySelector('div').innerText;
        const statusEl = card.querySelector('.ai-status');
        const resultEl = card.querySelector('.analysis-result');

        statusEl.innerHTML = '<span class="loading-spinner" style="width:12px; height:12px; border-width:2px; display: inline-block; vertical-align: middle;"></span> Analizando...';

        try {
            const catResponse = await fetch('/api/catalog');
            const catalog = await catResponse.json();
            let productData;
            for (const cat in catalog) {
                const found = catalog[cat].find(p => p.model === model);
                if (found) { productData = found; break; }
            }

            if (!productData) continue;

            const analysisRes = await fetch('/api/analyze-product', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ product: productData })
            });
            const data = await analysisRes.json();

            if (data.analysis.status === 'error') {
                statusEl.innerText = "Error API Key";
                statusEl.style.color = "#cf222e";
                continue;
            }

            const status = data.analysis.status;
            const colors = {
                'competitivo': '#0e7a5d',
                'no_competitivo': '#cf222e',
                'incierto': '#9a6700'
            };
            const labels = {
                'competitivo': 'COMPETITIVO',
                'no_competitivo': 'NO COMPETITIVO',
                'incierto': 'DUDOSO'
            };

            statusEl.innerText = labels[status] || status.toUpperCase();
            statusEl.style.color = colors[status] || 'inherit';

            resultEl.style.display = 'block';
            resultEl.innerHTML = `
                <div style="color: #444;">
                    <div style="margin-bottom: 5px;"><strong>Razonamiento IA:</strong> ${data.analysis.reasoning}</div>
                    <div style="color: #666; font-style: italic;"><strong>💡 Recomendación:</strong> ${data.analysis.recommendation}</div>
                </div>
            `;
        } catch (e) {
            statusEl.innerText = "Error";
            statusEl.style.color = "#cf222e";
        }
    }

    startBtn.disabled = false;
    startBtn.innerText = "Reiniciar Análisis del Catálogo";
};
