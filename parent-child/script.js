document.addEventListener('DOMContentLoaded', () => {
    initParentChild();
});

function initParentChild() {
    const rawInput = document.getElementById('raw-data');
    const passwordStackInput = document.getElementById('password-stack');
    const stackCounter = document.getElementById('stack-counter');
    const processBtn = document.getElementById('process-btn');
    const clearBtn = document.getElementById('clear-btn');
    const formatRadios = document.getElementsByName('format');
    const childDateInput = document.getElementById('child-date-input');
    const datePresetBtns = document.querySelectorAll('.date-preset-btn');
    const dateConfigBox = document.getElementById('date-config-box');
    const accountCounter = document.getElementById('account-counter');
    const outputArea = document.getElementById('output-text');
    const cachedEmailsInput = document.getElementById('cached-emails');
    const cachedPasswordsInput = document.getElementById('cached-passwords');
    const cachedEmailsCount = document.getElementById('cached-emails-count');
    const cachedPasswordsCount = document.getElementById('cached-passwords-count');
    const restorePasswordsBtn = document.getElementById('restore-passwords-btn');
    const copyBtn = document.getElementById('copy-btn');
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');
    const toastActionIcon = document.getElementById('toast-action-icon');

    const STACK_STORAGE_KEY = 'gamerLabParentChildPasswords';
    const DATE_PRESET_STORAGE_KEY = 'gamerLabParentChildDatePreset';
    const ACTIVE_CACHE_STORAGE_KEY = 'gamerLabParentChildActiveCache';

    let toastTimeout = null;
    let activeCache = null;

    // 1. Inicializar las fechas automáticas para Hijas (+4 d, +15 d, +30 d con -18 años respecto a fecha futura)
    function calculateChildDate(offsetDays = 30, baseDate = new Date()) {
        const futureDate = new Date(
            baseDate.getFullYear(),
            baseDate.getMonth(),
            baseDate.getDate() + offsetDays
        );

        // Restar 18 años a la fecha futura (en dic 2026 -> 2008; al pasar a ene 2027 -> 2009)
        const targetYear = futureDate.getFullYear() - 18;
        const day = futureDate.getDate();
        const month = futureDate.getMonth() + 1;

        return `${day}/${month}/${targetYear}`;
    }

    function setActivePresetButton(days) {
        datePresetBtns.forEach(btn => {
            btn.classList.toggle('active', Number(btn.dataset.days) === days);
        });
    }

    // Cargar preset guardado (por defecto +30 d)
    const savedPreset = Number(localStorage.getItem(DATE_PRESET_STORAGE_KEY));
    const initialOffset = [4, 15, 30].includes(savedPreset) ? savedPreset : 30;
    setActivePresetButton(initialOffset);
    childDateInput.value = calculateChildDate(initialOffset);

    datePresetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const days = Number(btn.dataset.days);
            setActivePresetButton(days);
            localStorage.setItem(DATE_PRESET_STORAGE_KEY, String(days));
            childDateInput.value = calculateChildDate(days);
            showToast(`Fecha ajustada (+${days} d): ${childDateInput.value}`, 'bx-calendar-event');
        });
    });

    childDateInput.addEventListener('input', () => {
        datePresetBtns.forEach(btn => btn.classList.remove('active'));
    });

    // 1b. Persistencia y parsing del cartucho de contraseñas
    function parsePasswordStack(text) {
        if (!text || !text.trim()) return [];
        return text.trim().split(/[\r\n\s]+/).filter(Boolean);
    }

    function updateStackUI() {
        const passwords = parsePasswordStack(passwordStackInput.value);
        const count = passwords.length;
        stackCounter.textContent = count;
        stackCounter.classList.toggle('empty', count === 0);
        if (count > 0) {
            passwordStackInput.classList.remove('stack-error');
        }
        return passwords;
    }

    function savePasswordStack() {
        localStorage.setItem(STACK_STORAGE_KEY, passwordStackInput.value);
        updateStackUI();
    }

    const savedStack = localStorage.getItem(STACK_STORAGE_KEY);
    if (savedStack !== null) {
        passwordStackInput.value = savedStack;
    }
    updateStackUI();

    passwordStackInput.addEventListener('input', savePasswordStack);
    passwordStackInput.addEventListener('change', savePasswordStack);

    // 1c. Caché visible en uso (Correos y Claves ligadas al resultado actual)
    function renderCacheUI(cache) {
        const hasItems = Boolean(cache && Array.isArray(cache.accounts) && cache.accounts.length > 0);
        if (restorePasswordsBtn) {
            restorePasswordsBtn.disabled = !hasItems;
        }
        if (!hasItems) {
            cachedEmailsInput.value = '';
            cachedPasswordsInput.value = '';
            cachedEmailsCount.textContent = '0';
            cachedPasswordsCount.textContent = '0';
            cachedEmailsCount.classList.add('empty');
            cachedPasswordsCount.classList.add('empty');
            return;
        }

        cachedEmailsInput.value = cache.accounts.map(acc => acc.email).join('\n');
        cachedPasswordsInput.value = cache.usedPasswords.join('\n');
        cachedEmailsCount.textContent = String(cache.accounts.length);
        cachedPasswordsCount.textContent = String(cache.usedPasswords.length);
        cachedEmailsCount.classList.toggle('empty', cache.accounts.length === 0);
        cachedPasswordsCount.classList.toggle('empty', cache.usedPasswords.length === 0);
    }

    function saveActiveCache(cache) {
        activeCache = cache;
        if (cache) {
            localStorage.setItem(ACTIVE_CACHE_STORAGE_KEY, JSON.stringify(cache));
        } else {
            localStorage.removeItem(ACTIVE_CACHE_STORAGE_KEY);
        }
        renderCacheUI(cache);
    }

    function accountsMatchCache(accounts, cache) {
        if (!cache || !Array.isArray(cache.accounts) || !Array.isArray(cache.usedPasswords)) {
            return false;
        }
        if (cache.accounts.length !== accounts.length || cache.usedPasswords.length !== accounts.length) {
            return false;
        }
        return accounts.every((acc, i) => (
            acc.email === cache.accounts[i].email &&
            acc.password === cache.accounts[i].password
        ));
    }

    // 2. Control de visibilidad/estilo de la caja de fecha según formato seleccionado
    function updateDateBoxState() {
        const selectedFormat = getSelectedFormat();
        if (selectedFormat === 'mothers') {
            dateConfigBox.style.opacity = '0.5';
            dateConfigBox.style.pointerEvents = 'none';
        } else {
            dateConfigBox.style.opacity = '1';
            dateConfigBox.style.pointerEvents = 'auto';
        }
    }

    formatRadios.forEach(radio => {
        radio.addEventListener('change', updateDateBoxState);
    });
    updateDateBoxState();

    // Restaurar caché activo si existe (para conservar resultado + contraseñas en uso al recargar/volver)
    function restoreActiveCache() {
        const rawCache = localStorage.getItem(ACTIVE_CACHE_STORAGE_KEY);
        if (!rawCache) {
            renderCacheUI(null);
            return;
        }
        try {
            const parsed = JSON.parse(rawCache);
            if (
                parsed &&
                Array.isArray(parsed.accounts) &&
                Array.isArray(parsed.usedPasswords) &&
                parsed.accounts.length > 0 &&
                parsed.accounts.length === parsed.usedPasswords.length
            ) {
                activeCache = parsed;
                if (typeof parsed.rawData === 'string') {
                    rawInput.value = parsed.rawData;
                }
                if (typeof parsed.outputText === 'string') {
                    outputArea.value = parsed.outputText;
                    copyBtn.style.display = parsed.outputText ? 'flex' : 'none';
                }
                if (parsed.formatType) {
                    for (const radio of formatRadios) {
                        radio.checked = (radio.value === parsed.formatType);
                    }
                    updateDateBoxState();
                }
                updateCounter(parsed.accounts.length, parsed.formatType || getSelectedFormat());
                renderCacheUI(parsed);
            } else {
                renderCacheUI(null);
            }
        } catch (err) {
            localStorage.removeItem(ACTIVE_CACHE_STORAGE_KEY);
            renderCacheUI(null);
        }
    }

    function getSelectedFormat() {
        for (const radio of formatRadios) {
            if (radio.checked) return radio.value;
        }
        return 'mother-child';
    }

    // 3. Parser flexible de filas de entrada (Excel, tabuladores, |, :, ;, etc.)
    function parseInputRows(rawText) {
        if (!rawText || !rawText.trim()) return [];

        const lines = rawText.split(/\r?\n/);
        const parsed = [];

        for (let line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue; // Ignorar líneas en blanco

            let email = '';
            let password = '';

            if (trimmed.includes('\t')) {
                // Copiado directo desde celdas de Excel
                const p = trimmed.split('\t');
                email = p[0].trim();
                password = p[1] ? p[1].trim() : '';
            } else if (trimmed.includes('|')) {
                // Separado por barra vertical
                const p = trimmed.split('|');
                email = p[0].trim();
                password = p[1] ? p[1].trim() : '';
            } else if (trimmed.includes(':') && trimmed.includes('@')) {
                // Separado por dos puntos correo:password
                const idx = trimmed.indexOf(':');
                email = trimmed.slice(0, idx).trim();
                password = trimmed.slice(idx + 1).trim();
            } else if (trimmed.includes(';')) {
                // Separado por punto y coma
                const p = trimmed.split(';');
                email = p[0].trim();
                password = p[1] ? p[1].trim() : '';
            } else {
                // Separado por espacios
                const p = trimmed.split(/\s+/);
                email = p[0].trim();
                password = p.slice(1).join(' ').trim();
            }

            // Quitar posibles comillas envolventes de CSV/Excel
            email = email.replace(/^["']|["']$/g, '').trim();
            password = password.replace(/^["']|["']$/g, '').trim();

            if (email || password) {
                parsed.push({ email, password });
            }
        }

        return parsed;
    }

    // 4. Formateadores por cuenta (reemplaza el primer enter vacío debajo de la contraseña del correo)
    function formatMother(email, emailPassword, stackPassword) {
        // Paquete de cuenta madre: correo, contraseña correo, contraseña stack y 2 enters vacíos debajo
        return `${email}\n${emailPassword}\n${stackPassword}\n\n`;
    }

    function formatChild(email, emailPassword, stackPassword, dateStr) {
        // Paquete de cuenta hija: fecha, enter, correo, contraseña correo, contraseña stack y 2 enters vacíos debajo
        return `${dateStr}\n\n${email}\n${emailPassword}\n${stackPassword}\n\n`;
    }

    // 5. Procesamiento principal
    function processAccounts() {
        const rawText = rawInput.value;
        if (!rawText.trim()) {
            showToast('Por favor pega los datos de las cuentas', 'bx-error', true);
            rawInput.focus();
            return;
        }

        const accounts = parseInputRows(rawText);
        if (accounts.length === 0) {
            showToast('No se detectaron filas válidas de cuentas', 'bx-error', true);
            return;
        }

        const reusedFromCache = accountsMatchCache(accounts, activeCache);
        let usedPasswords = [];
        let remainingCount = parsePasswordStack(passwordStackInput.value).length;

        if (reusedFromCache) {
            // Mismas cuentas que el resultado actual: reutilizar las contraseñas en caché sin gastar el cartucho
            usedPasswords = activeCache.usedPasswords;
            passwordStackInput.classList.remove('stack-error');
        } else {
            const stackPasswords = parsePasswordStack(passwordStackInput.value);
            if (accounts.length > stackPasswords.length) {
                const missing = accounts.length - stackPasswords.length;
                passwordStackInput.classList.add('stack-error');
                passwordStackInput.focus();
                showToast(
                    `No hay contraseñas suficientes: necesitas ${accounts.length} y quedan ${stackPasswords.length} (faltan ${missing})`,
                    'bx-error',
                    true
                );
                return;
            }

            passwordStackInput.classList.remove('stack-error');
            usedPasswords = stackPasswords.slice(0, accounts.length);
            const remainingPasswords = stackPasswords.slice(accounts.length);
            remainingCount = remainingPasswords.length;

            // Consumir las contraseñas usadas y guardar las restantes en localStorage
            passwordStackInput.value = remainingPasswords.join('\n');
            savePasswordStack();
        }

        const formatType = getSelectedFormat();
        const activePresetBtn = document.querySelector('.date-preset-btn.active');
        const fallbackOffset = activePresetBtn ? Number(activePresetBtn.dataset.days) : 30;
        const childDate = childDateInput.value.trim() || calculateChildDate(fallbackOffset);

        const blocks = accounts.map((acc, index) => {
            const stackPassword = usedPasswords[index];
            if (formatType === 'mothers') {
                return formatMother(acc.email, acc.password, stackPassword);
            } else if (formatType === 'children') {
                return formatChild(acc.email, acc.password, stackPassword, childDate);
            } else if (formatType === 'mother-child') {
                // Alternado: Fila par -> Madre, Fila impar -> Hija
                if (index % 2 === 0) {
                    return formatMother(acc.email, acc.password, stackPassword);
                } else {
                    return formatChild(acc.email, acc.password, stackPassword, childDate);
                }
            }
        });

        // Se unen las cuentas separadas con un enter extra de separación entre cada una
        const finalOutput = blocks.join('\n\n');

        outputArea.value = finalOutput;
        copyBtn.style.display = 'flex';

        // Guardar en caché visible lo que está usando el resultado actual
        saveActiveCache({
            accounts,
            usedPasswords,
            outputText: finalOutput,
            formatType,
            rawData: rawText
        });

        // Actualizar contador
        updateCounter(accounts.length, formatType);

        if (reusedFromCache) {
            showToast('Mismas cuentas detectadas: reacomodado sin gastar contraseñas del cartucho', 'bx-shield-quarter');
        } else {
            showToast(`¡Texto formateado! Quedan ${remainingCount} contraseñas en el cartucho`, 'bx-check-double');
        }
    }

    function updateCounter(total, formatType) {
        if (formatType === 'mothers') {
            accountCounter.innerHTML = `<i class='bx bx-user-check'></i> ${total} ${total === 1 ? 'cuenta' : 'cuentas'} (Madres)`;
        } else if (formatType === 'children') {
            accountCounter.innerHTML = `<i class='bx bx-user-check'></i> ${total} ${total === 1 ? 'cuenta' : 'cuentas'} (Hijas)`;
        } else if (formatType === 'mother-child') {
            const mothersCount = Math.ceil(total / 2);
            const childrenCount = Math.floor(total / 2);
            accountCounter.innerHTML = `<i class='bx bx-user-check'></i> ${total} cuentas (${mothersCount} Madres, ${childrenCount} Hijas)`;
        }
    }

    processBtn.addEventListener('click', processAccounts);

    // Atajo Ctrl+Enter en el área de texto de entrada para procesar
    rawInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            processAccounts();
        }
    });

    function clearOutputAndCache() {
        outputArea.value = '';
        copyBtn.style.display = 'none';
        accountCounter.innerHTML = `<i class='bx bx-user-check'></i> 0 cuentas`;
        saveActiveCache(null);
    }

    // 6. Botón de Limpiar (limpia cuentas, resultado y caché en uso; conserva el cartucho de contraseñas)
    clearBtn.addEventListener('click', () => {
        rawInput.value = '';
        clearOutputAndCache();
        rawInput.focus();
        showToast('Campos limpiados (cartucho conservado)', 'bx-trash');
    });

    // 6b. Botón de Devolver contraseñas en uso de regreso al cartucho (Deshacer)
    if (restorePasswordsBtn) {
        restorePasswordsBtn.addEventListener('click', () => {
            if (!activeCache || !Array.isArray(activeCache.usedPasswords) || activeCache.usedPasswords.length === 0) {
                return;
            }

            const returnedPasswords = activeCache.usedPasswords;
            const currentStack = parsePasswordStack(passwordStackInput.value);
            const restoredStack = [...returnedPasswords, ...currentStack];

            passwordStackInput.value = restoredStack.join('\n');
            savePasswordStack();
            clearOutputAndCache();

            const count = returnedPasswords.length;
            showToast(`Se devolvieron ${count} ${count === 1 ? 'contraseña' : 'contraseñas'} al cartucho`, 'bx-undo');
        });
    }

    // Restaurar caché guardado tras definir updateCounter y renderCacheUI
    restoreActiveCache();

    // 7. Copiar al Portapapeles
    copyBtn.addEventListener('click', () => {
        if (!outputArea.value) return;

        copyToClipboard(outputArea.value)
            .then(() => {
                showToast('¡Texto copiado al portapapeles!', 'bx-clipboard');
            })
            .catch(err => {
                console.error('Error al copiar:', err);
                showToast('Error al copiar al portapapeles', 'bx-x-circle', true);
            });
    });

    function copyToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        } else {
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
    }

    // 8. Toast notification
    function showToast(message = '¡Texto copiado al portapapeles!', iconClass = 'bx-clipboard', isError = false) {
        if (!toast) return;
        toastMessage.textContent = message;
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
        }, isError ? 4200 : 3000);
    }
}
