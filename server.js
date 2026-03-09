const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const nodemailer = require('nodemailer');
const cron = require('node-cron');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Global settings state (in-memory for this session)
let serverSettings = {
    keywords: ['leche', 'clavos', 'seguridad'],
    emails: ['cvergarach@gmail.com', 'xretamalesr@gmail.com'],
    autoSend: false,
    geminiApiKey: ''
};

// Helper: Scrape a keyword
async function scrapeKeyword(keyword) {
    let browser;
    try {
        browser = await puppeteer.launch({
            headless: "new",
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
        });
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1920, height: 1080 });
        await page.goto('https://buscador.mercadopublico.cl/compra-agil', { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForTimeout(5000);

        let inputSelector = 'input[class*="MuiInputBase-input"]';
        try { await page.waitForSelector(inputSelector, { timeout: 5000 }); }
        catch (e) { inputSelector = 'input[type="text"]'; }

        await page.type(inputSelector, keyword);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(8000);

        const results = await page.evaluate(() => {
            const items = [];
            document.querySelectorAll('h4').forEach(h4 => {
                const card = h4.closest('.MuiPaper-root');
                if (!card) return;

                const text = card.innerText;
                const codeMatch = text.match(/(\d+-\d+-COT\d+)/);
                if (!codeMatch) return;
                const code = codeMatch[1];

                // Extract more fields from the card
                let organismo = text.match(/Publicada recibiendo cotizaciones\s*\n+.*?\n+.*?\n+(.*)/i)?.[1].trim() || 'No especificado';
                let monto = text.match(/\$\s*([\d.,]+)/)?.[0] || 'No especificado';

                // Advanced extraction
                const fechaPublicacion = text.match(/Publicada el\s*([\d\/:\s]+)/)?.[1].trim() || 'No especificado';
                const fechaCierre = text.match(/Finaliza el\s*([\d\/:\s]+)/)?.[1].trim() || 'No especificado';

                // Try to find the organism name more accurately
                const orgMatch = text.match(/Recibiendo cotizaciones\s*\n+(.*?)\n+(.*?)(?=\n|$)/i);
                let organismoNombre = orgMatch?.[1].trim() || 'No especificado';
                let organismoUnidad = orgMatch?.[2].trim() || '';

                items.push({
                    code,
                    title: h4.innerText.trim(),
                    organismo: organismoNombre + (organismoUnidad ? ` - ${organismoUnidad}` : ''),
                    monto,
                    fechaPublicacion,
                    fechaCierre,
                    link: `https://buscador.mercadopublico.cl/ficha?code=${code}`
                });
            });
            return items;
        });

        await browser.close();
        return results;
    } catch (e) {
        if (browser) await browser.close();
        console.error(`Scrape failed for ${keyword}:`, e.message);
        return [];
    }
}

// ⚙️ Configuración de Correo Real (Gmail)
// IMPORTANTE: Debes crear una "Contraseña de Aplicación" en tu cuenta de Google
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'cvergarach@gmail.com',
        pass: 'fiex-saga-bpev-ufoh'.replace(/-/g, '').replace(/\s+/g, '') // fiexsagabpevufoh
    }
});

// Persistence for Sent Offers
const SENT_OFFERS_FILE = 'sent_offers.json';
const fs = require('fs');

function loadSentOffers() {
    try {
        if (!fs.existsSync(SENT_OFFERS_FILE)) return {};
        return JSON.parse(fs.readFileSync(SENT_OFFERS_FILE));
    } catch (e) {
        console.error("Error loading sent offers:", e);
        return {};
    }
}

function saveSentOffers(data) {
    try {
        fs.writeFileSync(SENT_OFFERS_FILE, JSON.stringify(data, null, 2));
    } catch (e) {
        console.error("Error saving sent offers:", e);
    }
}

async function sendReportEmail(emails, keyword, results) {
    // 1. Filter duplicates
    const sentOffers = loadSentOffers();
    const newResults = results.filter(r => !sentOffers[r.code]);

    if (newResults.length === 0) {
        console.log(`[DEDUPLICATION] No new offers for "${keyword}". All ${results.length} were already sent.`);
        return;
    }

    console.log(`[DEDUPLICATION] Sending ${newResults.length} new offers for "${keyword}" (Filtered ${results.length - newResults.length} duplicates).`);

    const htmlBody = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 12px; color: #333;">
            <h2 style="color: #000; text-align: center;">Reporte Mercado Público AI</h2>
            <p style="text-align: center;">Resultados encontrados para: <b>${keyword}</b></p>
            <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
            ${newResults.map(r => `
                <div style="margin-bottom: 20px; padding: 15px; border: 1px solid #f9f9f9; border-radius: 8px;">
                    <div style="font-weight: bold; font-size: 16px; color: #000;">${r.title}</div>
                    <div style="color: #666; font-size: 13px; margin: 5px 0;">${r.organismo} | ${r.monto}</div>
                    <a href="${r.link}" style="display: inline-block; margin-top: 10px; color: #fff; background: #000; padding: 10px 20px; text-decoration: none; border-radius: 20px; font-size: 12px; font-weight: bold;">Ver Ficha Mercado Público</a>
                </div>
            `).join('')}
            <p style="font-size: 11px; color: #aaa; text-align: center; margin-top: 30px;">
                Este es un envío automático generado por tu asistente MP AI.
            </p>
        </div>
    `;

    const mailOptions = {
        from: '"Mercado Público AI" <cvergarach@gmail.com>',
        to: emails.join(', '),
        subject: `Nuevas Oportunidades: ${keyword}`,
        html: htmlBody
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`[OK] Correo enviado a ${emails.join(', ')} para "${keyword}"`);

        // 2. Mark as sent
        newResults.forEach(r => {
            sentOffers[r.code] = new Date().toISOString();
        });
        saveSentOffers(sentOffers);

    } catch (error) {
        console.error(`[ERROR] No se pudo enviar el correo: ${error.message}`);
        console.log("⚠️ Asegúrate de configurar tus credenciales en las primeras líneas de server.js");
    }
}

// Sweep logic
async function runFullSweep() {
    console.log("Starting full sweep of keywords...");
    for (const kw of serverSettings.keywords) {
        console.log(`Processing keyword: ${kw}`);
        const results = await scrapeKeyword(kw);
        await sendReportEmail(serverSettings.emails, kw, results);
    }
    console.log("Full sweep completed.");
}

// API: Sync settings
app.post('/api/settings', (req, res) => {
    serverSettings = { ...serverSettings, ...req.body };
    console.log("Backend settings updated. API Key set:", serverSettings.geminiApiKey ? "YES (masked: " + serverSettings.geminiApiKey.substring(0, 4) + "...)" : "NO");
    res.json({ success: true });
});

// API: Trigger sweep manually
app.post('/api/trigger-sweep', async (req, res) => {
    console.log("Manual sweep triggered from UI");
    runFullSweep(); // Async run
    res.json({ message: "Barrido iniciado. Las notificaciones se enviarán en segundo plano." });
});

// Search endpoint (UI manual search)
app.post('/api/search', async (req, res) => {
    const { keyword } = req.body;
    const results = await scrapeKeyword(keyword);
    res.json({ keyword, count: results.length, results });
});

// Mercado Libre Scraper
async function scrapeMercadoLibre(searchTerm) {
    let browser;
    try {
        browser = await puppeteer.launch({
            headless: "new",
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
        });
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1280, height: 900 });

        const encodedSearch = encodeURIComponent(searchTerm);
        await page.goto(`https://listado.mercadolibre.cl/${encodedSearch}`, { waitUntil: 'domcontentloaded', timeout: 30000 });

        // Wait for results or a reasonable time for hydration
        try {
            await page.waitForSelector('.ui-search-result__wrapper, .ui-search-layout__item, .ui-search-result, .polycard, h2', { timeout: 8000 });
        } catch (e) { }

        const results = await page.evaluate(() => {
            const items = [];
            // Try different possible result containers
            const cards = document.querySelectorAll('.ui-search-result__wrapper, .ui-search-layout__item, .ui-search-result, .polycard, [id="POLYCARD"]');

            cards.forEach((el, index) => {
                if (items.length >= 5) return;

                const title = el.querySelector('h2, h3, .ui-search-item__title, .polycard__title, .ui-search-item__group__element')?.innerText;
                const priceText = el.querySelector('.andes-money-amount__fraction, .price-tag-fraction, .ui-search-price__second-line .andes-money-amount__fraction')?.innerText;
                const link = el.querySelector('a')?.href;

                if (title && priceText) {
                    items.push({
                        title: title.trim(),
                        price: parseInt(priceText.replace(/\D/g, '')),
                        link
                    });
                }
            });

            // Fallback for different layouts
            if (items.length === 0) {
                document.querySelectorAll('h2').forEach((h2, idx) => {
                    if (items.length >= 5) return;
                    const container = h2.closest('div');
                    const price = container?.querySelector('.andes-money-amount__fraction')?.innerText;
                    if (price) {
                        items.push({
                            title: h2.innerText.trim(),
                            price: parseInt(price.replace(/\D/g, '')),
                            link: h2.closest('a')?.href
                        });
                    }
                });
            }

            return items;
        });

        if (results.length === 0) {
            const html = await page.content();
            const fs = require('fs');
            fs.writeFileSync('debug_ml_search.html', html);
        }

        await browser.close();
        return results;
    } catch (e) {
        if (browser) await browser.close();
        console.error("ML Scraper error:", e.message);
        return [];
    }
}

// AI Analysis with Gemini
async function analyzeCompetition(userProduct, mlResults) {
    const apiKey = serverSettings.geminiApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) return { status: 'error', message: 'API Key no configurada' };

    const genAI = new GoogleGenerativeAI(apiKey);
    // Standard model name for Gemini 1.5 Flash
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    console.log(`[AI] Attempting analysis for: ${userProduct.model} using gemini-1.5-flash`);

    const prompt = `
    Eres un analista experto en Mercado Libre Chile.
    Mi producto: ${userProduct.model} (${userProduct.specs}) - Precio: ${userProduct.price} ${userProduct.currency}.
    Resultados de competencia en Mercado Libre:
    ${mlResults.map((r, i) => `${i + 1}. ${r.title} - $${r.price}`).join('\n')}

    Analiza si mi producto es competitivo (precio y specs) vs lo que hay en ML.
    Responde en formato JSON estrictamente:
    {
      "status": "competitivo" | "no_competitivo" | "incierto",
      "reasoning": "Breve explicación de por qué",
      "recommendation": "Qué debería hacer"
    }
    `;

    try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();
        return JSON.parse(text.replace(/```json/g, '').replace(/```/g, '').trim());
    } catch (e) {
        console.error("Gemini Error:", e);
        return { status: 'error', message: `Error AI: ${e.message}` };
    }
}

// New Endpoints for Catalog and Analysis
const catalogData = require('./catalog.json');

app.get('/api/catalog', (req, res) => {
    res.json(catalogData);
});

app.post('/api/analyze-product', async (req, res) => {
    const { product } = req.body;
    console.log(`Analyzing product: ${product.model}`);

    const mlResults = await scrapeMercadoLibre(product.model);
    const analysis = await analyzeCompetition(product, mlResults);

    res.json({
        product,
        mlResults,
        analysis
    });
});

// Detail endpoint
app.post('/api/details', async (req, res) => {
    const { code } = req.body;
    let browser;
    try {
        browser = await puppeteer.launch({
            headless: "new",
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
        });
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1920, height: 1080 });

        await page.goto(`https://buscador.mercadopublico.cl/ficha?code=${code}`, { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForTimeout(5000);

        const details = await page.evaluate((purchaseCode) => {
            const getVal = (label) => {
                const els = Array.from(document.querySelectorAll('div, span, td, th, p, h4, h5, label, li, a'));
                const target = els.find(el => el.innerText.trim().toLowerCase() === label.toLowerCase());
                if (!target) return 'No especificado';

                let next = target.nextElementSibling;
                while (next) {
                    if (next.innerText.trim()) return next.innerText.trim();
                    next = next.nextElementSibling;
                }

                let p = target.parentElement;
                while (p && p.innerText.trim() === target.innerText.trim()) { p = p.parentElement; }
                const siblingP = p?.nextElementSibling;
                return siblingP ? siblingP.innerText.trim() : 'No especificado';
            };

            const extracted = {
                nombre: getVal('Nombre'),
                descripcion: getVal('Descripción'),
                direccion: getVal('Dirección de entrega'),
                plazo: getVal('Plazo de entrega'),
                presupuesto: getVal('Presupuesto estimado'),
                publicacion: getVal('Fecha de publicación'),
                cierre: getVal('Fecha de cierrre primer llamado'),
                tipoP: getVal('Tipo de presupuesto')
            };

            const productsResult = [];
            document.querySelectorAll('h4').forEach(h4 => {
                if (h4.innerText.toLowerCase().includes('productos solicitados')) {
                    const section = h4.closest('div').parentElement;
                    section.querySelectorAll('.sc-loAbOW').forEach(card => {
                        const txt = card.innerText;
                        const idM = txt.match(/ID:\s*(\d+)/i);
                        const qtyM = txt.match(/(\d+)\s*Unidad/i);
                        const lines = txt.split('\n').filter(l => l.trim());

                        const idText = idM ? idM[0] : 'ID:';
                        const qtyText = qtyM ? qtyM[0] : 'Unidad';
                        const start = txt.indexOf(idText);
                        const end = txt.indexOf(qtyText);

                        let d = '';
                        if (start !== -1 && end !== -1 && end > start) {
                            d = txt.substring(start + idText.length, end).trim();
                        } else {
                            d = lines.slice(2).join(' ').trim();
                        }

                        productsResult.push({
                            name: lines[0] || 'No especificado',
                            id: idM ? idM[1] : 'No especificado',
                            description: d,
                            quantity: qtyM ? qtyM[0] : 'No especificado'
                        });
                    });
                }
            });

            let qStatus = 'No especificado';
            document.querySelectorAll('h4').forEach(h4 => {
                if (h4.innerText.toLowerCase().includes('proveedores que cotizaron')) {
                    const s = h4.closest('.sc-jiurOW') || h4.parentElement.parentElement;
                    if (s) qStatus = s.innerText.replace(h4.innerText, '').trim();
                }
            });

            const docList = Array.from(document.querySelectorAll('a'))
                .filter(a => a.href && (a.href.indexOf('.pdf') !== -1 || a.href.indexOf('.doc') !== -1 || a.href.indexOf('.xlsx') !== -1))
                .map(a => a.innerText.trim());

            return {
                code: purchaseCode,
                nombre: extracted.nombre,
                descripcion: extracted.descripcion,
                direccionEntrega: extracted.direccion,
                plazoEntrega: extracted.plazo,
                presupuestoEstimado: extracted.presupuesto,
                fechaPublicacion: extracted.publicacion,
                fechaCierre: extracted.cierre,
                tipoPresupuesto: extracted.tipoP,
                items: productsResult,
                cotizacionesStatus: qStatus,
                adjuntos: docList
            };
        }, code);

        await browser.close();
        res.json(details);
    } catch (error) {
        if (browser) await browser.close();
        console.error(`Detail fetch failed for ${code}:`, error.message);
        res.status(500).json({ error: 'Detail fetch failed' });
    }
});

// Email endpoint (UI single button)
app.post('/api/send-email', (req, res) => {
    const { emails, results, keyword } = req.body;
    sendReportEmail(emails, keyword, results);
    res.json({ success: true, message: 'Simulacion enviada' });
});

// Cron Job: Run every hour
cron.schedule('0 * * * *', () => {
    if (serverSettings.autoSend) {
        console.log("[CRON] Running hourly automated sweep...");
        runFullSweep();
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
