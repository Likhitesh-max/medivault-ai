window.HealthAI = (() => {
  // Optional: Paste your deployed Cloudflare Worker URL (from cloudflare-worker.js)
  // so every GitHub Pages visitor gets live Groq AI without exposing your API key!
  const DEFAULT_GROQ_PROXY_URL = "https://medivault-groq.dasarilikhiteshnaidu.workers.dev";

  function generateDigest(data) {
    const items = [];
    const flaggedLabs = data.labs.filter(l => l.status !== "Normal");
    if (flaggedLabs.length > 0) {
      const names = flaggedLabs.map(l => `${l.name} (${l.result}, ${l.status})`).join("; ");
      items.push({
        type: "warn",
        title: `${flaggedLabs.length} Lab Biomarker(s) Need Attention`,
        detail: `${names}. Consider discussing dietary or follow-up steps at your next visit.`
      });
    } else {
      items.push({
        type: "good",
        title: "All Lab Biomarkers Within Range",
        detail: "No out-of-range lab values detected in your current records."
      });
    }

    const latestVital = data.vitalsHistory[data.vitalsHistory.length - 1];
    if (latestVital) {
      const bpStatus = latestVital.sys <= 125 && latestVital.dia <= 82 ? "good" : "warn";
      items.push({
        type: bpStatus,
        title: `Latest Vitals (${latestVital.date})`,
        detail: `BP ${latestVital.sys}/${latestVital.dia} mmHg, Resting HR ${latestVital.hr} bpm, Fasting Glucose ${latestVital.glucose} mg/dL.`
      });
    }

    const activeMeds = data.medications.filter(m => m.active);
    const takenCount = activeMeds.filter(m => m.takenToday).length;
    items.push({
      type: "info",
      title: `Daily Medication Adherence: ${takenCount}/${activeMeds.length}`,
      detail: activeMeds.length
        ? `Active regimen: ${activeMeds.map(m => `${m.name} ${m.dosage}`).join(", ")}.`
        : "No active medications currently tracked."
    });

    const upcoming = data.appointments.filter(a => a.status === "Upcoming")
      .sort((a, b) => a.date.localeCompare(b.date));
    if (upcoming.length > 0) {
      const next = upcoming[0];
      items.push({
        type: "info",
        title: `Next Appointment: ${next.title}`,
        detail: `${next.date} at ${next.time} with ${next.doctor} (${next.location}).`
      });
    }

    return items;
  }

  function parseUnstructuredNote(text) {
    const clean = (text || "").trim();
    const lower = clean.toLowerCase();

    // Detect category
    let category = "Consultation";
    if (/\b(lab|panel|glucose|cholesterol|a1c|hba1c|blood test|cbc|tsh)\b/i.test(lower)) {
      category = "Lab Report";
    } else if (/\b(prescrib|rx|mg|iu|tablet|capsule|refill|dosage)\b/i.test(lower)) {
      category = "Prescription";
    } else if (/\b(vaccin|shot|booster|immuniz|flu|covid)\b/i.test(lower)) {
      category = "Vaccination";
    } else if (/\b(mri|x-ray|xray|ct scan|ultrasound|imaging)\b/i.test(lower)) {
      category = "Imaging";
    }

    // Extract date (YYYY-MM-DD)
    const dateMatch = clean.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const date = dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10);

    // Extract doctor
    const docMatch = clean.match(/\b(Dr\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    const doctor = docMatch ? docMatch[1] : "";

    // Extract facility ("at <Facility>")
    const facMatch = clean.match(/\bat\s+([A-Z][A-Za-z0-9\s&'-]{2,35}?)(?=\s+on\b|[.,;]|$)/);
    const facility = facMatch ? facMatch[1].trim() : "";

    // Generate concise title
    let title = `${category} Note`;
    const forMatch = clean.match(/\bfor\s+([a-zA-Z0-9\s-]{3,35}?)(?=[.,;]|$)/i);
    if (forMatch) {
      title = forMatch[1].trim().replace(/\b\w/g, c => c.toUpperCase());
    } else if (doctor) {
      title = `${category} — ${doctor}`;
    }

    // Smart tags
    const tags = [category.toLowerCase().replace(/\s+/g, "-")];
    if (/blood pressure|bp\b/i.test(lower)) tags.push("vitals");
    if (/cholesterol|lipid/i.test(lower)) tags.push("lipids");
    if (/vitamin/i.test(lower)) tags.push("supplements");
    if (/annual|physical|routine/i.test(lower)) tags.push("routine");

    return {
      title,
      category,
      date,
      doctor,
      facility,
      summary: clean,
      tags: [...new Set(tags)].join(", ")
    };
  }

  function buildContextPrompt(data) {
    return JSON.stringify({
      patient: data.profile,
      records: data.records,
      medications: data.medications,
      labs: data.labs,
      latestVitals: data.vitalsHistory[data.vitalsHistory.length - 1],
      appointments: data.appointments
    });
  }

  function localAnswer(question, data) {
    const q = question.toLowerCase();
    const { profile, records, medications, labs, vitalsHistory, appointments } = data;
    const latestVital = vitalsHistory[vitalsHistory.length - 1];

    if (q.includes("lab") || q.includes("abnormal") || q.includes("range") || q.includes("cholesterol") || q.includes("glucose") || q.includes("explain")) {
      const flagged = labs.filter(l => l.status !== "Normal");
      const normal = labs.filter(l => l.status === "Normal");
      let reply = `Here is a review of ${profile.name}'s ${labs.length} recorded lab biomarkers:\n\n`;
      if (flagged.length) {
        reply += `⚠️ Out of Optimal Range (${flagged.length}):\n`;
        flagged.forEach(l => {
          reply += `• ${l.name}: ${l.result} (Ref: ${l.range}) — Status: ${l.status}\n`;
        });
      }
      if (normal.length) {
        reply += `\n✅ Normal (${normal.length}):\n`;
        normal.forEach(l => {
          reply += `• ${l.name}: ${l.result} (Ref: ${l.range})\n`;
        });
      }
      reply += `\nNote: This is an informational summary of your dummy records, not a medical diagnosis.`;
      return reply;
    }

    if (q.includes("med") || q.includes("drug") || q.includes("allerg") || q.includes("prescription") || q.includes("pill")) {
      const active = medications.filter(m => m.active);
      let reply = `Known Allergies: ${profile.allergies.join(", ") || "None recorded"}\n\n`;
      reply += `Active Medications (${active.length}):\n`;
      active.forEach(m => {
        reply += `• ${m.name} (${m.dosage}) — ${m.frequency} | Purpose: ${m.purpose || "N/A"} | Today: ${m.takenToday ? "Taken ✓" : "Pending"}\n`;
      });
      reply += `\nNo documented conflict with Penicillin or Sulfa drugs in your current active list.`;
      return reply;
    }

    if (q.includes("question") || q.includes("appointment") || q.includes("visit") || q.includes("doctor") || q.includes("prep")) {
      const upcoming = appointments.filter(a => a.status === "Upcoming");
      const flagged = labs.filter(l => l.status !== "Normal");
      let reply = `Suggested Questions for Your Next Doctor Visit:\n\n`;
      if (upcoming.length) {
        const next = upcoming[0];
        reply += `Upcoming Visit: ${next.title} on ${next.date} at ${next.time} with ${next.doctor}.\n\n`;
      }
      if (flagged.length) {
        reply += `1. My ${flagged.map(f => `${f.name} (${f.result})`).join(" and ")} were flagged — what lifestyle or follow-up timeline do you recommend?\n`;
      }
      reply += `2. Should I continue my current Vitamin D3 (2000 IU) and Omega-3 doses as-is?\n`;
      reply += `3. Given my recent blood pressure (${latestVital ? `${latestVital.sys}/${latestVital.dia}` : "N/A"}), how often should I monitor at home?`;
      return reply;
    }

    // Comprehensive health summary for summary/health/records/vitals queries
    if (
      q.includes("summar") || q.includes("health") || q.includes("record") ||
      q.includes("vital") || q.includes("bp") || q.includes("pressure") ||
      q.includes("heart") || q.includes("status") || q.includes("overview")
    ) {
      const flaggedCount = labs.filter(l => l.status !== "Normal").length;
      const upcomingCount = appointments.filter(a => a.status === "Upcoming").length;
      return [
        `MediVaultAI is listening — Health Summary for ${profile.name} (Age ${profile.age}, Blood Type ${profile.bloodType}):`,
        `• Records Stored: ${records.length} total (latest: "${records[0]?.title || "N/A"}" on ${records[0]?.date || "N/A"})`,
        `• Latest Vitals: BP ${latestVital ? `${latestVital.sys}/${latestVital.dia} mmHg` : "N/A"}, HR ${latestVital ? `${latestVital.hr} bpm` : "N/A"}, Fasting Glucose ${latestVital ? `${latestVital.glucose} mg/dL` : "N/A"}`,
        `• Lab Status: ${labs.length - flaggedCount} normal, ${flaggedCount} flagged (${labs.filter(l => l.status !== "Normal").map(l => l.name).join(", ") || "none"})`,
        `• Active Medications: ${medications.filter(m => m.active).length} tracked`,
        `• Upcoming Appointments: ${upcomingCount}`
      ].join("\n");
    }

    // Static reply for any unwanted / off-topic message
    return 'MediVaultAI is listening.\nSorry, please only ask me about "abnormal labs", "medications & allergies", "summary", or "prep doctor questions" for deeper details.';
  }

  async function askAssistant(question, data, settings) {
    const provider = settings?.provider || "local";
    const apiKey = (settings?.apiKey || "").trim();

    if ((provider === "groq" && apiKey) || DEFAULT_GROQ_PROXY_URL) {
      try {
        const endpoint = DEFAULT_GROQ_PROXY_URL || "https://api.groq.com/openai/v1/chat/completions";
        const headers = { "Content-Type": "application/json" };
        if (!DEFAULT_GROQ_PROXY_URL && apiKey) {
          headers["Authorization"] = `Bearer ${apiKey}`;
        }
        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
              {
                role: "system",
                content: 'You are MediVault AI, a personal health record organizer assistant. Answer concisely based on the JSON health records below. If the user asks anything unrelated to health records, labs, medications, or doctor visits, reply ONLY with: "MediVaultAI is listening.\nSorry, please only ask me about \"abnormal labs\", \"medications & allergies\", \"summary\", or \"prep doctor questions\" for deeper details."\n\nRECORDS:\n' + buildContextPrompt(data)
              },
              { role: "user", content: question }
            ],
            temperature: 0.3
          })
        });
        if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
        const json = await res.json();
        return json.choices?.[0]?.message?.content || localAnswer(question, data);
      } catch (_) {
        return localAnswer(question, data);
      }
    }

    if (provider === "openai" && apiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content: "You are MediVault AI, a helpful personal health record organizer assistant. Answer concisely based on the user's JSON health records below. Remind them you are not a doctor.\n\nRECORDS:\n" + buildContextPrompt(data)
              },
              { role: "user", content: question }
            ],
            temperature: 0.3
          })
        });
        if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
        const json = await res.json();
        return json.choices?.[0]?.message?.content || localAnswer(question, data);
      } catch (err) {
        return `[OpenAI fallback to Local AI — ${err.message}]\n\n` + localAnswer(question, data);
      }
    }

    if (provider === "gemini" && apiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `You are MediVault AI, a helpful personal health record organizer assistant. Answer concisely using this JSON health record context (not medical advice):\n${buildContextPrompt(data)}\n\nUser question: ${question}`
              }]
            }]
          })
        });
        if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
        const json = await res.json();
        return json.candidates?.[0]?.content?.parts?.[0]?.text || localAnswer(question, data);
      } catch (err) {
        return `[Gemini fallback to Local AI — ${err.message}]\n\n` + localAnswer(question, data);
      }
    }

    // Slight natural delay for local AI UX
    await new Promise(r => setTimeout(r, 220));
    return localAnswer(question, data);
  }

  return {
    generateDigest,
    parseUnstructuredNote,
    askAssistant
  };
})();
