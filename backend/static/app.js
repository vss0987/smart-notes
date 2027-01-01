const TOKEN_URL = "/api/token/";
const REFRESH_URL = "/api/token/refresh/";
const REGISTER_URL = "/api/users/register/";
const SUMMARIZE_URL = "/api/ai/summarize/";
const HISTORY_URL = "/api/ai/history/";
const NOTES_URL = "/api/notes/";

const MAX_TEXT_LENGTH = window.MAX_TEXT_LENGTH || 6000;

const loginPanel = document.getElementById("loginPanel");
const registerPanel = document.getElementById("registerPanel");
const workspaceView = document.getElementById("workspaceView");
const notesView = document.getElementById("notesView");
const historyView = document.getElementById("historyView");
const logoutBtn = document.getElementById("logoutBtn");
const notesBtn = document.getElementById("notesBtn");
const historyBtn = document.getElementById("historyBtn");

const loginBtn = document.getElementById("loginBtn");
const loginError = document.getElementById("loginError");
const loginEmailEl = document.getElementById("loginEmail");
const loginPasswordEl = document.getElementById("loginPassword");

const registerBtn = document.getElementById("registerBtn");
const registerError = document.getElementById("registerError");
const registerEmailEl = document.getElementById("registerEmail");
const registerPasswordEl = document.getElementById("registerPassword");

const textEl = document.getElementById("text");
const charCountEl = document.getElementById("charCount");
const lengthError = document.getElementById("lengthError");
const statusEl = document.getElementById("status");
const resultPanel = document.getElementById("resultPanel");
const resultContent = document.getElementById("result-content");
const summarizeBtn = document.getElementById("summarizeBtn");

const noteTitleEl = document.getElementById("noteTitle");
const noteContentEl = document.getElementById("noteContent");
const noteError = document.getElementById("noteError");
const createNoteBtn = document.getElementById("createNoteBtn");
const notesList = document.getElementById("notesList");
const notesEmpty = document.getElementById("notesEmpty");

const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const historySearch = document.getElementById("historySearch");
const historyDateFrom = document.getElementById("historyDateFrom");
const historyDateTo = document.getElementById("historyDateTo");
const historyFilterApplyBtn = document.getElementById("historyFilterApplyBtn");
const historyFilterResetBtn = document.getElementById("historyFilterResetBtn");

function setStatus(text) {
    statusEl.textContent = `status: ${text}`;
}

function getAccessToken() {
    return localStorage.getItem("access_token");
}

function getRefreshToken() {
    return localStorage.getItem("refresh_token");
}

function setTokens({ access, refresh }) {
    if (access) localStorage.setItem("access_token", access);
    if (refresh) localStorage.setItem("refresh_token", refresh);
}

function clearTokens() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
}

/* --- Переключение экранов: три равноправные вкладки --- */

const NAV_BUTTONS = { workspace: null, notes: notesBtn, history: historyBtn };
const VIEWS = { workspace: workspaceView, notes: notesView, history: historyView };

function showView(name) {
    Object.entries(VIEWS).forEach(([key, el]) => {
        el.hidden = key !== name;
    });
    Object.entries(NAV_BUTTONS).forEach(([key, btn]) => {
        if (btn) btn.classList.toggle("is-active", key === name);
    });

    if (name === "workspace") setStatus("ожидание");
    if (name === "notes") loadNotes();
    if (name === "history") loadHistory();
}

function showApp() {
    loginPanel.hidden = true;
    registerPanel.hidden = true;
    logoutBtn.hidden = false;
    notesBtn.hidden = false;
    historyBtn.hidden = false;
    showView("workspace");
}

function showLoginForm() {
    loginPanel.hidden = false;
    registerPanel.hidden = true;
    workspaceView.hidden = true;
    notesView.hidden = true;
    historyView.hidden = true;
    logoutBtn.hidden = true;
    notesBtn.hidden = true;
    historyBtn.hidden = true;
}

function showRegisterForm() {
    loginPanel.hidden = true;
    registerPanel.hidden = false;
    workspaceView.hidden = true;
    notesView.hidden = true;
    historyView.hidden = true;
    logoutBtn.hidden = true;
    notesBtn.hidden = true;
    historyBtn.hidden = true;
}

/**
 * Пытается получить новый access-токен через refresh.
 * Возвращает true, если удалось — иначе разлогинивает.
 */
async function tryRefreshToken() {
    const refresh = getRefreshToken();
    if (!refresh) return false;

    try {
        const response = await fetch(REFRESH_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh }),
        });

        if (!response.ok) return false;

        const data = await response.json();
        setTokens({ access: data.access, refresh: data.refresh });
        return true;

    } catch (err) {
        return false;
    }
}

/**
 * fetch с автоматической подстановкой токена и одной попыткой
 * обновить его через refresh, если сервер ответил 401.
 */
async function authFetch(url, options = {}) {
    const makeRequest = () => fetch(url, {
        ...options,
        headers: {
            ...(options.headers || {}),
            "Authorization": `Bearer ${getAccessToken()}`,
        },
    });

    let response = await makeRequest();

    if (response.status === 401) {
        const refreshed = await tryRefreshToken();
        if (refreshed) {
            response = await makeRequest();
        } else {
            clearTokens();
            showLoginForm();
            throw new Error("Сессия истекла, войдите снова");
        }
    }

    return response;
}

async function authenticateAndEnter(email, password) {
    const response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
        throw new Error("Неверный email или пароль");
    }

    const data = await response.json();
    setTokens({ access: data.access, refresh: data.refresh });
    showApp();
}

async function login() {
    const email = loginEmailEl.value.trim();
    const password = loginPasswordEl.value;

    loginError.hidden = true;
    loginBtn.disabled = true;

    if (!email || !password) {
        loginError.textContent = "Введите email и пароль";
        loginError.hidden = false;
        loginBtn.disabled = false;
        return;
    }

    try {
        await authenticateAndEnter(email, password);
        loginPasswordEl.value = "";
    } catch (err) {
        loginError.textContent = err.message || "Не удалось подключиться к серверу";
        loginError.hidden = false;
    } finally {
        loginBtn.disabled = false;
    }
}

async function register() {
    const email = registerEmailEl.value.trim();
    const password = registerPasswordEl.value;

    registerError.hidden = true;
    registerBtn.disabled = true;

    if (!email || !password) {
        registerError.textContent = "Введите email и пароль";
        registerError.hidden = false;
        registerBtn.disabled = false;
        return;
    }

    try {
        const response = await fetch(REGISTER_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
        });

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            const firstError = Object.values(data)[0];
            registerError.textContent = Array.isArray(firstError)
                ? firstError[0]
                : "Не удалось зарегистрироваться. Проверьте email и пароль.";
            registerError.hidden = false;
            return;
        }

        // После успешной регистрации сразу входим тем же email/паролем —
        // пользователю не нужно вводить их повторно на другой форме.
        await authenticateAndEnter(email, password);
        registerPasswordEl.value = "";

    } catch (err) {
        registerError.textContent = "Не удалось подключиться к серверу";
        registerError.hidden = false;
    } finally {
        registerBtn.disabled = false;
    }
}

function logout() {
    clearTokens();
    resetStage();
    showLoginForm();
}

/* --- Лимит длины текста --- */

function updateCharCount() {
    const length = textEl.value.length;
    charCountEl.textContent = `${length} / ${MAX_TEXT_LENGTH}`;

    const overLimit = length > MAX_TEXT_LENGTH;
    charCountEl.classList.toggle("is-over-limit", overLimit);

    if (overLimit) {
        lengthError.textContent = `Текст длиннее лимита на ${length - MAX_TEXT_LENGTH} символов — сократите перед отправкой.`;
        lengthError.hidden = false;
        summarizeBtn.disabled = true;
    } else {
        lengthError.hidden = true;
        summarizeBtn.disabled = false;
    }
}

// Ctrl+Enter (на Mac также Cmd+Enter) = «Пересказать»
textEl.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.repeat) {
        event.preventDefault();
        if (!summarizeBtn.disabled) summarizeBtn.click();
    }
});
// Ctrl+Enter (на Mac также Cmd+Enter) = «Сохранить заметку»
[noteTitleEl, noteContentEl].forEach(field => {
    field.addEventListener("keydown", event => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.repeat) {
            event.preventDefault();
            if (!createNoteBtn.disabled) createNoteBtn.click();
        }
    });
});

logoutBtn.addEventListener("click", logout);
notesBtn.addEventListener("click", () => showView("notes"));
historyBtn.addEventListener("click", () => showView("history"));
document.getElementById("homeLink").addEventListener("click", () => {
    if (!getAccessToken()) return;
    if (stage.classList.contains("is-done")) resetStage();
    showView("workspace");
});
historyFilterApplyBtn.addEventListener("click", loadHistory);
historyFilterResetBtn.addEventListener("click", () => {
    historySearch.value = "";
    historyDateFrom.value = "";
    historyDateTo.value = "";
    loadHistory();
});

/* --- Результат суммаризации --- */

function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function setPlainResult(text, isPlaceholder) {
    resultContent.textContent = text;
    resultContent.classList.toggle("is-placeholder", Boolean(isPlaceholder));
}

/**
 * Показывает финальный результат так, будто слова проступают
 * из размытия одно за другим. Задержка растёт со словом, но
 * не бесконечно — после 40-го слова все стартуют одновременно.
 */
function revealResult(text) {
    resultContent.classList.remove("is-placeholder");
    resultContent.innerHTML = text
        .split(/(\s+)/)
        .map((token, index) => {
            if (/^\s*$/.test(token)) return token;
            const delay = Math.min(index, 40) * 18;
            return `<span class="reveal-word" style="animation-delay: ${delay}ms">${escapeHtml(token)}</span>`;
        })
        .join("");
}

/**
 * Общее ядро суммаризации: принимает тело запроса ({text: ...} или
 * {note_id: ...}) и текст только для отображения в левой колонке —
 * при суммаризации заметки туда подставляется её содержимое, чтобы
 * пользователь видел, что именно суммировалось.
 */
const stage = document.getElementById("stage");
const stageLabel = document.getElementById("stageLabel");

function setButtonText(label) {
    summarizeBtn.querySelector(".btn-text").textContent = label;
}

function showStageResult(done) {
    stage.classList.toggle("is-done", done);
    stageLabel.textContent = done ? "Результат" : "Исходный текст";
    setButtonText(done ? "Новый текст" : "Пересказать");
}

function resetStage() {
    textEl.value = "";
    updateCharCount();
    setPlainResult("Здесь появится результат", true);
    showStageResult(false);
}

function onStageButton() {
    if (stage.classList.contains("is-done")) {
        resetStage();
        setStatus("ожидание");
        textEl.focus();
    } else {
        summarize();
    }
}

async function runSummarize(payload, displayText) {
    if (stage.classList.contains("is-busy")) return;
    showStageResult(false);
    textEl.value = displayText;
    updateCharCount();

    resultPanel.classList.remove("is-error");
    setPlainResult("Обрабатывается…", true);
    summarizeBtn.disabled = true;
    showView("workspace");
    setStatus("обработка");
    stage.classList.add("is-busy");
    textEl.readOnly = true;
    setButtonText("Пересказываю…");

    try {
        const response = await authFetch(SUMMARIZE_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || `Ошибка сервера: ${response.status}`);
        }

        revealResult(data.summary || "Пустой ответ от сервера");
        setStatus("готово");
        showStageResult(true);
        // свечение горит, пока ответ проявляется
        await new Promise(resolve => setTimeout(resolve, 1600));

    } catch (err) {
        resultPanel.classList.add("is-error");
        setPlainResult(err.message || "Не удалось получить ответ. Попробуйте позже.", false);
        setStatus("ошибка");
        lengthError.textContent = resultContent.textContent;
        lengthError.hidden = false;
        setButtonText("Пересказать");
    } finally {
        stage.classList.remove("is-busy");
        textEl.readOnly = false;
        summarizeBtn.disabled = false;
    }
}

async function summarize() {
    const text = textEl.value.trim();

    if (!text) {
        setStatus("введите текст");
        return;
    }

    if (text.length > MAX_TEXT_LENGTH) {
        setStatus("текст длиннее лимита");
        return;
    }

    await runSummarize({ text }, text);
}

async function summarizeNote(note) {
    await runSummarize({ note_id: note.id }, note.content);
}

/* --- Окно подтверждения в стиле проекта --- */

/**
 * Показывает модальное окно. Возвращает Promise: true — подтвердили,
 * false — отменили (кнопкой или клавишей Esc).
 * Без cancelText это простое уведомление с одной кнопкой.
 */
function showDialog({ title, message = "", confirmText = "Понятно", cancelText = "" }) {
    const dialog = document.createElement("dialog");
    dialog.className = "app-dialog";
    dialog.innerHTML = `
        <form method="dialog">
            <h2></h2>
            <p></p>
            <div class="app-dialog-actions">
                <button value="cancel" class="ghost-btn" autofocus></button>
                <button value="ok" class="app-dialog-ok"></button>
            </div>
        </form>`;
    dialog.querySelector("h2").textContent = title;
    dialog.querySelector("p").textContent = message;
    const [cancelBtn, okBtn] = dialog.querySelectorAll("button");
    okBtn.textContent = confirmText;
    if (cancelText) cancelBtn.textContent = cancelText;
    else cancelBtn.remove();
    document.body.appendChild(dialog);

    return new Promise(resolve => {
        dialog.addEventListener("close", () => {
            resolve(dialog.returnValue === "ok");
            dialog.remove();
        });
        dialog.showModal();
    });
}

/* --- История --- */

function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function renderHistoryItem(entry) {
    const item = document.createElement("div");
    item.className = "history-item";
    item.dataset.id = entry.id;

    const noteTag = entry.note
        ? `<div class="history-item-note">Из заметки: «${escapeHtml(entry.note.title)}»</div>`
        : "";

    item.innerHTML = `
        <div class="history-item-top">
            <div class="history-item-date">${formatDate(entry.created_at)}</div>
            <button type="button" class="history-delete-btn" title="Удалить запись">Удалить</button>
        </div>
        ${noteTag}
        <div class="history-block">
            <span class="history-block-label">Исходный текст</span>
            <div class="history-item-input is-clamped">${escapeHtml(entry.input_text)}</div>
            <button type="button" class="history-toggle" hidden>Показать полностью</button>
        </div>
        <div class="history-block history-block-result">
            <span class="history-block-label">Результат</span>
            <div class="history-item-summary">${escapeHtml(entry.summary)}</div>
        </div>
    `;

    const inputEl = item.querySelector(".history-item-input");
    const toggleBtn = item.querySelector(".history-toggle");
    const deleteBtn = item.querySelector(".history-delete-btn");

    // Кнопку "показать полностью" включаем, только если текст реально обрезан.
    requestAnimationFrame(() => {
        if (inputEl.scrollHeight > inputEl.clientHeight + 1) {
            toggleBtn.hidden = false;
        }
    });

    toggleBtn.addEventListener("click", () => {
        const isClamped = inputEl.classList.toggle("is-clamped");
        toggleBtn.textContent = isClamped ? "Показать полностью" : "Свернуть";
    });

    deleteBtn.addEventListener("click", () => deleteHistoryItem(entry.id, item));

    return item;
}

async function deleteHistoryItem(id, itemEl) {
    const confirmed = await showDialog({
        title: "Удалить эту запись истории?",
        message: "Это действие необратимо.",
        confirmText: "Удалить",
        cancelText: "Отмена",
    });
    if (!confirmed) return;

    try {
        const response = await authFetch(`${HISTORY_URL}${id}/`, { method: "DELETE" });

        if (!response.ok && response.status !== 204) {
            throw new Error();
        }

        itemEl.remove();

        if (!historyList.querySelector(".history-item")) {
            historyEmpty.hidden = false;
        }

    } catch (err) {
        showDialog({ title: "Не удалось удалить запись", message: "Попробуйте ещё раз." });
    }
}

function buildHistoryQuery() {
    const params = new URLSearchParams();
    if (historySearch.value.trim()) params.set("q", historySearch.value.trim());
    if (historyDateFrom.value) params.set("date_from", historyDateFrom.value);
    if (historyDateTo.value) params.set("date_to", historyDateTo.value);
    const qs = params.toString();
    return qs ? `${HISTORY_URL}?${qs}` : HISTORY_URL;
}

async function loadHistory() {
    try {
        const response = await authFetch(buildHistoryQuery());
        if (!response.ok) return;

        const items = await response.json();

        historyList.querySelectorAll(".history-item").forEach(el => el.remove());

        if (items.length === 0) {
            historyEmpty.hidden = false;
            return;
        }

        historyEmpty.hidden = true;
        items.forEach(entry => historyList.appendChild(renderHistoryItem(entry)));

    } catch (err) {
        // Тихо игнорируем — история не критична для основного сценария
    }
}

/* --- Заметки --- */

function renderNoteItem(note) {
    const item = document.createElement("div");
    item.className = "history-item";
    item.dataset.id = note.id;

    item.innerHTML = `
        <div class="history-item-top">
            <div class="history-item-date">${escapeHtml(note.title)}</div>
            <button type="button" class="history-delete-btn" title="Удалить заметку">Удалить</button>
        </div>
        <div class="history-block">
            <div class="history-item-input is-clamped">${escapeHtml(note.content)}</div>
            <button type="button" class="history-toggle" hidden>Показать полностью</button>
        </div>
        <button type="button" class="note-summarize-btn">Суммировать</button>
    `;

    const inputEl = item.querySelector(".history-item-input");
    const toggleBtn = item.querySelector(".history-toggle");
    const deleteBtn = item.querySelector(".history-delete-btn");
    const summarizeNoteBtn = item.querySelector(".note-summarize-btn");

    requestAnimationFrame(() => {
        if (inputEl.scrollHeight > inputEl.clientHeight + 1) {
            toggleBtn.hidden = false;
        }
    });

    toggleBtn.addEventListener("click", () => {
        const isClamped = inputEl.classList.toggle("is-clamped");
        toggleBtn.textContent = isClamped ? "Показать полностью" : "Свернуть";
    });

    deleteBtn.addEventListener("click", () => deleteNote(note.id, item));
    summarizeNoteBtn.addEventListener("click", () => summarizeNote(note));

    return item;
}

async function loadNotes() {
    try {
        const response = await authFetch(NOTES_URL);
        if (!response.ok) return;

        const items = await response.json();

        notesList.querySelectorAll(".history-item").forEach(el => el.remove());

        if (items.length === 0) {
            notesEmpty.hidden = false;
            return;
        }

        notesEmpty.hidden = true;
        items.forEach(note => notesList.appendChild(renderNoteItem(note)));

    } catch (err) {
        // Тихо игнорируем — как и в истории, это не блокирует остальной интерфейс
    }
}

async function createNote() {
    const title = noteTitleEl.value.trim();
    const content = noteContentEl.value.trim();

    noteError.hidden = true;
    createNoteBtn.disabled = true;

    if (!title || !content) {
        noteError.textContent = "Заполните заголовок и текст заметки";
        noteError.hidden = false;
        createNoteBtn.disabled = false;
        return;
    }

    try {
        const response = await authFetch(NOTES_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, content }),
        });

        if (!response.ok) {
            noteError.textContent = "Не удалось сохранить заметку. Проверьте поля.";
            noteError.hidden = false;
            return;
        }

        noteTitleEl.value = "";
        noteContentEl.value = "";
        await loadNotes();

    } catch (err) {
        noteError.textContent = "Не удалось подключиться к серверу";
        noteError.hidden = false;
    } finally {
        createNoteBtn.disabled = false;
    }
}

async function deleteNote(id, itemEl) {
    const confirmed = await showDialog({
        title: "Удалить эту заметку?",
        message: "Это действие необратимо.",
        confirmText: "Удалить",
        cancelText: "Отмена",
    });
    if (!confirmed) return;

    try {
        const response = await authFetch(`${NOTES_URL}${id}/`, { method: "DELETE" });

        if (!response.ok && response.status !== 204) {
            throw new Error();
        }

        itemEl.remove();

        if (!notesList.querySelector(".history-item")) {
            notesEmpty.hidden = false;
        }

    } catch (err) {
        showDialog({ title: "Не удалось удалить заметку", message: "Попробуйте ещё раз." });
    }
}

// При загрузке страницы — сразу показать нужную панель и обновить счётчик
updateCharCount();

if (getAccessToken()) {
    showApp();
} else {
    showLoginForm();
}