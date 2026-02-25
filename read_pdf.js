const fs = require('fs');
const pdf = require('pdf-parse');

async function extract() {
    try {
        const dataBuffer = fs.readFileSync('docs/Teste Prático - Dev Full Stack - Lumi 24-02.pdf');
        const data = await pdf(dataBuffer);
        fs.writeFileSync('docs/challenge.txt', data.text);
        console.log("PDF extracted.");
    } catch (e) {
        console.error("Failed", e);
    }
}
extract();
