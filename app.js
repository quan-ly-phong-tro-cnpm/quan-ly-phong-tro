const STORAGE_KEYS = {
  rooms: "tro_rooms_v1",
  tenants: "tro_tenants_v1",
  auth: "tro_auth_v1"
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

const saveAll = () => {
  localStorage.setItem(STORAGE_KEYS.rooms, JSON.stringify(rooms));
  localStorage.setItem(STORAGE_KEYS.tenants, JSON.stringify(tenants));
};

const formatMoney = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";

const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");

function checkAuth() {
  const loggedIn = localStorage.getItem(STORAGE_KEYS.auth) === "true";
  loginView.classList.toggle("hidden", loggedIn);
  appView.classList.toggle("hidden", !loggedIn);
  if (loggedIn) renderAll();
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
  const revenue = rooms.filter((r) => r.status === "Đã thuê").reduce((s, r) => s + r.price, 0);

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
        <td>${r.code}</td>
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
    price: Number(document.getElementById("room-price").value),
    status: document.getElementById("room-status").value
  };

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
  document.getElementById("room-status").value = r.status;
};

window.deleteRoom = (id) => {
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
        <td>${t.name}</td>
        <td>${t.phone}</td>
        <td>${t.cccd}</td>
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
  rooms = rooms.map((r) => (r.code === roomCode ? { ...r, status: "Đã thuê" } : r));
  saveAll();
  e.target.reset();
  renderAll();
});

window.deleteTenant = (id) => {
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
}

checkAuth();
