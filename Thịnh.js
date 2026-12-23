const STORAGE_KEYS = {
  rooms: "tro_rooms_v1",
  tenants: "tro_tenants_v1",
  auth: "tro_auth_v1",
  contracts: "tro_contracts_v1",
  readings: "tro_readings_v1",
  invoices: "tro_invoices_v1"
};

const defaultRooms = [
  { id: 1, code: "P101", area: 22, price: 3200000, status: "Trống" },
  { id: 2, code: "P102", area: 25, price: 3600000, status: "Đã thuê" },
  { id: 3, code: "P201", area: 30, price: 4200000, status: "Trống" }
];

let rooms = JSON.parse(localStorage.getItem(STORAGE_KEYS.rooms)) || defaultRooms;
let tenants = JSON.parse(localStorage.getItem(STORAGE_KEYS.tenants)) || [
  { id: 1, name: "Nguyễn Văn An", phone: "0912345678", cccd: "001205001122", roomCode: "P102" }
];

const load = (key) => JSON.parse(localStorage.getItem(key));
const today = () => new Date().toLocaleDateString("sv-SE");
let readings = load(STORAGE_KEYS.readings) || [];
let invoices = load(STORAGE_KEYS.invoices) || [];

let contracts = load(STORAGE_KEYS.contracts) || tenants
  .filter((t, i) => rooms.some((r) => r.code === t.roomCode) && tenants.findIndex((x) => x.roomCode === t.roomCode) === i)
  .map((t) => {
    const price = rooms.find((r) => r.code === t.roomCode).price;
    return { id: t.id, tenantId: t.id, tenantName: t.name, roomCode: t.roomCode, start: today(),
      end: `${new Date().getFullYear() + 1}-12-31`, price, deposit: price, ended: "" };
  });


const activeContract = (code) => contracts.find((c) => c.roomCode === code && !c.ended);
const hasRecords = (code) => [tenants, contracts, readings, invoices].some((l) => l.some((x) => x.roomCode === code));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const $ = (id) => document.getElementById(id);
const sum = (list) => list.reduce((s, i) => s + i.total, 0);
const options = (id, list) => {
  const el = $(id), old = el.value;
  el.innerHTML = list.map(([v, text]) => `<option value="${esc(v)}">${esc(text)}</option>`).join("");
  if (list.some(([v]) => String(v) === old)) el.value = old;
};
const table = (id, rows, cols) =>
  ($(id).innerHTML = rows.join("") || `<tr><td colspan="${cols}" class="muted">Chưa có dữ liệu.</td></tr>`);
const row = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const button = (text, call) => `<button class="btn small" onclick="${call}">${text}</button>`;

const saveAll = () => {

  rooms = rooms.map((r) => ({ ...r, status: activeContract(r.code) ? "Đã thuê" : "Trống" }));
  ["contracts", "readings", "invoices"].forEach((k) =>
    localStorage.setItem(STORAGE_KEYS[k], JSON.stringify({ contracts, readings, invoices }[k])));
  localStorage.setItem(STORAGE_KEYS.rooms, JSON.stringify(rooms));
  localStorage.setItem(STORAGE_KEYS.tenants, JSON.stringify(tenants));
};

const commit = () => { saveAll(); renderAll(); };
const formatMoney = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";

const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");

function checkAuth() {
  const loggedIn = localStorage.getItem(STORAGE_KEYS.auth) === "true";
  loginView.classList.toggle("hidden", loggedIn);
  appView.classList.toggle("hidden", !loggedIn);
  if (loggedIn) {
    saveAll();
    renderAll();
  }
}

document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const pass = document.getElementById("login-password").value;
  if (email === "admin@tro.vn" && pass === "123456") {
    localStorage.setItem(STORAGE_KEYS.auth, "true");
    document.getElementById("login-error").textContent = "";
    checkAuth();
  } else {
    document.getElementById("login-error").textContent = "Sai email hoặc mật khẩu demo.";
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.auth);
  checkAuth();
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
  });
});

function renderDashboard() {
  const total = rooms.length;
  const vacant = rooms.filter((r) => r.status === "Trống").length;
  const occupied = total - vacant;
  const revenue = contracts.filter((c) => !c.ended).reduce((s, c) => s + c.price, 0);
  const thisMonth = today().slice(0, 7);
  $("stat-paid").textContent = formatMoney(sum(invoices.filter((i) => i.paid && i.month === thisMonth)));
  $("stat-unpaid").textContent = invoices.filter((i) => !i.paid).length;

  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-vacant").textContent = vacant;
  document.getElementById("stat-occupied").textContent = occupied;
  document.getElementById("stat-revenue").textContent = formatMoney(revenue);
}

function renderRooms() {
  const q = document.getElementById("search-room").value.trim().toLowerCase();
  const st = document.getElementById("filter-status").value;
  const maxPrice = Number(document.getElementById("max-price").value) || Infinity;

  const list = rooms.filter(
    (r) =>
      r.code.toLowerCase().includes(q) &&
      (st === "ALL" || r.status === st) &&
      r.price <= maxPrice
  );

  const tbody = document.getElementById("rooms-tbody");
  tbody.innerHTML = list
    .map(
      (r) => `
      <tr>
        <td>${esc(r.code)}</td>
        <td>${r.area} m²</td>
        <td>${formatMoney(r.price)}</td>
        <td><span class="badge ${r.status === "Trống" ? "ok" : "busy"}">${r.status}</span></td>
        <td>
          <button class="btn small" onclick="editRoom(${r.id})">Sửa</button>
          <button class="btn small" onclick="deleteRoom(${r.id})">Xóa</button>
        </td>
      </tr>`
    )
    .join("");
}

document.getElementById("room-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("room-id").value;
  const roomData = {
    code: document.getElementById("room-code").value.trim().toUpperCase(),
    area: Number(document.getElementById("room-area").value),
    price: Number(document.getElementById("room-price").value)
  };

  const old = rooms.find((r) => r.id === Number(id));
  if (rooms.some((r) => r.code === roomData.code && r !== old)) return alert("Mã phòng đã tồn tại.");
  if (old && old.code !== roomData.code && hasRecords(old.code)) return alert("Phòng đã có dữ liệu nên không đổi mã được.");

  if (id) {
    rooms = rooms.map((r) => (r.id === Number(id) ? { ...r, ...roomData } : r));
    document.getElementById("room-id").value = "";
  } else {
    rooms.push({ id: Date.now(), ...roomData });
  }
  saveAll();
  e.target.reset();
  renderAll();
});

window.editRoom = (id) => {
  const r = rooms.find((item) => item.id === id);
  if (!r) return;
  document.getElementById("room-id").value = r.id;
  document.getElementById("room-code").value = r.code;
  document.getElementById("room-area").value = r.area;
  document.getElementById("room-price").value = r.price;
};

window.deleteRoom = (id) => {
  if (hasRecords(rooms.find((r) => r.id === id).code)) return alert("Phòng đã có khách hoặc dữ liệu, không xóa được.");
  if (!confirm("Xóa phòng này?")) return;
  rooms = rooms.filter((r) => r.id !== id);
  saveAll();
  renderAll();
};

function renderTenants() {
  const select = document.getElementById("tenant-room");
  select.innerHTML = rooms
    .map((r) => `<option value="${r.code}">${r.code} (${r.status})</option>`)
    .join("");

  const tbody = document.getElementById("tenants-tbody");
  tbody.innerHTML = tenants
    .map(
      (t) => `
      <tr>
        <td>${esc(t.name)}</td>
        <td>${esc(t.phone)}</td>
        <td>${esc(t.cccd)}</td>
        <td>${t.roomCode}</td>
        <td><button class="btn small" onclick="deleteTenant(${t.id})">Xóa</button></td>
      </tr>`
    )
    .join("");
}

document.getElementById("tenant-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const roomCode = document.getElementById("tenant-room").value;
  tenants.push({
    id: Date.now(),
    name: document.getElementById("tenant-name").value.trim(),
    phone: document.getElementById("tenant-phone").value.trim(),
    cccd: document.getElementById("tenant-cccd").value.trim(),
    roomCode
  });
  saveAll();
  e.target.reset();
  renderAll();
});

window.deleteTenant = (id) => {
  if (contracts.some((c) => c.tenantId === id && !c.ended)) return alert("Hãy kết thúc hợp đồng của khách trước.");
  if (!confirm("Xóa khách này?")) return;
  tenants = tenants.filter((t) => t.id !== id);
  saveAll();
  renderAll();
};

["search-room", "filter-status", "max-price"].forEach((id) =>
  document.getElementById(id).addEventListener("input", renderRooms)
);

function renderAll() {
  renderDashboard();
  renderRooms();
  renderTenants();
  if (typeof renderContracts === "function") renderContracts();
  if (typeof renderReadings === "function") renderReadings();
  if (typeof renderInvoices === "function") renderInvoices();
  if (typeof renderReports === "function") renderReports();
}
