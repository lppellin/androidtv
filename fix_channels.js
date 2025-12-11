const fs = require('fs');
const path = 'channels.json';

try {
    let content = fs.readFileSync(path, 'utf8');
    // Remove assignment and semicolon
    content = content.replace('CHANNELS =', '').replace(';', '').trim();

    // Use eval to parse the JS array literal
    // wrap in parentheses to ensure it's treated as an expression if needed, though for array it's fine
    const data = eval(content);

    // Convert to pretty JSON
    const jsonContent = JSON.stringify(data, null, 2);

    fs.writeFileSync(path, jsonContent);
    console.log('Successfully converted channels.json to valid JSON.');
} catch (err) {
    console.error('Error:', err);
}
