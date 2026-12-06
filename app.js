(() => {
  const STORAGE_PREFIX = "medivault_health_data_v1_";
  const USERS_KEY = "medivault_users_v1";
  const SESSION_KEY = "medivault_session_v1";
  const SETTINGS_KEY = "medivault_ai_settings_v1";
  const THEME_KEY = "medivault_theme_v1";

  let currentUser = null;
  let state = null;
  let aiSettings = loadSettings();
  let activeCategory = "all";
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
        password: "demo1234",
        age: 34,
        bloodType: "O+",
        allergies: ["Penicillin", "Sulfa drugs"]
      });
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    return users;
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getUserStorageKey(email) {
    return STORAGE_PREFIX + email.toLowerCase();
  }

  function loadStateForUser(user) {
    const key = getUserStorageKey(user.email);
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    const initial = cloneDummy();
    initial.profile.name = user.name;
    if (user.age) initial.profile.age = Number(user.age);
    if (user.bloodType) initial.profile.bloodType = user.bloodType;
    if (Array.isArray(user.allergies)) initial.profile.allergies = user.allergies;
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }

  function saveState() {
    if (!currentUser || !state) return;
    localStorage.setItem(getUserStorageKey(currentUser.email), JSON.stringify(state));
  }

  function loadSettings() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return {
      provider: "local",
      apiKey: ""
    };
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(aiSettings));
    updateAiModeBadge();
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
    showToast._timer = setTimeout(() => toast.classList.add("hidden"), 2800);
  }

  function categoryBadgeClass(cat) {
    switch (cat) {
      case "Lab Report": return "badge-info";
      case "Prescription": return "badge-accent";
      case "Vaccination": return "badge-success";
      case "Imaging": return "badge-warning";
      default: return "badge-info";
    }
  }

  function statusBadgeClass(status) {
    if (status === "Normal" || status === "Completed") return "badge-success";
    if (status === "Borderline") return "badge-warning";
    if (status === "High" || status === "Low") return "badge-danger";
    return "badge-info";
  }

  // ==================== NAVIGATION ====================
  const viewTitles = {
    dashboard: "Dashboard",
    records: "Health Records",
    medications: "Medications",
    labs: "Labs & Vitals",
    appointments: "Appointments",
    "ai-assistant": "AI Health Assistant"
  };

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach(v => v.classList.add("hidden"));
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove("hidden");
    document.getElementById("page-title").textContent = viewTitles[viewName] || "MediVault AI";
    closeMobileSidebar();

    if (viewName === "labs") renderCharts();
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-overlay").classList.add("hidden");
  }

  // ==================== RENDERING ====================
  function renderAll() {
    document.getElementById("nav-records-count").textContent = state.records.length;
    renderDashboard();
    renderRecords();
    renderMedications();
    renderLabsTable();
    renderCharts();
    renderAppointments();
    updateAiModeBadge();
  }

  function updateAiModeBadge() {
    const label = document.getElementById("ai-mode-text");
    if (aiSettings.provider === "groq" || (aiSettings.provider === "local" && !aiSettings.apiKey)) {
      label.textContent = "Groq AI (Llama 3.3)";
    } else if (aiSettings.provider === "openai" && aiSettings.apiKey) {
      label.textContent = "OpenAI (gpt-4o-mini)";
    } else if (aiSettings.provider === "gemini" && aiSettings.apiKey) {
      label.textContent = "Gemini 2.0 Flash";
    } else {
      label.textContent = "Smart Local AI";
    }
  }

  function renderDashboard() {
    const p = state.profile;
    const initials = p.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
    document.getElementById("patient-profile-card").innerHTML = `
      <div class="profile-main">
        <div class="avatar">${escapeHtml(initials)}</div>
        <div>
          <h2 style="font-size: 1.15rem;">${escapeHtml(p.name)}</h2>
          <p class="muted-text">DOB: ${escapeHtml(p.dob)} (${escapeHtml(p.age)} yrs) &bull; Emergency: ${escapeHtml(p.emergencyContact)}</p>
        </div>
      </div>
      <div class="profile-meta">
        <div class="meta-chip"><span>Blood Type</span><strong>${escapeHtml(p.bloodType)}</strong></div>
        <div class="meta-chip"><span>Height / Weight</span><strong>${escapeHtml(p.height)} / ${escapeHtml(p.weight)}</strong></div>
        <div class="meta-chip"><span>Allergies</span><strong style="color: var(--danger);">${escapeHtml(p.allergies.join(", ") || "None")}</strong></div>
      </div>
    `;

    const latest = state.vitalsHistory[state.vitalsHistory.length - 1] || { sys: "--", dia: "--", hr: "--", glucose: "--", date: "" };
    const kpis = [
      { label: "Blood Pressure", val: `${latest.sys}/${latest.dia}`, unit: "mmHg", badge: "Optimal", cls: "badge-success" },
      { label: "Resting Heart Rate", val: latest.hr, unit: "bpm", badge: "Normal", cls: "badge-success" },
      { label: "Fasting Glucose", val: latest.glucose, unit: "mg/dL", badge: "Normal", cls: "badge-info" },
      { label: "Body Mass Index", val: p.bmi, unit: "kg/m²", badge: "Healthy", cls: "badge-success" }
    ];
    document.getElementById("vitals-kpi-grid").innerHTML = kpis.map(k => `
      <div class="kpi-card">
        <div class="kpi-label">${escapeHtml(k.label)}</div>
        <div class="kpi-value">${escapeHtml(k.val)} <span class="kpi-unit">${escapeHtml(k.unit)}</span></div>
        <span class="badge ${k.cls}">${escapeHtml(k.badge)}</span>
      </div>
    `).join("");

    // AI Digest
    const digest = window.HealthAI.generateDigest(state);
    document.getElementById("ai-digest-body").innerHTML = digest.map(item => `
      <div class="digest-item ${item.type}">
        <strong>${escapeHtml(item.title)}</strong>
        <p class="muted-text" style="margin-top: 2px;">${escapeHtml(item.detail)}</p>
      </div>
    `).join("");

    // Upcoming & Active
    const upcomingAppts = state.appointments.filter(a => a.status === "Upcoming").slice(0, 2);
    const activeMeds = state.medications.filter(m => m.active).slice(0, 3);
    let upcomingHtml = "";
    upcomingAppts.forEach(a => {
      upcomingHtml += `
        <div class="list-row">
          <div>
            <strong>${escapeHtml(a.title)}</strong>
            <div class="muted-text">${escapeHtml(a.date)} at ${escapeHtml(a.time)} &bull; ${escapeHtml(a.doctor)}</div>
          </div>
          <span class="badge badge-info">Visit</span>
        </div>
      `;
    });
    activeMeds.forEach(m => {
      upcomingHtml += `
        <div class="list-row">
          <div>
            <strong>${escapeHtml(m.name)} (${escapeHtml(m.dosage)})</strong>
            <div class="muted-text">${escapeHtml(m.frequency)}</div>
          </div>
          <span class="badge ${m.takenToday ? "badge-success" : "badge-warning"}">${m.takenToday ? "Taken" : "Pending"}</span>
        </div>
      `;
    });
    document.getElementById("dashboard-upcoming-list").innerHTML = upcomingHtml || `<p class="muted-text">No upcoming items.</p>`;

    // Recent Records
    const recent = [...state.records].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    document.getElementById("dashboard-recent-records").innerHTML = recent.map(r => `
      <div class="list-row clickable" data-open-record="${escapeHtml(r.id)}">
        <div>
          <strong>${escapeHtml(r.title)}</strong>
          <div class="muted-text">${escapeHtml(r.date)} &bull; ${escapeHtml(r.doctor || "Provider N/A")} &bull; ${escapeHtml(r.facility || "")}</div>
        </div>
        <span class="badge ${categoryBadgeClass(r.category)}">${escapeHtml(r.category)}</span>
      </div>
    `).join("");
  }

  function renderRecords() {
    const filtered = state.records
      .filter(r => activeCategory === "all" || r.category === activeCategory)
      .filter(r => {
        if (!searchQuery) return true;
        const hay = `${r.title} ${r.doctor} ${r.facility} ${r.summary} ${(r.tags || []).join(" ")}`.toLowerCase();
        return hay.includes(searchQuery.toLowerCase());
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const container = document.getElementById("records-container");
    if (!filtered.length) {
      container.innerHTML = `<div class="card"><p class="muted-text">No matching health records found. Try clearing filters or adding a new record.</p></div>`;
      return;
    }

    container.innerHTML = filtered.map(r => `
      <article class="record-card" data-open-record="${escapeHtml(r.id)}">
        <div class="record-card-top">
          <span class="badge ${categoryBadgeClass(r.category)}">${escapeHtml(r.category)}</span>
          <span class="muted-text" style="font-size: 0.78rem;">${escapeHtml(r.date)}</span>
        </div>
        <h3 class="record-title">${escapeHtml(r.title)}</h3>
        <div class="muted-text" style="font-size: 0.8rem;">${escapeHtml(r.doctor || "No doctor listed")} &bull; ${escapeHtml(r.facility || "Facility N/A")}</div>
        <p class="record-summary-clamp">${escapeHtml(r.summary)}</p>
        <div class="tag-row">
          ${(r.tags || []).map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("")}
        </div>
      </article>
    `).join("");
  }

  function renderMedications() {
    const grid = document.getElementById("medications-grid");
    if (!state.medications.length) {
      grid.innerHTML = `<div class="card"><p class="muted-text">No medications added yet.</p></div>`;
      return;
    }

    grid.innerHTML = state.medications.map(m => `
      <div class="card" style="display:flex; flex-direction:column; gap:10px;">
        <div class="record-card-top">
          <strong>${escapeHtml(m.name)}</strong>
          <span class="badge ${m.takenToday ? "badge-success" : "badge-warning"}">${m.takenToday ? "Taken Today" : "Due Today"}</span>
        </div>
        <div class="muted-text">${escapeHtml(m.dosage)} &bull; ${escapeHtml(m.frequency)}</div>
        <div style="font-size:0.84rem;">${escapeHtml(m.purpose || "General wellness")}</div>
        <div class="muted-text" style="font-size:0.78rem;">Prescriber: ${escapeHtml(m.prescriber || "N/A")}</div>
        <div style="display:flex; gap:8px; margin-top:auto; padding-top:6px;">
          <button class="btn-secondary-sm" style="flex:1;" data-toggle-med="${escapeHtml(m.id)}">
            ${m.takenToday ? "✓ Mark Pending" : "Mark Taken Today"}
          </button>
          <button class="btn-danger-sm" data-delete-med="${escapeHtml(m.id)}" aria-label="Remove medication">&times;</button>
        </div>
      </div>
    `).join("");
  }

  function renderLabsTable() {
    const tbody = document.getElementById("labs-table-body");
    tbody.innerHTML = state.labs.map(l => `
      <tr>
        <td><strong>${escapeHtml(l.name)}</strong></td>
        <td>${escapeHtml(l.result)}</td>
        <td class="muted-text">${escapeHtml(l.range)}</td>
        <td class="muted-text">${escapeHtml(l.date)}</td>
        <td><span class="badge ${statusBadgeClass(l.status)}">${escapeHtml(l.status)}</span></td>
      </tr>
    `).join("");
  }

  function renderCharts() {
    const data = state.vitalsHistory;
    if (!data.length) return;

    // BP SVG Chart
    document.getElementById("bp-chart-container").innerHTML = buildLineChartSvg(data, [
      { key: "sys", label: "Systolic", color: "#0d9488" },
      { key: "dia", label: "Diastolic", color: "#6366f1" }
    ], 50, 150);

    // Glucose & HR SVG Chart
    document.getElementById("glucose-chart-container").innerHTML = buildLineChartSvg(data, [
      { key: "glucose", label: "Glucose (mg/dL)", color: "#f59e0b" },
      { key: "hr", label: "Heart Rate (bpm)", color: "#10b981" }
    ], 50, 120);
  }

  function buildLineChartSvg(data, series, minVal, maxVal) {
    const w = 440, h = 190, padL = 36, padR = 16, padT = 20, padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const xFor = i => padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
    const yFor = v => padT + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;

    let gridLines = "";
    [minVal, Math.round((minVal + maxVal) / 2), maxVal].forEach(val => {
      const y = yFor(val);
      gridLines += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" />`;
      gridLines += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.6">${val}</text>`;
    });

    const xLabels = data.map((d, i) =>
      `<text x="${xFor(i)}" y="${h - 8}" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.65">${escapeHtml(d.date.slice(2))}</text>`
    ).join("");

    const paths = series.map(s => {
      const pts = data.map((d, i) => `${xFor(i)},${yFor(d[s.key])}`).join(" ");
      const dots = data.map((d, i) =>
        `<circle cx="${xFor(i)}" cy="${yFor(d[s.key])}" r="3.5" fill="${s.color}"><title>${escapeHtml(s.label)}: ${d[s.key]} (${d.date})</title></circle>`
      ).join("");
      return `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" points="${pts}" />${dots}`;
    }).join("");

    const legend = series.map((s, idx) => `
      <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.75rem;margin-right:12px;">
        <span style="width:10px;height:10px;border-radius:2px;background:${s.color};display:inline-block;"></span>${escapeHtml(s.label)}
      </span>
    `).join("");

    return `
      <div style="margin-bottom:6px;">${legend}</div>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;color:var(--text);">
        ${gridLines}${xLabels}${paths}
      </svg>
    `;
  }

  function renderAppointments() {
    const container = document.getElementById("appointments-list");
    const sorted = [...state.appointments].sort((a, b) => b.date.localeCompare(a.date));
    container.innerHTML = sorted.map(a => `
      <div class="card" style="display:flex;flex-direction:column;gap:8px;">
        <div class="record-card-top">
          <strong>${escapeHtml(a.title)}</strong>
          <span class="badge ${statusBadgeClass(a.status)}">${escapeHtml(a.status)}</span>
        </div>
        <div class="muted-text">${escapeHtml(a.date)} at ${escapeHtml(a.time)}</div>
        <div style="font-size:0.86rem;">${escapeHtml(a.doctor)}</div>
        <div class="muted-text" style="font-size:0.8rem;">${escapeHtml(a.location || "Clinic TBD")}</div>
        <div style="display:flex;gap:8px;margin-top:auto;padding-top:6px;">
          <button class="btn-secondary-sm" style="flex:1;" data-toggle-appt="${escapeHtml(a.id)}">
            ${a.status === "Upcoming" ? "Mark Completed" : "Reopen"}
          </button>
          <button class="btn-danger-sm" data-delete-appt="${escapeHtml(a.id)}">&times;</button>
        </div>
      </div>
    `).join("");
  }

  // ==================== MODALS & CRUD ====================
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function openRecordForm(record = null) {
    document.getElementById("record-modal-title").textContent = record ? "Edit Health Record" : "Add Health Record";
    document.getElementById("record-id").value = record?.id || "";
    document.getElementById("record-title").value = record?.title || "";
    document.getElementById("record-category").value = record?.category || "Consultation";
    document.getElementById("record-date").value = record?.date || new Date().toISOString().slice(0, 10);
    document.getElementById("record-doctor").value = record?.doctor || "";
    document.getElementById("record-facility").value = record?.facility || "";
    document.getElementById("record-summary").value = record?.summary || "";
    document.getElementById("record-tags").value = Array.isArray(record?.tags) ? record.tags.join(", ") : (record?.tags || "");
    openModal("record-modal");
  }

  function openRecordDetails(id) {
    const rec = state.records.find(r => r.id === id);
    if (!rec) return;
    selectedRecordId = id;
    document.getElementById("view-record-title").textContent = rec.title;
    document.getElementById("view-record-body").innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;">
        <span class="badge ${categoryBadgeClass(rec.category)}">${escapeHtml(rec.category)}</span>
        <span class="muted-text">${escapeHtml(rec.date)}</span>
      </div>
      <div><strong>Doctor:</strong> ${escapeHtml(rec.doctor || "N/A")}</div>
      <div><strong>Facility:</strong> ${escapeHtml(rec.facility || "N/A")}</div>
      <div><strong>Summary:</strong><p style="margin-top:4px;">${escapeHtml(rec.summary)}</p></div>
      <div class="tag-row">${(rec.tags || []).map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("")}</div>
    `;
    openModal("view-record-modal");
  }

  // ==================== AI CHAT ====================
  function appendChatMessage(role, text) {
    const container = document.getElementById("ai-chat-messages");
    const div = document.createElement("div");
    div.className = `chat-msg ${role}`;
    div.textContent = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    return div;
  }

  async function handleChatSubmit(promptText) {
    const q = promptText.trim();
    if (!q) return;
    appendChatMessage("user", q);
    const thinkingEl = appendChatMessage("assistant", "Analyzing your health records...");
    const reply = await window.HealthAI.askAssistant(q, state, aiSettings);
    thinkingEl.textContent = reply;
    document.getElementById("ai-chat-messages").scrollTop = document.getElementById("ai-chat-messages").scrollHeight;
  }

  // ==================== EVENT LISTENERS ====================
  function initEvents() {
    // Sidebar nav
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
    document.querySelectorAll("[data-goto]").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.goto));
    });

    // Mobile sidebar
    document.getElementById("open-sidebar-btn").addEventListener("click", () => {
      document.getElementById("sidebar").classList.add("open");
      document.getElementById("sidebar-overlay").classList.remove("hidden");
    });
    document.getElementById("close-sidebar-btn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebar-overlay").addEventListener("click", closeMobileSidebar);

    // Theme toggle
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark") {
      document.body.classList.add("dark");
      document.getElementById("theme-icon-sun").classList.remove("hidden");
      document.getElementById("theme-icon-moon").classList.add("hidden");
    }
    document.getElementById("theme-toggle-btn").addEventListener("click", () => {
      const isDark = document.body.classList.toggle("dark");
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
      document.getElementById("theme-icon-sun").classList.toggle("hidden", !isDark);
      document.getElementById("theme-icon-moon").classList.toggle("hidden", isDark);
    });

    // Search & Category filter
    document.getElementById("records-search").addEventListener("input", e => {
      searchQuery = e.target.value;
      renderRecords();
    });
    document.getElementById("records-category-filters").addEventListener("click", e => {
      const pill = e.target.closest(".pill");
      if (!pill) return;
      document.querySelectorAll("#records-category-filters .pill").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      activeCategory = pill.dataset.category;
      renderRecords();
    });

    // Delegated clicks for records, meds, appointments
    document.addEventListener("click", e => {
      const openRec = e.target.closest("[data-open-record]");
      if (openRec) openRecordDetails(openRec.dataset.openRecord);

      const toggleMed = e.target.closest("[data-toggle-med]");
      if (toggleMed) {
        const med = state.medications.find(m => m.id === toggleMed.dataset.toggleMed);
        if (med) {
          med.takenToday = !med.takenToday;
          saveState();
          renderAll();
        }
      }

      const delMed = e.target.closest("[data-delete-med]");
      if (delMed) {
        state.medications = state.medications.filter(m => m.id !== delMed.dataset.deleteMed);
        saveState();
        renderAll();
        showToast("Medication removed");
      }

      const toggleAppt = e.target.closest("[data-toggle-appt]");
      if (toggleAppt) {
        const appt = state.appointments.find(a => a.id === toggleAppt.dataset.toggleAppt);
        if (appt) {
          appt.status = appt.status === "Upcoming" ? "Completed" : "Upcoming";
          saveState();
          renderAll();
        }
      }

      const delAppt = e.target.closest("[data-delete-appt]");
      if (delAppt) {
        state.appointments = state.appointments.filter(a => a.id !== delAppt.dataset.deleteAppt);
        saveState();
        renderAll();
        showToast("Appointment removed");
      }

      const closeBtn = e.target.closest("[data-close]");
      if (closeBtn) closeModal(closeBtn.dataset.close);

      if (e.target.classList.contains("modal-backdrop")) {
        e.target.closest(".modal").classList.add("hidden");
      }
    });

    // Record modal actions
    document.getElementById("add-record-topbar-btn").addEventListener("click", () => openRecordForm());
    document.getElementById("edit-record-btn").addEventListener("click", () => {
      const rec = state.records.find(r => r.id === selectedRecordId);
      closeModal("view-record-modal");
      if (rec) openRecordForm(rec);
    });
    document.getElementById("delete-record-btn").addEventListener("click", () => {
      state.records = state.records.filter(r => r.id !== selectedRecordId);
      saveState();
      closeModal("view-record-modal");
      renderAll();
      showToast("Record deleted");
    });

    document.getElementById("record-form").addEventListener("submit", e => {
      e.preventDefault();
      const id = document.getElementById("record-id").value;
      const tags = document.getElementById("record-tags").value
        .split(",").map(t => t.trim()).filter(Boolean);
      const payload = {
        id: id || `rec-${Date.now()}`,
        title: document.getElementById("record-title").value.trim(),
        category: document.getElementById("record-category").value,
        date: document.getElementById("record-date").value,
        doctor: document.getElementById("record-doctor").value.trim(),
        facility: document.getElementById("record-facility").value.trim(),
        summary: document.getElementById("record-summary").value.trim(),
        tags
      };
      if (id) {
        const idx = state.records.findIndex(r => r.id === id);
        if (idx !== -1) state.records[idx] = payload;
      } else {
        state.records.unshift(payload);
      }
      saveState();
      closeModal("record-modal");
      renderAll();
      showToast(id ? "Record updated" : "Record added");
    });

    // Add Medication
    document.getElementById("add-med-btn").addEventListener("click", () => {
      document.getElementById("med-form").reset();
      openModal("med-modal");
    });
    document.getElementById("med-form").addEventListener("submit", e => {
      e.preventDefault();
      state.medications.unshift({
        id: `med-${Date.now()}`,
        name: document.getElementById("med-name").value.trim(),
        dosage: document.getElementById("med-dosage").value.trim(),
        frequency: document.getElementById("med-frequency").value.trim(),
        prescriber: document.getElementById("med-prescriber").value.trim(),
        purpose: document.getElementById("med-purpose").value.trim(),
        active: true,
        takenToday: false
      });
      saveState();
      closeModal("med-modal");
      renderAll();
      showToast("Medication added");
    });

    // Add Appointment
    document.getElementById("add-appt-btn").addEventListener("click", () => {
      document.getElementById("appt-form").reset();
      openModal("appt-modal");
    });
    document.getElementById("appt-form").addEventListener("submit", e => {
      e.preventDefault();
      state.appointments.unshift({
        id: `appt-${Date.now()}`,
        title: document.getElementById("appt-title").value.trim(),
        doctor: document.getElementById("appt-doctor").value.trim(),
        date: document.getElementById("appt-date").value,
        time: document.getElementById("appt-time").value,
        location: document.getElementById("appt-location").value.trim(),
        status: "Upcoming"
      });
      saveState();
      closeModal("appt-modal");
      renderAll();
      showToast("Appointment scheduled");
    });

    // AI Digest refresh & Labs explain shortcut
    document.getElementById("refresh-digest-btn").addEventListener("click", () => {
      renderDashboard();
      showToast("AI Health Digest refreshed");
    });
    document.getElementById("ai-explain-labs-btn").addEventListener("click", () => {
      switchView("ai-assistant");
      handleChatSubmit("Explain my latest lab results and any out-of-range values");
    });

    // AI Chat
    document.getElementById("ai-chat-form").addEventListener("submit", e => {
      e.preventDefault();
      const input = document.getElementById("ai-chat-input");
      const val = input.value;
      input.value = "";
      handleChatSubmit(val);
    });
    document.querySelectorAll(".quick-prompt-btn").forEach(btn => {
      btn.addEventListener("click", () => handleChatSubmit(btn.dataset.prompt));
    });
    document.getElementById("clear-chat-btn").addEventListener("click", () => {
      document.getElementById("ai-chat-messages").innerHTML = "";
      appendChatMessage("assistant", `Hello! I'm MediVault AI. I've loaded ${state.profile.name}'s dummy health records. Ask me anything!`);
    });

    // AI Quick Note Parser
    document.getElementById("load-sample-note-btn").addEventListener("click", () => {
      document.getElementById("ai-raw-note-input").value =
        "Visited Dr. Marcus Vance at Metro Orthopedic Clinic on 2026-12-03 for knee follow-up. Mobility improved, prescribed Ibuprofen 400 mg as needed after exercise.";
    });
    document.getElementById("parse-note-btn").addEventListener("click", () => {
      const raw = document.getElementById("ai-raw-note-input").value;
      if (!raw.trim()) {
        showToast("Please paste a note to parse");
        return;
      }
      const parsed = window.HealthAI.parseUnstructuredNote(raw);
      openRecordForm(parsed);
      showToast("AI extracted fields — review and save!");
    });

    // Settings Modal
    document.getElementById("settings-btn").addEventListener("click", () => {
      document.getElementById("ai-provider-select").value = aiSettings.provider;
      document.getElementById("ai-api-key-input").value = aiSettings.apiKey || "";
      openModal("settings-modal");
    });
    document.getElementById("settings-form").addEventListener("submit", e => {
      e.preventDefault();
      aiSettings = {
        provider: document.getElementById("ai-provider-select").value,
        apiKey: document.getElementById("ai-api-key-input").value.trim()
      };
      saveSettings();
      closeModal("settings-modal");
      showToast("AI settings saved");
    });

    // Export & Reset
    document.getElementById("export-data-btn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `medivault-records-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Exported JSON backup");
    });
    document.getElementById("reset-data-btn").addEventListener("click", () => {
      state = cloneDummy();
      if (currentUser) {
        state.profile.name = currentUser.name;
      }
      saveState();
      renderAll();
      showToast("Dummy demo data restored");
    });

    // Auth Tabs & Forms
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

    document.getElementById("login-form").addEventListener("submit", e => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim().toLowerCase();
      const password = document.getElementById("login-password").value;
      const errEl = document.getElementById("login-error");
      const users = loadUsers();
      const user = users.find(u => u.email.toLowerCase() === email && u.password === password);
      if (!user) {
        errEl.textContent = "Invalid email or password.";
        errEl.classList.remove("hidden");
        return;
      }
      errEl.classList.add("hidden");
      startSession(user);
    });

    document.getElementById("demo-login-btn").addEventListener("click", () => {
      const users = loadUsers();
      const demo = users.find(u => u.email === "alex@medivault.demo");
      if (demo) startSession(demo);
    });

    document.getElementById("signup-form").addEventListener("submit", e => {
      e.preventDefault();
      const name = document.getElementById("signup-name").value.trim();
      const email = document.getElementById("signup-email").value.trim().toLowerCase();
      const password = document.getElementById("signup-password").value;
      const age = parseInt(document.getElementById("signup-age").value, 10) || 28;
      const bloodType = document.getElementById("signup-blood").value;
      const allergiesRaw = document.getElementById("signup-allergies").value;
      const allergies = allergiesRaw.split(",").map(a => a.trim()).filter(Boolean);
      const errEl = document.getElementById("signup-error");

      const users = loadUsers();
      if (users.some(u => u.email.toLowerCase() === email)) {
        errEl.textContent = "An account with this email already exists.";
        errEl.classList.remove("hidden");
        return;
      }
      const newUser = { name, email, password, age, bloodType, allergies };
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

    document.getElementById("logout-btn").addEventListener("click", () => {
      localStorage.removeItem(SESSION_KEY);
      currentUser = null;
      state = null;
      document.getElementById("app-shell").classList.add("hidden");
      document.getElementById("auth-screen").classList.remove("hidden");
      document.getElementById("login-form").reset();
      showToast("Signed out");
    });
  }

  function startSession(user) {
    currentUser = user;
    localStorage.setItem(SESSION_KEY, user.email);
    state = loadStateForUser(user);
    document.getElementById("session-user-name").textContent = user.name;
    document.getElementById("session-user-email").textContent = user.email;
    document.getElementById("auth-screen").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    switchView("dashboard");
    renderAll();
    document.getElementById("ai-chat-messages").innerHTML = "";
    appendChatMessage("assistant", `Hello ${user.name}! I'm MediVault AI. I've loaded your health records (${state.records.length} records, ${state.labs.length} lab biomarkers, ${state.medications.length} medications). Ask me anything!`);
  }

  // ==================== INIT ====================
  initEvents();
  const savedEmail = localStorage.getItem(SESSION_KEY);
  if (savedEmail) {
    const users = loadUsers();
    const existing = users.find(u => u.email.toLowerCase() === savedEmail.toLowerCase());
    if (existing) {
      startSession(existing);
    }
  } else {
    loadUsers();
  }
})();
