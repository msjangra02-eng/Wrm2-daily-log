import { useState, useEffect } from "react";

const STORAGE_KEY = "wrm2-daily-logs";

// Storage helpers — tries window.storage first, falls back to sessionStorage
const store = {
  async get(key) {
    try {
      if (typeof window.storage !== "undefined") {
        const res = await window.storage.get(key);
        return res?.value ?? null;
      }
    } catch (_) {}
    try { return sessionStorage.getItem(key); } catch (_) {}
    return null;
  },
  async set(key, value) {
    try {
      if (typeof window.storage !== "undefined") {
        await window.storage.set(key, value);
        return true;
      }
    } catch (_) {}
    try { sessionStorage.setItem(key, value); return true; } catch (_) {}
    return false;
  },
};

const SECTION_LABELS = {
  A: "Jobs Planned & Status",
  B: "Plan for Next Day",
  C: "Inspection Carried Out",
  D: "Critical Requirements",
};

const emptyJobRow = () => ({ equipment: "", job: "", status: "", remarks: "" });
const emptyNextDayRow = () => ({ equipment: "", job: "" });
const emptyInspectionRow = () => ({ equipment: "", defect: "", plan: "", status: "" });
const emptyCriticalRow = () => ({ equipment: "", item: "", source: "", remarks: "" });

const emptyDayLog = (date = "") => ({
  date,
  sectionA: [emptyJobRow()],
  sectionB: [emptyNextDayRow()],
  sectionC: [emptyInspectionRow()],
  sectionD: [emptyCriticalRow()],
});

function formatDate(d) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// ── Reusable table editor ──────────────────────────────────────────────────
function TableEditor({ columns, rows, onChange, addRow, removeRow, rowFactory }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            <th style={th}>#</th>
            {columns.map((c) => (
              <th key={c.key} style={{ ...th, minWidth: c.width || 140 }}>{c.label}</th>
            ))}
            <th style={th}>–</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} style={{ background: i % 2 === 0 ? "#0d1b2a" : "#0a1520" }}>
              <td style={td}>{i + 1}</td>
              {columns.map((c) => (
                <td key={c.key} style={td}>
                  {c.type === "select" ? (
                    <select
                      value={row[c.key] || ""}
                      onChange={(e) => onChange(i, c.key, e.target.value)}
                      style={selectStyle}
                    >
                      {c.options.map((o) => <option key={o} value={o}>{o || "—"}</option>)}
                    </select>
                  ) : (
                    <textarea
                      value={row[c.key] || ""}
                      onChange={(e) => onChange(i, c.key, e.target.value)}
                      rows={2}
                      style={textareaStyle}
                    />
                  )}
                </td>
              ))}
              <td style={{ ...td, textAlign: "center" }}>
                <button onClick={() => removeRow(i)} style={deleteBtn}>✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={addRow} style={addRowBtn}>+ Add Row</button>
    </div>
  );
}

// ── Section wrapper ────────────────────────────────────────────────────────
function Section({ letter, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={sectionCard}>
      <button onClick={() => setOpen(!open)} style={sectionHeader}>
        <span style={sectionBadge}>{letter}</span>
        <span style={{ flex: 1, textAlign: "left", fontWeight: 700, fontSize: 14, letterSpacing: 1 }}>
          {SECTION_LABELS[letter].toUpperCase()}
        </span>
        <span style={{ fontSize: 18, color: "#f0a500" }}>{open ? "▾" : "▸"}</span>
      </button>
      {open && <div style={{ padding: "16px 12px" }}>{children}</div>}
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [logs, setLogs] = useState({});
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState("form"); // "form" | "history"

  // Load from storage
  useEffect(() => {
    (async () => {
      try {
        const val = await store.get(STORAGE_KEY);
        if (val) setLogs(JSON.parse(val));
      } catch (_) {}
    })();
  }, []);

  const currentLog = logs[selectedDate] || emptyDayLog(selectedDate);

  const updateLog = (updated) => {
    setLogs((prev) => ({ ...prev, [selectedDate]: { ...updated, date: selectedDate } }));
    setSaved(false);
  };

  const saveLog = async () => {
    const next = { ...logs, [selectedDate]: { ...currentLog, date: selectedDate } };
    setLogs(next);
    const ok = await store.set(STORAGE_KEY, JSON.stringify(next));
    if (ok !== false) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } else {
      alert("Could not persist to storage, but your data is saved for this session.");
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  const deleteLog = async (date) => {
    if (!confirm(`Delete log for ${formatDate(date)}?`)) return;
    const next = { ...logs };
    delete next[date];
    setLogs(next);
    await store.set(STORAGE_KEY, JSON.stringify(next));
  };

  // Section A
  const updateA = (i, key, val) => {
    const rows = [...currentLog.sectionA];
    rows[i] = { ...rows[i], [key]: val };
    updateLog({ ...currentLog, sectionA: rows });
  };
  const addA = () => updateLog({ ...currentLog, sectionA: [...currentLog.sectionA, emptyJobRow()] });
  const removeA = (i) => updateLog({ ...currentLog, sectionA: currentLog.sectionA.filter((_, j) => j !== i) });

  // Section B
  const updateB = (i, key, val) => {
    const rows = [...currentLog.sectionB];
    rows[i] = { ...rows[i], [key]: val };
    updateLog({ ...currentLog, sectionB: rows });
  };
  const addB = () => updateLog({ ...currentLog, sectionB: [...currentLog.sectionB, emptyNextDayRow()] });
  const removeB = (i) => updateLog({ ...currentLog, sectionB: currentLog.sectionB.filter((_, j) => j !== i) });

  // Section C
  const updateC = (i, key, val) => {
    const rows = [...currentLog.sectionC];
    rows[i] = { ...rows[i], [key]: val };
    updateLog({ ...currentLog, sectionC: rows });
  };
  const addC = () => updateLog({ ...currentLog, sectionC: [...currentLog.sectionC, emptyInspectionRow()] });
  const removeC = (i) => updateLog({ ...currentLog, sectionC: currentLog.sectionC.filter((_, j) => j !== i) });

  // Section D
  const updateD = (i, key, val) => {
    const rows = [...currentLog.sectionD];
    rows[i] = { ...rows[i], [key]: val };
    updateLog({ ...currentLog, sectionD: rows });
  };
  const addD = () => updateLog({ ...currentLog, sectionD: [...currentLog.sectionD, emptyCriticalRow()] });
  const removeD = (i) => updateLog({ ...currentLog, sectionD: currentLog.sectionD.filter((_, j) => j !== i) });

  const sortedDates = Object.keys(logs).sort().reverse();

  return (
    <div style={appShell}>
      {/* Header */}
      <div style={header}>
        <div>
          <div style={headerTitle}>⚙ WRM-2 Daily Log</div>
          <div style={headerSub}>Wire Rod Mill – 2 · Mechanical Department</div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => setView(view === "form" ? "history" : "form")} style={navBtn}>
            {view === "form" ? "📋 History" : "✏ Today's Log"}
          </button>
        </div>
      </div>

      {view === "history" ? (
        <div style={container}>
          <h2 style={sectionTitle}>📁 Log History</h2>
          {sortedDates.length === 0 && (
            <p style={{ color: "#8899aa", textAlign: "center", marginTop: 40 }}>No logs saved yet.</p>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {sortedDates.map((d) => {
              const log = logs[d];
              return (
                <div key={d} style={historyCard}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 16, color: "#f0a500" }}>{formatDate(d)}</div>
                    <div style={{ color: "#8899aa", fontSize: 12, marginTop: 4 }}>
                      Section A: {log.sectionA?.length || 0} jobs &nbsp;|&nbsp;
                      Section B: {log.sectionB?.length || 0} planned &nbsp;|&nbsp;
                      Section C: {log.sectionC?.length || 0} inspections &nbsp;|&nbsp;
                      Section D: {log.sectionD?.length || 0} critical items
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => { setSelectedDate(d); setView("form"); }} style={editBtn}>
                      Edit
                    </button>
                    <button onClick={() => deleteLog(d)} style={delHistBtn}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={container}>
          {/* Date picker */}
          <div style={datePicker}>
            <label style={{ color: "#8899aa", fontSize: 13 }}>Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={dateInput}
            />
            <span style={{ color: "#f0a500", fontWeight: 700, fontSize: 14 }}>
              {formatDate(selectedDate)}
            </span>
            {logs[selectedDate] && <span style={existsBadge}>Existing entry</span>}
          </div>

          {/* Section A */}
          <Section letter="A">
            <TableEditor
              columns={[
                { key: "equipment", label: "Equipment", width: 160 },
                { key: "job", label: "Job Planned", width: 220 },
                { key: "status", label: "Status", width: 200 },
                { key: "remarks", label: "Remarks", width: 160 },
              ]}
              rows={currentLog.sectionA}
              onChange={updateA}
              addRow={addA}
              removeRow={removeA}
            />
          </Section>

          {/* Section B */}
          <Section letter="B">
            <div style={{ color: "#8899aa", fontSize: 12, marginBottom: 10 }}>
              Jobs planned for the subsequent day
            </div>
            <TableEditor
              columns={[
                { key: "equipment", label: "Equipment", width: 200 },
                { key: "job", label: "Job Planned", width: 360 },
              ]}
              rows={currentLog.sectionB}
              onChange={updateB}
              addRow={addB}
              removeRow={removeB}
            />
          </Section>

          {/* Section C */}
          <Section letter="C">
            <TableEditor
              columns={[
                { key: "equipment", label: "Equipment", width: 160 },
                { key: "defect", label: "Defect", width: 200 },
                { key: "plan", label: "Plan", width: 200 },
                { key: "status", label: "Status", width: 140 },
              ]}
              rows={currentLog.sectionC}
              onChange={updateC}
              addRow={addC}
              removeRow={removeC}
            />
          </Section>

          {/* Section D */}
          <Section letter="D">
            <TableEditor
              columns={[
                { key: "equipment", label: "Equipment", width: 160 },
                { key: "item", label: "Critical Item Required", width: 220 },
                { key: "source", label: "Source (ESF/ARS/Indented/Local/Others)", width: 200 },
                { key: "remarks", label: "Remarks", width: 160 },
              ]}
              rows={currentLog.sectionD}
              onChange={updateD}
              addRow={addD}
              removeRow={removeD}
            />
          </Section>

          {/* Save */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 24 }}>
            {saved && <span style={savedMsg}>✓ Saved successfully</span>}
            <button onClick={saveLog} style={saveBtn}>💾 Save Log</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const appShell = {
  minHeight: "100vh",
  background: "#070f1a",
  fontFamily: "'Courier New', monospace",
  color: "#c8d8e8",
};

const header = {
  background: "linear-gradient(135deg, #0a1a2e 0%, #0d2340 100%)",
  borderBottom: "2px solid #f0a500",
  padding: "18px 28px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const headerTitle = {
  fontSize: 22,
  fontWeight: 900,
  color: "#f0a500",
  letterSpacing: 2,
  textTransform: "uppercase",
};

const headerSub = {
  fontSize: 11,
  color: "#6688aa",
  marginTop: 4,
  letterSpacing: 1,
};

const container = {
  maxWidth: 1100,
  margin: "0 auto",
  padding: "24px 20px 60px",
};

const datePicker = {
  display: "flex",
  alignItems: "center",
  gap: 16,
  background: "#0d1b2a",
  border: "1px solid #1e3a5a",
  borderRadius: 8,
  padding: "14px 18px",
  marginBottom: 20,
};

const dateInput = {
  background: "#0a1520",
  border: "1px solid #2a4a6a",
  borderRadius: 5,
  color: "#c8d8e8",
  padding: "6px 10px",
  fontSize: 14,
  outline: "none",
};

const existsBadge = {
  background: "#1a4a1a",
  color: "#4aff4a",
  fontSize: 11,
  borderRadius: 4,
  padding: "3px 8px",
  fontWeight: 700,
};

const sectionCard = {
  background: "#0a1520",
  border: "1px solid #1e3a5a",
  borderRadius: 10,
  marginBottom: 16,
  overflow: "hidden",
};

const sectionHeader = {
  width: "100%",
  background: "linear-gradient(90deg, #0d2340, #0a1a2e)",
  border: "none",
  borderBottom: "1px solid #1e3a5a",
  padding: "12px 16px",
  display: "flex",
  alignItems: "center",
  gap: 12,
  cursor: "pointer",
  color: "#c8d8e8",
};

const sectionBadge = {
  background: "#f0a500",
  color: "#070f1a",
  borderRadius: 5,
  width: 26,
  height: 26,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 900,
  fontSize: 14,
  flexShrink: 0,
};

const sectionTitle = {
  color: "#f0a500",
  fontWeight: 900,
  letterSpacing: 2,
  fontSize: 16,
  marginBottom: 18,
  textTransform: "uppercase",
};

const th = {
  background: "#0d2340",
  color: "#f0a500",
  padding: "8px 10px",
  fontWeight: 700,
  fontSize: 11,
  textAlign: "left",
  textTransform: "uppercase",
  letterSpacing: 0.5,
  borderBottom: "2px solid #1e3a5a",
  whiteSpace: "nowrap",
};

const td = {
  padding: "6px 8px",
  borderBottom: "1px solid #0d1b2a",
  verticalAlign: "top",
};

const textareaStyle = {
  width: "100%",
  background: "#070f1a",
  border: "1px solid #1e3a5a",
  borderRadius: 4,
  color: "#c8d8e8",
  padding: "5px 7px",
  fontSize: 12,
  resize: "vertical",
  outline: "none",
  fontFamily: "inherit",
  boxSizing: "border-box",
  minWidth: 100,
};

const selectStyle = {
  background: "#070f1a",
  border: "1px solid #1e3a5a",
  borderRadius: 4,
  color: "#c8d8e8",
  padding: "5px 7px",
  fontSize: 12,
  outline: "none",
  width: "100%",
};

const addRowBtn = {
  marginTop: 10,
  background: "transparent",
  border: "1px dashed #2a5a3a",
  color: "#4aaa6a",
  borderRadius: 5,
  padding: "6px 18px",
  cursor: "pointer",
  fontSize: 12,
  fontFamily: "inherit",
};

const deleteBtn = {
  background: "transparent",
  border: "none",
  color: "#aa3333",
  cursor: "pointer",
  fontSize: 16,
  padding: "2px 6px",
};

const saveBtn = {
  background: "linear-gradient(135deg, #c48000, #f0a500)",
  color: "#070f1a",
  border: "none",
  borderRadius: 7,
  padding: "12px 32px",
  fontSize: 14,
  fontWeight: 900,
  cursor: "pointer",
  letterSpacing: 1,
  fontFamily: "inherit",
};

const navBtn = {
  background: "transparent",
  border: "1px solid #f0a500",
  color: "#f0a500",
  borderRadius: 6,
  padding: "8px 16px",
  cursor: "pointer",
  fontSize: 13,
  fontFamily: "inherit",
};

const savedMsg = {
  color: "#4aff4a",
  fontSize: 13,
  alignSelf: "center",
  fontWeight: 700,
};

const historyCard = {
  background: "#0d1b2a",
  border: "1px solid #1e3a5a",
  borderRadius: 8,
  padding: "14px 18px",
  display: "flex",
  alignItems: "center",
  gap: 12,
};

const editBtn = {
  background: "#0d2340",
  border: "1px solid #f0a500",
  color: "#f0a500",
  borderRadius: 5,
  padding: "6px 16px",
  cursor: "pointer",
  fontSize: 12,
  fontFamily: "inherit",
};

const delHistBtn = {
  background: "transparent",
  border: "1px solid #aa3333",
  color: "#aa3333",
  borderRadius: 5,
  padding: "6px 12px",
  cursor: "pointer",
  fontSize: 12,
  fontFamily: "inherit",
};
