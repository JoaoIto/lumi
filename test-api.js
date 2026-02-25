const fs = require('fs');

async function testUpload() {
    const fileBuffer = fs.readFileSync('c:\\Users\\itofr\\Documents\\Testes\\Lumi\\docs\\3001116735-01-2024.pdf');
    const blob = new Blob([fileBuffer], { type: 'application/pdf' });
    const fd = new FormData();
    fd.append('file', blob, 'fatura.pdf');

    try {
        const res = await fetch('http://localhost:3000/faturas/upload', {
            method: 'POST',
            body: fd
        });
        const text = await res.text();
        console.log('STATUS:', res.status);
        console.log('RESPONSE:', text);
    } catch (err) {
        console.error('FETCH ERROR:', err);
    }
}
testUpload();
