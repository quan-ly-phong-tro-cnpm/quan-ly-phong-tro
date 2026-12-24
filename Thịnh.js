const STORAGE_KEY = "qlpt_data_v1";
const DEMO_EMAIL = "admin@tro.vn";
const DEMO_PASS = "123456";

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(num) {
  return Number(num || 0).toLocaleString("vi-VN") + "đ";
}

function isValidRoomCode(code) {
  return /^[A-Za-z0-9_-]{1,15}$/.test(String(code || "").trim());
}

function loadDefaultData() {
  return {
    rooms: [
      { id: "r1", code: "P101", area: 18, price: 2500000, status: "Trống" },
      { id: "r2", code: "P102", area: 24, price: 3600000, status: "Đã thuê" },
      { id: "r3", code: "P201", area: 20, price: 3000000, status: "Trống" }
    ],
    tenants: [
      { id: "t1", name: "Nguyễn Văn An", phone: "0912345678", cccd: "001205001122", roomId: "r2" }
    ],
    contracts: [
      {
        id: "c1",
        roomId: "r2",
        tenantId: "t1",
        startDate: "2026-10-01",
        endDate: "2027-04-01",
        deposit: 3600000,
        status: "Hiệu lực"
      }
    ],
    utilities: [],
    invoices: []
  };
}

function getData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = loadDefaultData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw);
    return {
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      tenants: Array.isArray(parsed.tenants) ? parsed.tenants : [],
      contracts: Array.isArray(parsed.contracts) ? parsed.contracts : [],
      utilities: Array.isArray(parsed.utilities) ? parsed.utilities : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : []
    };
  } catch (e) {
    const def = loadDefaultData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(def));
    return def;
  }
}

let state = getData();

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function genId(prefix) {
  return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
}

// Đồng bộ trạng thái phòng theo khách thuê & hợp đồng hiệu lực
function syncRoomOccupancy() {
  state.rooms.forEach((room) => {
    const hasTenant = state.tenants.some((t) => t.roomId === room.id);
    const hasActiveContract = state.contracts.some(
      (c) => c.roomId === room.id && c.status === "Hiệu lực"
    );
    room.status = hasTenant || hasActiveContract ? "Đã thuê" : "Trống";
  });
}

// ĐIỀU HƯỚNG TAB
function switchTab(tabName) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === "tab-" + tabName);
  });
  closeSidebarMobile();
}

function closeSidebarMobile() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");
  if (sidebar) sidebar.classList.remove("open");
  if (overlay) overlay.hidden = true;
}

// RENDER DASHBOARD
function renderDashboard() {
  const total = state.rooms.length;
  const occupied = state.rooms.filter((r) => r.status === "Đã thuê").length;
  const empty = total - occupied;
  const expectedRevenue = state.rooms
    .filter((r) => r.status === "Đã thuê")
    .reduce((sum, r) => sum + Number(r.price || 0), 0);

  const collectedMonth = state.invoices
    .filter((inv) => inv.status === "Đã thu")
    .reduce((sum, inv) => sum + Number(inv.total || 0), 0);
  const unpaidCount = state.invoices.filter((inv) => inv.status !== "Đã thu").length;

  document.getElementById("kpiTotalRooms").textContent = String(total);
  document.getElementById("kpiEmptyRooms").textContent = String(empty);
  document.getElementById("kpiOccupiedRooms").textContent = String(occupied);
  document.getElementById("kpiExpectedRevenue").textContent = formatMoney(expectedRevenue);
  document.getElementById("kpiCollectedMonth").textContent = formatMoney(collectedMonth);
  document.getElementById("kpiUnpaidInvoices").textContent = String(unpaidCount);
}

// RENDER PHÒNG
function renderRooms() {
  const q = (document.getElementById("roomSearch").value || "").trim().toLowerCase();
  const statusFilter = document.getElementById("roomFilterStatus").value;
  const maxPriceRaw = document.getElementById("roomFilterMaxPrice").value;
  const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : null;

  const list = state.rooms.filter((r) => {
    if (q && !r.code.toLowerCase().includes(q)) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (maxPrice !== null && !Number.isNaN(maxPrice) && Number(r.price) > maxPrice) return false;
    return true;
  });

  const tbody = document.getElementById("roomTableBody");
  tbody.innerHTML = "";
  list.forEach((r) => {
    const tr = document.createElement("tr");
    const badgeClass = r.status === "Trống" ? "badge-empty" : "badge-occupied";
    tr.innerHTML = `
      <td><strong>${escapeHtml(r.code)}</strong></td>
      <td>${escapeHtml(r.area)} m²</td>
      <td>${escapeHtml(formatMoney(r.price))}</td>
      <td><span class="badge ${badgeClass}">${escapeHtml(r.status)}</span></td>
      <td class="action-cell">
        <button class="btn btn-secondary btn-sm" type="button" data-edit-room="${escapeHtml(r.id)}">Sửa</button>
        <button class="btn btn-danger btn-sm" type="button" data-del-room="${escapeHtml(r.id)}">Xóa</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-edit-room]").forEach((btn) => {
    btn.addEventListener("click", () => startEditRoom(btn.dataset.editRoom));
  });
  tbody.querySelectorAll("[data-del-room]").forEach((btn) => {
    btn.addEventListener("click", () => deleteRoom(btn.dataset.delRoom));
  });
}

function resetRoomForm() {
  document.getElementById("roomForm").reset();
  document.getElementById("roomEditId").value = "";
  document.getElementById("roomFormTitle").textContent = "Thêm phòng mới";
  document.getElementById("roomCancelEditBtn").hidden = true;
}

function startEditRoom(id) {
  const room = state.rooms.find((r) => r.id === id);
  if (!room) return;
  document.getElementById("roomEditId").value = room.id;
  document.getElementById("roomCode").value = room.code;
  document.getElementById("roomArea").value = room.area;
  document.getElementById("roomPrice").value = room.price;
  document.getElementById("roomStatus").value = room.status;
  document.getElementById("roomFormTitle").textContent = "Sửa phòng " + room.code;
  document.getElementById("roomCancelEditBtn").hidden = false;
}

function deleteRoom(id) {
  const hasData =
    state.tenants.some((t) => t.roomId === id) ||
    state.contracts.some((c) => c.roomId === id) ||
    state.invoices.some((i) => i.roomId === id);
  if (hasData) {
    alert("Phòng đã có khách hoặc dữ liệu, không xóa được.");
    return;
  }
  state.rooms = state.rooms.filter((r) => r.id !== id);
  saveData();
  renderAll();
}

// RENDER DROPDOWN PHÒNG CHO KHÁCH THUÊ
function renderTenantRoomOptions(selectedRoomId = "") {
  const sel = document.getElementById("tenantRoomId");
  const currentEditId = document.getElementById("tenantEditId").value;
  sel.innerHTML = "";

  const availableRooms = state.rooms.filter((r) => {
    if (r.id === selectedRoomId) return true;
    const occupiedByOther = state.tenants.some(
      (t) => t.roomId === r.id && t.id !== currentEditId
    );
    return r.status === "Trống" && !occupiedByOther;
  });

  if (availableRooms.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "-- Không còn phòng trống --";
    sel.appendChild(opt);
    return;
  }

  availableRooms.forEach((r) => {
    const opt = document.createElement("option");
    opt.value = r.id;
    opt.textContent = `${r.code} (${formatMoney(r.price)})`;
    if (r.id === selectedRoomId) opt.selected = true;
    sel.appendChild(opt);
  });
}

// RENDER KHÁCH THUÊ
function renderTenants() {
  const q = (document.getElementById("tenantSearch").value || "").trim().toLowerCase();
  const list = state.tenants.filter((t) => {
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.phone.includes(q) ||
      t.cccd.includes(q)
    );
  });

  const tbody = document.getElementById("tenantTableBody");
  tbody.innerHTML = "";
  list.forEach((t) => {
    const room = state.rooms.find((r) => r.id === t.roomId);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(t.name)}</td>
      <td>${escapeHtml(t.phone)}</td>
      <td>${escapeHtml(t.cccd)}</td>
      <td>${escapeHtml(room ? room.code : "Chưa gán")}</td>
      <td class="action-cell">
        <button class="btn btn-secondary btn-sm" type="button" data-edit-tenant="${escapeHtml(t.id)}">Sửa</button>
        <button class="btn btn-danger btn-sm" type="button" data-del-tenant="${escapeHtml(t.id)}">Xóa</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-edit-tenant]").forEach((btn) => {
    btn.addEventListener("click", () => startEditTenant(btn.dataset.editTenant));
  });
  tbody.querySelectorAll("[data-del-tenant]").forEach((btn) => {
    btn.addEventListener("click", () => deleteTenant(btn.dataset.delTenant));
  });
}

function resetTenantForm() {
  document.getElementById("tenantForm").reset();
  document.getElementById("tenantEditId").value = "";
  document.getElementById("tenantFormTitle").textContent = "Thêm khách thuê";
  document.getElementById("tenantCancelEditBtn").hidden = true;
  renderTenantRoomOptions();
}

function startEditTenant(id) {
  const t = state.tenants.find((x) => x.id === id);
  if (!t) return;
  document.getElementById("tenantEditId").value = t.id;
  document.getElementById("tenantName").value = t.name;
  document.getElementById("tenantPhone").value = t.phone;
  document.getElementById("tenantCccd").value = t.cccd;
  document.getElementById("tenantFormTitle").textContent = "Sửa khách thuê";
  document.getElementById("tenantCancelEditBtn").hidden = false;
  renderTenantRoomOptions(t.roomId);
}

function deleteTenant(id) {
  const hasContract = state.contracts.some(
    (c) => c.tenantId === id && c.status === "Hiệu lực"
  );
  if (hasContract) {
    alert("Khách thuê đang có hợp đồng hiệu lực, không xóa được.");
    return;
  }
  state.tenants = state.tenants.filter((t) => t.id !== id);
  syncRoomOccupancy();
  saveData();
  renderAll();
}

function renderAll() {
  syncRoomOccupancy();
  renderDashboard();
  renderRooms();
  renderTenantRoomOptions(document.getElementById("tenantRoomId")?.value || "");
  renderTenants();
  if (typeof window.renderTV2 === "function") {
    window.renderTV2();
  }
}

// KHỞI TẠO SỰ KIỆN
document.addEventListener("DOMContentLoaded", () => {
  // Đăng nhập
  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const pass = document.getElementById("loginPassword").value;
    const err = document.getElementById("loginError");
    if (email === DEMO_EMAIL && pass === DEMO_PASS) {
      err.hidden = true;
      document.getElementById("loginScreen").hidden = true;
      document.getElementById("appShell").hidden = false;
      switchTab("dashboard");
      renderAll();
    } else {
      err.textContent = "Sai email hoặc mật khẩu demo.";
      err.hidden = false;
    }
  });

  // Đăng xuất -> reset về Dashboard
  document.getElementById("logoutBtn").addEventListener("click", () => {
    switchTab("dashboard");
    document.getElementById("loginForm").reset();
    document.getElementById("loginError").hidden = true;
    document.getElementById("appShell").hidden = true;
    document.getElementById("loginScreen").hidden = false;
  });

  // Menu tab & mobile drawer
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.getElementById("sidebarToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebarOverlay").hidden = false;
  });
  document.getElementById("sidebarOverlay").addEventListener("click", closeSidebarMobile);

  // Form phòng
  document.getElementById("roomForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const editId = document.getElementById("roomEditId").value;
    const code = document.getElementById("roomCode").value.trim().toUpperCase();
    const area = Number(document.getElementById("roomArea").value);
    const price = Number(document.getElementById("roomPrice").value);
    const status = document.getElementById("roomStatus").value;

    if (!isValidRoomCode(code)) {
      alert("Mã phòng chỉ gồm chữ, số, dấu gạch ngang/gạch dưới (tối đa 15 ký tự).");
      return;
    }
    const duplicated = state.rooms.some(
      (r) => r.code.toUpperCase() === code && r.id !== editId
    );
    if (duplicated) {
      alert("Mã phòng đã tồn tại.");
      return;
    }

    if (editId) {
      const target = state.rooms.find((r) => r.id === editId);
      if (target) {
        target.code = code;
        target.area = area;
        target.price = price;
        target.status = status;
      }
    } else {
      state.rooms.push({ id: genId("r"), code, area, price, status });
    }
    saveData();
    resetRoomForm();
    renderAll();
  });

  document.getElementById("roomCancelEditBtn").addEventListener("click", resetRoomForm);
  document.getElementById("roomSearch").addEventListener("input", renderRooms);
  document.getElementById("roomFilterStatus").addEventListener("change", renderRooms);
  document.getElementById("roomFilterMaxPrice").addEventListener("input", renderRooms);

  // Form khách thuê
  document.getElementById("tenantForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const editId = document.getElementById("tenantEditId").value;
    const name = document.getElementById("tenantName").value.trim();
    const phone = document.getElementById("tenantPhone").value.trim();
    const cccd = document.getElementById("tenantCccd").value.trim();
    const roomId = document.getElementById("tenantRoomId").value;

    if (!name) {
      alert("Tên khách thuê không được để trống.");
      return;
    }
    if (!/^0[0-9]{9}$/.test(phone)) {
      alert("SĐT phải gồm 10 chữ số và bắt đầu bằng 0.");
      return;
    }
    if (!/^[0-9]{12}$/.test(cccd)) {
      alert("CCCD phải gồm đúng 12 chữ số.");
      return;
    }
    if (!roomId) {
      alert("Vui lòng chọn phòng trống cho khách thuê.");
      return;
    }
    if (state.tenants.some((t) => t.phone === phone && t.id !== editId)) {
      alert("Số điện thoại này đã tồn tại.");
      return;
    }
    if (state.tenants.some((t) => t.cccd === cccd && t.id !== editId)) {
      alert("Số CCCD này đã tồn tại.");
      return;
    }

    if (editId) {
      const target = state.tenants.find((t) => t.id === editId);
      if (target) {
        target.name = name;
        target.phone = phone;
        target.cccd = cccd;
        target.roomId = roomId;
      }
    } else {
      state.tenants.push({ id: genId("t"), name, phone, cccd, roomId });
    }
    syncRoomOccupancy();
    saveData();
    resetTenantForm();
    renderAll();
  });

  document.getElementById("tenantCancelEditBtn").addEventListener("click", resetTenantForm);
  document.getElementById("tenantSearch").addEventListener("input", renderTenants);

  renderAll();
});
