// ===== 0. კონფიგურაცია =====
const GOOGLE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbwzNZU42KUzxhUx3anmnus0yqLygInzm8s7wv6p0rGha62aOfpnbV4JVsUmXxxWgBmhsQ/exec";
const DEADLINE = new Date("2026-12-23T23:59:59+04:00").getTime(); // ქუთაისის დრო (UTC+4)

const $ = (id) => document.getElementById(id);

function flash(el, text, ok = true, ms = 5000) {
  el.style.color = ok ? "#16794f" : "#b91c1c";
  el.textContent = text;
  if (ms)
    setTimeout(() => {
      if (el.textContent === text) el.textContent = "";
    }, ms);
}

const ERRORS = {
  DUPLICATE: "ეს მონაწილე უკვე დარეგისტრირებულია.",
  CLOSED: "რეგისტრაცია დასრულებულია, წილისყრა უკვე ჩატარდა.",
  INVALID: "შეავსე ყველა სავალდებულო ველი.",
  TOO_MANY: "ძალიან ბევრი მცდელობა. სცადე 10 წუთის შემდეგ.",
  NOT_DRAWN: "წილისყრა ჯერ არ ჩატარებულა. დაელოდე 19 დეკემბრის შემდეგ!",
  NOT_FOUND: "სახელი, გვარი ან კოდი ვერ მოიძებნა. გადაამოწმე მონაცემები.",
  BAD_PASSWORD: "პაროლი არასწორია.",
  NOT_ENOUGH: "წილისყრისთვის საჭიროა მინიმუმ 2 მონაწილე.",
  DRAWN_LOCKED:
    "წილისყრის შემდეგ წაშლა შეუძლებელია. ჯერ თავიდან ჩაატარე წილისყრა.",
};
const errText = (err) => ERRORS[err.code] || "შეცდომა მოხდა. სცადე თავიდან.";

async function api(action, data = {}) {
  const res = await fetch(GOOGLE_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...data }),
  });
  if (!res.ok) throw Object.assign(new Error("network"), { code: "NETWORK" });
  const json = await res.json();
  if (json.status !== "ok") {
    throw Object.assign(new Error(json.message || "error"), {
      code: json.code,
    });
  }
  return json;
}

// ===== 1. თოვლის ეფექტი =====
const snowContainer = $("snow");
for (let i = 0; i < 25; i++) {
  const flake = document.createElement("div");
  flake.className = "snowflake";
  flake.textContent = "❄";
  flake.style.left = Math.random() * 100 + "vw";
  flake.style.fontSize = Math.random() * 14 + 10 + "px";
  flake.style.animationDuration = Math.random() * 6 + 6 + "s";
  flake.style.animationDelay = Math.random() * 5 + "s";
  snowContainer.appendChild(flake);
}

// ===== 2. უკუთვლის ტაიმერი =====
const timer = setInterval(updateCountdown, 1000);
function updateCountdown() {
  const diff = DEADLINE - Date.now();
  if (diff <= 0) {
    clearInterval(timer);
    $("countdown").innerHTML = "<strong>რეგისტრაცია დასრულებულია!</strong>";
    return;
  }
  const pad = (n) => String(n).padStart(2, "0");
  $("days").textContent = pad(Math.floor(diff / 86400000));
  $("hours").textContent = pad(Math.floor((diff % 86400000) / 3600000));
  $("minutes").textContent = pad(Math.floor((diff % 3600000) / 60000));
  $("seconds").textContent = pad(Math.floor((diff % 60000) / 1000));
}
updateCountdown();

// ===== 3. რეგისტრაცია =====
$("santaForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("submitBtn");
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "იგზავნება...";

  const payload = {
    firstName: $("firstName").value.trim(),
    lastName: $("lastName").value.trim(),
    wishlist: $("wishlist").value.trim(),
    avoid: $("avoid").value.trim(),
  };

  try {
    await api("register", payload);
    e.target.reset();
    flash(
      $("successMsg"),
      `გმადლობთ, ${payload.firstName}! შენი მონაცემი წარმატებით გაიგზავნა 🎄`,
    );
  } catch (err) {
    flash($("successMsg"), errText(err), false);
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
});

// ===== 4. მონაწილის მიერ თავისი ადრესატის ნახვა =====
function line(label, value) {
  const p = document.createElement("p");
  const b = document.createElement("strong");
  b.textContent = label + " ";
  p.append(b, document.createTextNode(value));
  return p;
}

$("lookupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const box = $("matchResult");
  box.style.display = "block";
  box.replaceChildren(document.createTextNode("მოწმდება..."));

  try {
    const { receiver: r } = await api("lookup", {
      firstName: $("lookupFirstName").value.trim(),
      lastName: $("lookupLastName").value.trim(),
      code: $("lookupCode").value.trim(),
    });

    const h = document.createElement("h4");
    h.style.cssText = "margin-bottom:8px;color:#141414";
    const name = document.createElement("span");
    name.style.color = "#d92626";
    name.textContent = `${r.firstName} ${r.lastName}`;
    h.append("🎁 შენი ადრესატია: ", name);

    const note = document.createElement("p");
    note.style.cssText = "margin-top:8px;font-size:13px;color:#666";
    note.textContent =
      "ბიუჯეტი: 20-30 ლარი • შეხვედრა: 25 დეკემბერს, 18:00 აუდიტორიაში.";

    box.replaceChildren(
      h,
      line("მინიშნება:", r.wishlist),
      line("არასასურველი:", r.avoid || "არ არის მითითებული"),
      note,
    );
  } catch (err) {
    const s = document.createElement("span");
    s.style.cssText = "color:#b91c1c;font-weight:700";
    s.textContent = errText(err);
    box.replaceChildren(s);
  }
});

// ===== 5. ორგანიზატორის პანელი =====
let adminPassword = "";
let participants = [];

async function loadAdmin() {
  const res = await api("adminList", { password: adminPassword });
  participants = res.participants;
  renderTable();
  renderCodes(res.codes);
}

$("adminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  adminPassword = $("adminPassword").value;
  try {
    await loadAdmin();
    $("adminLogin").style.display = "none";
    $("adminPanel").style.display = "block";
    $("adminPassword").value = "";
  } catch (err) {
    adminPassword = "";
    flash($("adminMsg"), errText(err), false);
  }
});

$("logoutBtn").addEventListener("click", () => {
  adminPassword = "";
  participants = [];
  $("participantsBody").replaceChildren();
  $("adminPanel").style.display = "none";
  $("adminLogin").style.display = "block";
});

function renderTable() {
  const tbody = $("participantsBody");
  tbody.replaceChildren();
  $("count").textContent = participants.length;

  const q = $("searchInput").value.trim().toLowerCase();
  const filtered = participants.filter((p) =>
    `${p.firstName} ${p.lastName} ${p.wishlist} ${p.avoid}`
      .toLowerCase()
      .includes(q),
  );

  if (filtered.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.style.cssText = "text-align:center;color:#777";
    td.textContent = participants.length
      ? "ვერაფერი მოიძებნა"
      : "მონაწილეები ჯერ არ არის დამატებული";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach((p, i) => {
    const tr = document.createElement("tr");
    const cells = [
      String(i + 1),
      `${p.firstName} ${p.lastName}`,
      p.wishlist,
      p.avoid || "—",
    ];
    cells.forEach((text, idx) => {
      const td = document.createElement("td");
      if (idx === 1) {
        const s = document.createElement("strong");
        s.textContent = text;
        td.appendChild(s);
      } else {
        td.textContent = text;
      }
      tr.appendChild(td);
    });

    const td = document.createElement("td");
    const del = document.createElement("button");
    del.className = "delete-btn";
    del.dataset.id = p.id;
    del.textContent = "წაშლა";
    td.appendChild(del);
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
}

$("participantsBody").addEventListener("click", async (e) => {
  const btn = e.target.closest(".delete-btn");
  if (!btn || !confirm("დარწმუნებული ხარ, რომ გინდა წაშლა?")) return;
  try {
    await api("adminDelete", { password: adminPassword, id: btn.dataset.id });
    await loadAdmin();
  } catch (err) {
    flash($("adminStatus"), errText(err), false);
  }
});

$("searchInput").addEventListener("input", renderTable);

$("syncBtn").addEventListener("click", async () => {
  try {
    await loadAdmin();
    flash($("adminStatus"), "ბაზა განახლდა ✔");
  } catch (err) {
    flash($("adminStatus"), errText(err), false);
  }
});

function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

$("exportBtn").addEventListener("click", () => {
  if (participants.length === 0) {
    flash($("adminStatus"), "ბაზა ცარიელია!", false);
    return;
  }
  let csv = "\uFEFFსახელი,გვარი,მინიშნება / სურვილები,არასასურველი\n";
  participants.forEach((p) => {
    csv +=
      [p.firstName, p.lastName, p.wishlist, p.avoid].map(csvCell).join(",") +
      "\n";
  });
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "secret_santa_kutaisi.csv";
  a.click();
  URL.revokeObjectURL(url);
});

// ===== 6. წილისყრა (სერვერზე) =====
function renderCodes(codes) {
  const box = $("resultsBox");
  const grid = $("pairsGrid");
  grid.replaceChildren();
  if (!codes || codes.length === 0) {
    box.style.display = "none";
    return;
  }
  codes.forEach((c) => {
    const card = document.createElement("div");
    card.className = "pair-card";
    const strong = document.createElement("strong");
    strong.textContent = `${c.firstName} ${c.lastName}`;
    const code = document.createElement("code");
    code.textContent = c.code;
    card.append(strong, " → კოდი: ", code);
    grid.appendChild(card);
  });
  box.style.display = "block";
}

async function runDraw(force = false) {
  try {
    await api("adminDraw", { password: adminPassword, force });
    await loadAdmin();
    flash($("adminStatus"), "წილისყრა ჩატარდა და შეინახა ✔");
    $("resultsBox").scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    if (err.code === "ALREADY_DRAWN") {
      if (
        confirm(
          "წილისყრა უკვე ჩატარებულია. თავიდან ჩატარება წაშლის ძველ წყვილებს და კოდებს. გავაგრძელო?",
        )
      ) {
        return runDraw(true);
      }
      return;
    }
    flash($("adminStatus"), errText(err), false);
  }
}

$("drawBtn").addEventListener("click", () => {
  if (Date.now() < new Date("2026-12-23T00:00:00+04:00").getTime()) { 
    if (!confirm("წილისყრა დაგეგმილია 19 დეკემბერს. გინდა წინასწარ ჩაატარო?"))
      return;
  }
  runDraw();
});
