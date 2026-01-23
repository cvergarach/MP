// Using global fetch (Node v22)

async function verifyAll() {
    const keyword = 'notebook';
    console.log(`1. Testing /api/search for keyword "${keyword}"...`);

    try {
        const searchRes = await fetch('http://localhost:3000/api/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keyword })
        });

        const searchData = await searchRes.json();
        if (searchData.results && searchData.results.length > 0) {
            const first = searchData.results[0];
            console.log('Search Result Sample:', JSON.stringify(first, null, 2));
            if (first.fechaCierre && first.monto) {
                console.log('✅ Search results include expanded fields (Cierre, Monto).');
            }
        }

        const code = searchData.results?.[0]?.code || '2284-46-COT26';
        console.log(`\n2. Testing /api/details for code ${code}...`);

        const detailRes = await fetch('http://localhost:3000/api/details', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
        });

        const detailData = await detailRes.json();
        console.log('Detail Response data (subset):', {
            nombre: detailData.nombre,
            descripcion: detailData.descripcion?.substring(0, 50) + '...',
            items: detailData.items?.length,
            adjuntos: detailData.adjuntos?.length,
            direccionEntrega: detailData.direccionEntrega
        });

        if (detailData.items && detailData.items.length > 0) {
            console.log('✅ Detail view include items table.');
        }
        if (detailData.direccionEntrega && detailData.direccionEntrega !== 'No especificado') {
            console.log('✅ Detail view includes Delivery Address.');
        }

    } catch (e) {
        console.error('Error during verification:', e.message);
    }
}

verifyAll();
