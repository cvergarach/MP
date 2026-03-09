const fetch = require('node-fetch');

async function testML() {
    console.log("1. Testing /api/catalog...");
    try {
        const catRes = await fetch('http://localhost:3000/api/catalog');
        const catalog = await catRes.json();
        console.log(`✅ Catalog loaded. Categories: ${Object.keys(catalog).length}`);

        const firstProduct = catalog.Notebooks[0];
        console.log(`\n2. Testing /api/analyze-product for "${firstProduct.model}"...`);
        console.log("(Note: This will likely fail AI analysis if GEMINI_API_KEY is not set, but scraper should work)");

        const analyzeRes = await fetch('http://localhost:3000/api/analyze-product', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ product: firstProduct })
        });

        const data = await analyzeRes.json();
        console.log("Scraped ML Results Sample:", data.mlResults.slice(0, 2));
        console.log("AI Analysis Result:", data.analysis);

        if (data.mlResults.length > 0) {
            console.log("✅ Mercado Libre scraper is WORKING.");
        } else {
            console.log("❌ Mercado Libre scraper returned no results.");
        }

    } catch (e) {
        console.error("❌ Test failed:", e.message);
    }
}

testML();
