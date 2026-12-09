document.addEventListener('DOMContentLoaded', () => {
    const rawDataInput = document.getElementById('raw-data');
    const processBtn = document.getElementById('process-btn');
    const clearBtn = document.getElementById('clear-btn');
    const formatRadios = document.getElementsByName('format');
    const tableHead = document.getElementById('table-head');
    const tableBody = document.getElementById('table-body');
    const accountCounter = document.getElementById('account-counter');
    const copyBtn = document.getElementById('copy-btn');
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');
    const toastActionIcon = document.getElementById('toast-action-icon');

    // Mapeo de columnas esperadas según el formato
    const headersF1 = [
        'Login Email', 
        'Mail Password', 
        'Date of Birth', 
        'Empty', 
        'PS Email', 
        'PS Password', 
        'Backup Codes', 
        '2FA Google'
    ];
    
    const headersF2 = [
        'Email', 
        'Mail Password', 
        'Date of Birth', 
        'ID', 
        'PS Email', 
        'PS Password', 
        'Backup Codes', 
        '2FA Google'
    ];

    const headersF3 = [
        'Backup Codes', 
        '2FA Google', 
        'ID'
    ];

    const headersF4 = [
        'Email',
        'Password',
        'Backup Codes',
        '2FA Google'
    ];

    let currentParsedData = [];
    let currentFormat = '1';
    let toastTimeout = null;

    function processData() {
        const rawText = rawDataInput.value;
        if (!rawText.trim()) {
            showToast('Por favor, ingresa los datos en crudo para procesar', 'bx-error', true);
            rawDataInput.focus();
            return;
        }

        let selectedFormat = '1';
        for (const radio of formatRadios) {
            if (radio.checked) {
                selectedFormat = radio.value;
                break;
            }
        }

        try {
            const parsedData = parseData(rawText, selectedFormat);
            
            if (parsedData.length === 0) {
                showToast('No se detectaron cuentas. Revisa el formato seleccionado', 'bx-error', true);
                return;
            }

            // Guardar datos en el estado para el botón de copiar
            currentParsedData = parsedData;
            currentFormat = selectedFormat;

            // Renderizar la tabla de previsualización
            renderTable(parsedData, selectedFormat);
            
            // Actualizar contador y mostrar botón de copiar
            accountCounter.innerHTML = `<i class='bx bx-user-check'></i> ${parsedData.length} ${parsedData.length === 1 ? 'cuenta' : 'cuentas'}`;
            copyBtn.style.display = 'flex';
            showToast('¡Datos procesados con éxito!', 'bx-check-double');
            
        } catch (error) {
            console.error(error);
            showToast('Error al procesar los datos. Revisa el formato', 'bx-x-circle', true);
        }
    }

    processBtn.addEventListener('click', processData);

    // Atajo Ctrl+Enter para procesar
    rawDataInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            processData();
        }
    });

    // Botón de limpiar
    clearBtn.addEventListener('click', () => {
        rawDataInput.value = '';
        tableHead.innerHTML = '';
        tableBody.innerHTML = '';
        currentParsedData = [];
        copyBtn.style.display = 'none';
        accountCounter.innerHTML = `<i class='bx bx-user-check'></i> 0 cuentas`;
        rawDataInput.focus();
        showToast('Campos vaciados', 'bx-trash');
    });

    copyBtn.addEventListener('click', async () => {
        if (currentParsedData.length === 0) return;
        
        try {
            // Generar el string TSV para Excel
            const tsvString = generateTSV(currentParsedData, currentFormat);
            
            // Copiar al portapapeles
            await copyToClipboard(tsvString);
            
            // Mostrar toast
            showToast('¡Copiado a Excel exitosamente!', 'bx-clipboard');
        } catch (error) {
            console.error('Error al copiar:', error);
            showToast('No se pudo copiar al portapapeles', 'bx-x-circle', true);
        }
    });

    function copyToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise((resolve, reject) => {
            const tempArea = document.createElement('textarea');
            tempArea.value = text;
            tempArea.style.position = 'fixed';
            tempArea.style.left = '-9999px';
            tempArea.style.top = '0';
            document.body.appendChild(tempArea);
            tempArea.focus();
            tempArea.select();
            try {
                const success = document.execCommand('copy');
                tempArea.remove();
                if (success) resolve();
                else reject(new Error('execCommand falló'));
            } catch (err) {
                tempArea.remove();
                reject(err);
            }
        });
    }

    function showToast(message = '¡Copiado a Excel exitosamente!', iconClass = 'bx-clipboard', isError = false) {
        if (toast) {
            if (toastMessage) toastMessage.textContent = message;
            toast.classList.toggle('toast-error', isError);
            if (toastIcon) {
                toastIcon.className = isError ? 'bx bx-error-circle' : 'bx bx-check-circle';
            }
            if (toastActionIcon) {
                toastActionIcon.className = iconClass ? `bx ${iconClass}` : '';
                toastActionIcon.style.display = iconClass ? 'inline-block' : 'none';
            }
            toast.classList.add('show');
            clearTimeout(toastTimeout);
            toastTimeout = setTimeout(() => {
                toast.classList.remove('show');
            }, isError ? 4000 : 3000);
        }
    }

    function parseData(text, format) {
        if (format === '1') {
            return parseFormat1(text);
        } else if (format === '2') {
            return parseFormat2(text);
        } else if (format === '3') {
            return parseFormat3(text);
        } else if (format === '4') {
            return parseFormat4(text);
        }
        return [];
    }

    function parseFormat1(text) {
        // Formato 1: Cada cuenta tiene la estructura "Playstation login email: ..."
        // Separamos el bloque completo en chunks usando esa misma cadena como delimitador (lookahead para no perderla)
        const parts = text.split(/(?=Playstation login email:)/i).filter(chunk => chunk.trim() !== '');
        
        return parts.map(part => {
            const lines = part.split('\n').map(l => l.trim());
            const textToSearch = lines.join('\n');
            
            // Extracción con Expresiones Regulares
            const emailMatch = textToSearch.match(/Playstation login email:\s*(.+)/i);
            const psPassMatch = textToSearch.match(/Playstation login password:\s*(.+)/i);
            const mailPassMatch = textToSearch.match(/Mail password:\s*(.+)/i);
            const dobMatch = textToSearch.match(/Date of Birth:\s*(.+)/i);
            const fa2Match = textToSearch.match(/2FA \(Google\):\s*(.+)/i);
            const backupMatch = textToSearch.match(/2FA backup codes:\s*(.+)/i);

            // Manejo de variables faltantes (fallback a '[N/A]')
            const emailValue = emailMatch ? emailMatch[1].trim() : '[N/A]';
            
            return {
                email: emailValue,
                mailPass: mailPassMatch ? mailPassMatch[1].trim() : '[N/A]',
                dob: dobMatch ? dobMatch[1].trim() : '[N/A]',
                empty: '', // Celda vacía requerida
                psEmail: emailValue, // Se repite el email
                psPass: psPassMatch ? psPassMatch[1].trim() : '[N/A]',
                backupCodes: backupMatch ? backupMatch[1].trim() : '[N/A]',
                fa2: fa2Match ? fa2Match[1].trim() : '[N/A]'
            };
        });
    }

    function parseFormat2(text) {
        // Formato 2: Las cuentas suelen venir en bloques separados por múltiples saltos de línea
        let chunks = text.split(/\n\s*\n/).filter(chunk => chunk.trim() !== '');
        
        // Si no hay saltos de línea dobles, intentamos inferir cortes asumiendo que "2fa Google Authenticator" + [código] es el fin
        if (chunks.length === 1 && text.split('\n').length > 18) {
            const lines = text.split('\n').map(l => l.trim()).filter(l => l !== '');
            const newChunks = [];
            let currentChunk = [];
            for (let i = 0; i < lines.length; i++) {
                currentChunk.push(lines[i]);
                // Si la línea ANTERIOR fue el título del 2FA, esta línea es el código y corta la cuenta
                if (lines[i-1] && lines[i-1].toLowerCase().includes('2fa google authenticator')) {
                    newChunks.push(currentChunk.join('\n'));
                    currentChunk = [];
                }
            }
            if (currentChunk.length > 0) newChunks.push(currentChunk.join('\n'));
            chunks = newChunks;
        }
        
        return chunks.map(chunk => {
            const lines = chunk.split('\n').map(l => l.trim()).filter(l => l !== '');
            
            let id = '[N/A]';
            let email = '[N/A]';
            let psPass = '[N/A]';
            let mailPass = '[N/A]';
            let dob = '[N/A]';
            let backupCodes = [];
            let fa2 = '[N/A]';
            
            // Encontrar índice de PS password para usar como ancla de posiciones relativas
            const psPassIndex = lines.findIndex(l => l.toUpperCase().startsWith('PS:'));
            
            if (psPassIndex !== -1) {
                psPass = lines[psPassIndex].replace(/^PS:\s*/i, '').trim();
                
                if (psPassIndex > 0 && lines[psPassIndex - 1].includes('@')) {
                    email = lines[psPassIndex - 1];
                }
                if (psPassIndex > 1) {
                    id = lines[psPassIndex - 2];
                }
                if (psPassIndex + 1 < lines.length) {
                    mailPass = lines[psPassIndex + 1];
                }
                if (psPassIndex + 2 < lines.length) {
                    dob = lines[psPassIndex + 2];
                    dob = dob.replace(/\./g, '/'); // Transformar XX.XX.XXXX a XX/XX/XXXX
                }
            } else {
                // Fallbacks usando regex si no se encontró el ancla
                const emailLine = lines.find(l => l.includes('@'));
                if (emailLine) email = emailLine;
                
                const dobLine = lines.find(l => /^\d{2}[./]\d{2}[./]\d{4}$/.test(l));
                if (dobLine) dob = dobLine.replace(/\./g, '/');
                
                // Asumir que la primera línea que no es email es ID
                if (lines[0] && !lines[0].includes('@')) id = lines[0];
            }
            
            // Extraer Backup Codes y 2FA
            const backupHeaderIndex = lines.findIndex(l => l.toLowerCase().includes('backup code'));
            const fa2HeaderIndex = lines.findIndex(l => l.toLowerCase().includes('2fa google authenticator'));
            
            if (backupHeaderIndex !== -1) {
                let endIndex = fa2HeaderIndex !== -1 ? fa2HeaderIndex : lines.length;
                for (let i = backupHeaderIndex + 1; i < endIndex; i++) {
                    if (lines[i] && lines[i].trim() !== '') {
                        backupCodes.push(lines[i].trim());
                    }
                }
            }
            
            if (fa2HeaderIndex !== -1 && fa2HeaderIndex + 1 < lines.length) {
                fa2 = lines[fa2HeaderIndex + 1].trim();
            }
            
            return {
                email: email,
                mailPass: mailPass,
                dob: dob,
                id: id,
                psEmail: email, // Repite email
                psPass: psPass,
                backupCodes: backupCodes.length > 0 ? backupCodes.join(',') : '[N/A]',
                fa2: fa2
            };
        });
    }

    function parseFormat3(text) {
        const lines = text.split('\n').map(l => l.trim()).filter(l => l !== '');
        if (lines.length === 0) return [];

        function is2FALine(line, nextLine) {
            const clean = line.replace(/^(2fa|google authenticator).*?:\s*/i, '').trim();
            if (nextLine) {
                const nextClean = nextLine.replace(/^(2fa|google authenticator).*?:\s*/i, '').trim();
                if (nextClean.length >= 30 && /^[A-Za-z0-9]+$/.test(nextClean)) {
                    return false;
                }
            }
            return (clean.length >= 24 && !clean.includes(' ') && /^[A-Za-z0-9]+$/.test(clean)) ||
                   line.toLowerCase().includes('2fa');
        }

        const twoFAIndices = [];
        for (let i = 0; i < lines.length; i++) {
            if (is2FALine(lines[i], lines[i + 1])) {
                twoFAIndices.push(i);
            }
        }

        // Si se detectaron una o varias claves 2FA, estructuramos cada cuenta
        if (twoFAIndices.length > 0) {
            return twoFAIndices.map((twoFAIndex, idx) => {
                let id = '[N/A]';
                // La línea inmediatamente anterior al 2FA es el ID
                if (twoFAIndex > 0) {
                    id = lines[twoFAIndex - 1].replace(/^(id|cuenta|usuario):\s*/i, '').trim();
                }

                let fa2 = lines[twoFAIndex].replace(/^(2fa|google authenticator).*?:\s*/i, '').trim();

                // Los códigos de respaldo van desde twoFAIndex + 1 hasta el próximo ID (o fin del texto)
                const nextIDIndex = (idx + 1 < twoFAIndices.length) ? twoFAIndices[idx + 1] - 1 : lines.length;
                const rawCodes = lines.slice(twoFAIndex + 1, nextIDIndex);

                const backupCodes = rawCodes.filter(line => {
                    const lower = line.toLowerCase();
                    return !lower.startsWith('backup code') && !lower.startsWith('backup:');
                }).map(code => code.replace(/^[-*•]\s*/, '').trim()).filter(c => c !== '');

                return {
                    backupCodes: backupCodes.length > 0 ? backupCodes.join(', ') : '[N/A]',
                    fa2: fa2 || '[N/A]',
                    id: id || '[N/A]'
                };
            });
        }

        // Fallback: Si no hay coincidencia 2FA estricta, separar por bloques vacíos o bloque único
        let chunks = text.split(/\n\s*\n/).filter(c => c.trim() !== '');
        return chunks.map(chunk => {
            const chunkLines = chunk.split('\n').map(l => l.trim()).filter(l => l !== '');
            const id = chunkLines[0] ? chunkLines[0].replace(/^(id|cuenta|usuario):\s*/i, '').trim() : '[N/A]';
            const fa2 = chunkLines[1] ? chunkLines[1].replace(/^(2fa|google authenticator).*?:\s*/i, '').trim() : '[N/A]';
            const backupCodes = chunkLines.slice(2).filter(line => {
                const lower = line.toLowerCase();
                return !lower.startsWith('backup code') && !lower.startsWith('backup:');
            }).map(code => code.replace(/^[-*•]\s*/, '').trim()).filter(c => c !== '');

            return {
                backupCodes: backupCodes.length > 0 ? backupCodes.join(', ') : '[N/A]',
                fa2: fa2,
                id: id
            };
        });
    }

    function parseFormat4(text) {
        // Formato 4 (Compras): Recibe filas de Excel de 7 columnas y conserva columnas 0 (Email), 2 (Password), 4 (Backup Codes) y 5 (2FA Google)
        const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
        if (lines.length === 0) return [];

        return lines.map(line => {
            let cols;
            if (line.includes('\t')) {
                cols = line.trim().split('\t').map(c => c.trim());
            } else {
                cols = line.trim().split(/\s{2,}/).map(c => c.trim());
            }

            return {
                email: cols[0] || '[N/A]',
                password: cols[2] || '[N/A]',
                backupCodes: cols[4] || '[N/A]',
                fa2: cols[5] || '[N/A]'
            };
        });
    }

    function renderTable(data, format) {
        tableHead.innerHTML = '';
        tableBody.innerHTML = '';

        let headers;
        if (format === '1') {
            headers = headersF1;
        } else if (format === '2') {
            headers = headersF2;
        } else if (format === '3') {
            headers = headersF3;
        } else {
            headers = headersF4;
        }
        
        headers.forEach(h => {
            const th = document.createElement('th');
            th.innerText = h;
            tableHead.appendChild(th);
        });

        data.forEach(row => {
            const tr = document.createElement('tr');
            
            let values;
            if (format === '1') {
                values = [row.email, row.mailPass, row.dob, row.empty, row.psEmail, row.psPass, row.backupCodes, row.fa2];
            } else if (format === '2') {
                values = [row.email, row.mailPass, row.dob, row.id, row.psEmail, row.psPass, row.backupCodes, row.fa2];
            } else if (format === '3') {
                values = [row.backupCodes, row.fa2, row.id];
            } else {
                values = [row.email, row.password, row.backupCodes, row.fa2];
            }
                
            values.forEach(val => {
                const td = document.createElement('td');
                // Asignar el valor. Si está vacío (celda vacía), mostrará nada, lo cual es correcto
                td.innerText = val === '' ? '' : val;
                tr.appendChild(td);
            });
            
            tableBody.appendChild(tr);
        });
    }

    function generateTSV(data, format) {
        // Generar un string donde cada columna está separada por \t y cada fila por \n
        return data.map(row => {
            let rowValues;
            if (format === '1') {
                rowValues = [row.email, row.mailPass, row.dob, row.empty, row.psEmail, row.psPass, row.backupCodes, row.fa2];
            } else if (format === '2') {
                rowValues = [row.email, row.mailPass, row.dob, row.id, row.psEmail, row.psPass, row.backupCodes, row.fa2];
            } else if (format === '3') {
                rowValues = [row.backupCodes, row.fa2, row.id];
            } else {
                rowValues = [row.email, row.password, row.backupCodes, row.fa2];
            }
            return rowValues.join('\t');
        }).join('\n');
    }
});
