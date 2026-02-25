const { execSync } = require('child_process');
const fs = require('fs');
try {
    execSync('npx prisma validate', { stdio: 'pipe' });
    console.log('Valid!');
} catch (e) {
    fs.writeFileSync('error.json', JSON.stringify({ stderr: e.stderr.toString(), stdout: e.stdout.toString() }));
}
