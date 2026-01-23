const puppeteer = require('puppeteer');
const fs = require('fs');

async function debugSearch() {
    const keyword = 'notebook';
    console.log(`Searching for "${keyword}"...`);

    const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
    });
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1920, height: 1080 });

    try {
        await page.goto('https://buscador.mercadopublico.cl/compra-agil', { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForTimeout(5000);

        let inputSelector = 'input[class*="MuiInputBase-input"]';
        try { await page.waitForSelector(inputSelector, { timeout: 5000 }); }
        catch (e) { inputSelector = 'input[type="text"]'; }

        await page.type(inputSelector, keyword);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(10000);

        const content = await page.evaluate(() => document.body.innerText);
        const html = await page.evaluate(() => document.body.innerHTML);

        fs.writeFileSync('debug_search_content.txt', content);
        fs.writeFileSync('debug_search_html.html', html);

        console.log('Search content saved to debug_search_content.txt and debug_search_html.html');

    } catch (e) {
        console.error('Error during search:', e.message);
    } finally {
        await browser.close();
    }
}

debugSearch().catch(console.error);
