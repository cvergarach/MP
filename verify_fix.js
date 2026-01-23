// Using global fetch (Node v22)

async function verify() {
    const code = '2284-46-COT26';
    console.log(`Testing /api/details for code ${code}...`);

    try {
        const response = await fetch('http://localhost:3000/api/details', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
        });

        const data = await response.json();
        console.log('Response data:', JSON.stringify(data, null, 2));

        if (data.nombre && data.nombre !== 'No especificado') {
            console.log('✅ Verification successful! Details extracted.');
        } else {
            console.log('❌ Verification failed. Details are still missing or "No especificado".');
        }
    } catch (e) {
        console.error('Error during verification:', e.message);
    }
}

verify();
