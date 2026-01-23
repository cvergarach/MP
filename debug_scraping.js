const puppeteer = require('puppeteer');
const fs = require('fs');

async function debug() {
    const code = '2284-46-COT26';
    console.log(`Navigating to https://buscador.mercadopublico.cl/ficha?code=${code}`);

    const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
    });
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1920, height: 1080 });

    try {
        await page.goto(`https://buscador.mercadopublico.cl/ficha?code=${code}`, { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForTimeout(5000);

        const content = await page.evaluate(() => document.body.innerText);
        const html = await page.evaluate(() => document.body.innerHTML);

        fs.writeFileSync('debug_content.txt', content);
        fs.writeFileSync('debug_html.html', html);

        console.log('Content saved to debug_content.txt and debug_html.html');

        // Try to find fields to verify selectors
        const details = await page.evaluate(() => {
            const findField = (label) => {
                const elements = Array.from(document.querySelectorAll('div, span, td, th, p'));
                const element = elements.find(el => el.innerText.trim() === label);
                if (element) {
                    // Often the value is in the next sibling or a parent's sibling
                    return element.nextElementSibling?.innerText || element.parentElement?.nextElementSibling?.innerText || 'Not found via sibling';
                }
                return 'Label not found';
            };
            return {
                nombre: findField('Nombre'),
                descripcion: findField('Descripción'),
                presupuesto: findField('Presupuesto estimado')
            };
        });
        console.log('Detected fields:', details);

    } catch (e) {
        console.error('Error during navigation:', e.message);
    } finally {
        await browser.close();
    }
}

debug().catch(console.error);
