(() => {
  const STORAGE_PREFIX = "medivault_health_data_v1_";
  const USERS_KEY = "medivault_users_v1";
  const SESSION_KEY = "medivault_session_v1";

  let currentUser = null;
  let state = null;
  let searchQuery = "";
  let selectedRecordId = null;

  function cloneDummy() {
    return JSON.parse(JSON.stringify(window.DUMMY_HEALTH_DATA));
  }

  function loadUsers() {
    let users = [];
    try {
      users = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
    } catch (_) {}
    if (!users.some(u => u.email === "alex@medivault.demo")) {
      users.push({
        name: "Alex Morgan",
        email: "alex@medivault.demo",
        password: "demo1234"
      });
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    return users;
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function loadStateForUser(user) {
    const key = STORAGE_PREFIX + user.email.toLowerCase();
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    const initial = cloneDummy();
    initial.profile.name = user.name;
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }

  function saveState() {
    if (!currentUser || !state) return;
    localStorage.setItem(STORAGE_PREFIX + currentUser.email.toLowerCase(), JSON.stringify(state));
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.add("hidden"), 2500);
  }

  function renderSummary() {
    const p = state.profile;
    const latest = state.vitalsHistory[state.vitalsHistory.length - 1] || { sys: "--", dia: "--", hr: "--", glucose: "--" };
    document.getElementById("patient-summary-card").innerHTML = `
      <div class="section-top" style="margin-bottom: 6px;">
        <div>
          <h2>${escapeHtml(p.name)}</h2>
          <p class="muted-text">Blood Type: ${escapeHtml(p.bloodType)} &bull; Allergies: ${escapeHtml(p.allergies.join(", ") || "None")}</p>
        </div>
      </div>
      <div class="summary-grid">
        <div class="stat-box"><span>Blood Pressure</span><strong>${escapeHtml(latest.sys)}/${escapeHtml(latest.dia)} mmHg</strong></div>
        <div class="stat-box"><span>Heart Rate</span><strong>${escapeHtml(latest.hr)} bpm</strong></div>
        <div class="stat-box"><span>Fasting Glucose</span><strong>${escapeHtml(latest.glucose)} mg/dL</strong></div>
        <div class="stat-box"><span>Total Records</span><strong>${state.records.length}</strong></div>
      </div>
    `;
  }

  function renderRecords() {
    const list = state.records
      .filter(r => {
        if (!searchQuery) return true;
        return `${r.title} ${r.category} ${r.doctor} ${r.summary}`.toLowerCase().includes(searchQuery.toLowerCase());
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const el = document.getElementById("records-list");
    if (!list.length) {
      el.innerHTML = `<p class="muted-text">No records found.</p>`;
      return;
    }

    el.innerHTML = list.map(r => `
      <div class="record-item" data-open-record="${escapeHtml(r.id)}">
        <div>
          <strong>${escapeHtml(r.title)}</strong>
          <div class="muted-text">${escapeHtml(r.date)} &bull; ${escapeHtml(r.doctor || "Doctor N/A")}</div>
        </div>
        <span class="badge">${escapeHtml(r.category)}</span>
      </div>
    `).join("");
  }

  function openRecordDetails(id) {
    const rec = state.records.find(r => r.id === id);
    if (!rec) return;
    selectedRecordId = id;
    document.getElementById("view-record-title").textContent = rec.title;
    document.getElementById("view-record-body").innerHTML = `
      <div><span class="badge">${escapeHtml(rec.category)}</span> &nbsp; <span class="muted-text">${escapeHtml(rec.date)}</span></div>
      <div><strong>Doctor:</strong> ${escapeHtml(rec.doctor || "N/A")}</div>
      <div><strong>Notes:</strong><p style="margin-top:4px;">${escapeHtml(rec.summary)}</p></div>
    `;
    document.getElementById("view-record-modal").classList.remove("hidden");
  }

  function formatChatText(text) {
    return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function appendChatMessage(role, text) {
    const box = document.getElementById("ai-chat-messages");
    const div = document.createElement("div");
    div.className = `chat-msg ${role}`;
    div.innerHTML = formatChatText(text);
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  async function askAI(prompt) {
    const q = prompt.trim();
    if (!q) return;
    appendChatMessage("user", q);
    const thinking = appendChatMessage("assistant", "Thinking...");
    const reply = await window.HealthAI.askAssistant(q, state, { provider: "groq", apiKey: "" });
    thinking.innerHTML = formatChatText(reply);
    document.getElementById("ai-chat-messages").scrollTop = document.getElementById("ai-chat-messages").scrollHeight;
  }

  function startSession(user) {
    currentUser = user;
    localStorage.setItem(SESSION_KEY, user.email);
    state = loadStateForUser(user);
    document.getElementById("session-user-name").textContent = user.name;
    document.getElementById("auth-screen").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    renderSummary();
    renderRecords();
    document.getElementById("ai-chat-messages").innerHTML = "";
    appendChatMessage("assistant", `Hi ${user.name}! Ask me anything about your health records.`);
  }

  function initEvents() {
    // Auth Tabs
    document.getElementById("tab-login").addEventListener("click", () => {
      document.getElementById("tab-login").classList.add("active");
      document.getElementById("tab-signup").classList.remove("active");
      document.getElementById("login-form").classList.remove("hidden");
      document.getElementById("signup-form").classList.add("hidden");
      document.getElementById("login-error").classList.add("hidden");
    });

    document.getElementById("tab-signup").addEventListener("click", () => {
      document.getElementById("tab-signup").classList.add("active");
      document.getElementById("tab-login").classList.remove("active");
      document.getElementById("signup-form").classList.remove("hidden");
      document.getElementById("login-form").classList.add("hidden");
      document.getElementById("signup-error").classList.add("hidden");
    });

    // Sign In
    document.getElementById("login-form").addEventListener("submit", e => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim().toLowerCase();
      const password = document.getElementById("login-password").value;
      const errEl = document.getElementById("login-error");
      const user = loadUsers().find(u => u.email.toLowerCase() === email && u.password === password);
      if (!user) {
        errEl.textContent = "Wrong email or password.";
        errEl.classList.remove("hidden");
        return;
      }
      errEl.classList.add("hidden");
      startSession(user);
    });

    // Demo Login
    document.getElementById("demo-login-btn").addEventListener("click", () => {
      const demo = loadUsers().find(u => u.email === "alex@medivault.demo");
      if (demo) startSession(demo);
    });

    // Create Account -> go to Sign In
    document.getElementById("signup-form").addEventListener("submit", e => {
      e.preventDefault();
      const name = document.getElementById("signup-name").value.trim();
      const email = document.getElementById("signup-email").value.trim().toLowerCase();
      const password = document.getElementById("signup-password").value;
      const errEl = document.getElementById("signup-error");
      const users = loadUsers();

      if (users.some(u => u.email.toLowerCase() === email)) {
        errEl.textContent = "Email already exists.";
        errEl.classList.remove("hidden");
        return;
      }

      const newUser = { name, email, password };
      users.push(newUser);
      saveUsers(users);
      loadStateForUser(newUser);
      errEl.classList.add("hidden");
      document.getElementById("signup-form").reset();
      document.getElementById("tab-login").click();
      document.getElementById("login-email").value = email;
      document.getElementById("login-password").value = "";
      document.getElementById("login-password").focus();
      showToast("Account created! Please sign in.");
    });

    // Sign Out
    document.getElementById("logout-btn").addEventListener("click", () => {
      localStorage.removeItem(SESSION_KEY);
      currentUser = null;
      state = null;
      document.getElementById("app-shell").classList.add("hidden");
      document.getElementById("auth-screen").classList.remove("hidden");
      document.getElementById("login-form").reset();
      showToast("Signed out");
    });

    // Search & Add Record
    document.getElementById("records-search").addEventListener("input", e => {
      searchQuery = e.target.value;
      renderRecords();
    });

    document.getElementById("add-record-btn").addEventListener("click", () => {
      document.getElementById("record-form").reset();
      document.getElementById("record-date").value = new Date().toISOString().slice(0, 10);
      document.getElementById("record-modal").classList.remove("hidden");
    });

    document.getElementById("record-form").addEventListener("submit", e => {
      e.preventDefault();
      state.records.unshift({
        id: `rec-${Date.now()}`,
        title: document.getElementById("record-title").value.trim(),
        category: document.getElementById("record-category").value,
        date: document.getElementById("record-date").value,
        doctor: document.getElementById("record-doctor").value.trim(),
        summary: document.getElementById("record-summary").value.trim()
      });
      saveState();
      document.getElementById("record-modal").classList.add("hidden");
      renderSummary();
      renderRecords();
      showToast("Record saved");
    });

    document.getElementById("delete-record-btn").addEventListener("click", () => {
      state.records = state.records.filter(r => r.id !== selectedRecordId);
      saveState();
      document.getElementById("view-record-modal").classList.add("hidden");
      renderSummary();
      renderRecords();
      showToast("Record deleted");
    });

    // Delegated clicks for records & modals
    document.addEventListener("click", e => {
      const openRec = e.target.closest("[data-open-record]");
      if (openRec) openRecordDetails(openRec.dataset.openRecord);

      const closeBtn = e.target.closest("[data-close]");
      if (closeBtn) document.getElementById(closeBtn.dataset.close).classList.add("hidden");

      if (e.target.classList.contains("modal-backdrop")) {
        e.target.closest(".modal").classList.add("hidden");
      }
    });

    // AI Chat
    document.getElementById("ai-chat-form").addEventListener("submit", e => {
      e.preventDefault();
      const input = document.getElementById("ai-chat-input");
      const val = input.value;
      input.value = "";
      askAI(val);
    });

    document.querySelectorAll(".quick-prompt-btn").forEach(btn => {
      btn.addEventListener("click", () => askAI(btn.dataset.prompt));
    });

    document.getElementById("clear-chat-btn").addEventListener("click", () => {
      document.getElementById("ai-chat-messages").innerHTML = "";
      appendChatMessage("assistant", `Hi ${currentUser.name}! Ask me anything about your health records.`);
    });
  }

  initEvents();
  const savedEmail = localStorage.getItem(SESSION_KEY);
  if (savedEmail) {
    const existing = loadUsers().find(u => u.email.toLowerCase() === savedEmail.toLowerCase());
    if (existing) startSession(existing);
  } else {
    loadUsers();
  }
})();
