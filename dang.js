const ELEC_UNIT_PRICE = 3500;
const WATER_UNIT_PRICE = 20000;

function fillSelectOptions(selectId, items, getLabel, emptyText) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = "";
  if (items.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = emptyText;
    sel.appendChild(opt);
    return;
  }
  items.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = getLabel(item);
    if (item.id === prev) opt.selected = true;
    sel.appendChild(opt);
  });
}

function renderContracts() {
  fillSelectOptions(
    "contractRoomId",
    state.rooms,
    (r) => `${r.code} (${r.status})`,
    "-- Chưa có phòng --"
  );
  fillSelectOptions(
    "contractTenantId",
    state.tenants,
    (t) => `${t.name} (${t.phone})`,
    "-- Chưa có khách --"
  );

  const tbody = document.getElementById("contractTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  state.contracts.forEach((c) => {
    const room = state.rooms.find((r) => r.id === c.roomId);
    const tenant = state.tenants.find((t) => t.id === c.tenantId);
    const badgeClass = c.status === "Hiệu lực" ? "badge-active" : "badge-ended";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(c.id)}</td>
      <td>${escapeHtml(room ? room.code : "-")}</td>
      <td>${escapeHtml(tenant ? tenant.name : "-")}</td>
      <td>${escapeHtml(c.startDate)} → ${escapeHtml(c.endDate)}</td>
      <td>${escapeHtml(formatMoney(c.deposit))}</td>
      <td><span class="badge ${badgeClass}">${escapeHtml(c.status)}</span></td>
      <td class="action-cell">
        ${
          c.status === "Hiệu lực"
            ? `<button class="btn btn-secondary btn-sm" type="button" data-end-contract="${escapeHtml(c.id)}">Thanh lý</button>`
            : ""
        }
        <button class="btn btn-danger btn-sm" type="button" data-del-contract="${escapeHtml(c.id)}">Xóa</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-end-contract]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = state.contracts.find((x) => x.id === btn.dataset.endContract);
      if (c) {
        c.status = "Đã thanh lý";
        syncRoomOccupancy();
        saveData();
        renderAll();
      }
    });
  });

  tbody.querySelectorAll("[data-del-contract]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.contracts = state.contracts.filter((x) => x.id !== btn.dataset.delContract);
      syncRoomOccupancy();
      saveData();
      renderAll();
    });
  });
}

function renderUtilities() {
  fillSelectOptions(
    "utilityRoomId",
    state.rooms,
    (r) => `${r.code} (${r.status})`,
    "-- Chưa có phòng --"
  );

  const tbody = document.getElementById("utilityTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  state.utilities.forEach((u) => {
    const room = state.rooms.find((r) => r.id === u.roomId);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(u.month)}</td>
      <td>${escapeHtml(room ? room.code : "-")}</td>
      <td>${escapeHtml(u.elecOld)} → ${escapeHtml(u.elecNew)}</td>
      <td>${escapeHtml(u.waterOld)} → ${escapeHtml(u.waterNew)}</td>
      <td>${escapeHtml(formatMoney(u.cost))}</td>
      <td><button class="btn btn-danger btn-sm" type="button" data-del-util="${escapeHtml(u.id)}">Xóa</button></td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-del-util]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.utilities = state.utilities.filter((x) => x.id !== btn.dataset.delUtil);
      saveData();
      renderAll();
    });
  });
}

function renderInvoices() {
  fillSelectOptions(
    "invoiceRoomId",
    state.rooms,
    (r) => `${r.code} (${formatMoney(r.price)})`,
    "-- Chưa có phòng --"
  );

  const tbody = document.getElementById("invoiceTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  state.invoices.forEach((inv) => {
    const room = state.rooms.find((r) => r.id === inv.roomId);
    const badgeClass = inv.status === "Đã thu" ? "badge-paid" : "badge-unpaid";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(inv.id)}</td>
      <td>${escapeHtml(room ? room.code : "-")}</td>
      <td>${escapeHtml(inv.month)}</td>
      <td>${escapeHtml(formatMoney(inv.roomFee))}</td>
      <td>${escapeHtml(formatMoney(inv.utilityFee))}</td>
      <td><strong>${escapeHtml(formatMoney(inv.total))}</strong></td>
      <td><span class="badge ${badgeClass}">${escapeHtml(inv.status)}</span></td>
      <td class="action-cell">
        ${
          inv.status !== "Đã thu"
            ? `<button class="btn btn-success btn-sm" type="button" data-pay-inv="${escapeHtml(inv.id)}">Đã thu</button>`
            : ""
        }
        <button class="btn btn-danger btn-sm" type="button" data-del-inv="${escapeHtml(inv.id)}">Xóa</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-pay-inv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inv = state.invoices.find((x) => x.id === btn.dataset.payInv);
      if (inv) {
        inv.status = "Đã thu";
        saveData();
        renderAll();
      }
    });
  });

  tbody.querySelectorAll("[data-del-inv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.invoices = state.invoices.filter((x) => x.id !== btn.dataset.delInv);
      saveData();
      renderAll();
    });
  });
}

function renderReports() {
  const totalInvoices = state.invoices.length;
  const totalCollected = state.invoices
    .filter((i) => i.status === "Đã thu")
    .reduce((s, i) => s + Number(i.total || 0), 0);
  const totalDebt = state.invoices
    .filter((i) => i.status !== "Đã thu")
    .reduce((s, i) => s + Number(i.total || 0), 0);
  const activeContracts = state.contracts.filter((c) => c.status === "Hiệu lực").length;

  document.getElementById("repTotalInvoices").textContent = String(totalInvoices);
  document.getElementById("repTotalCollected").textContent = formatMoney(totalCollected);
  document.getElementById("repTotalDebt").textContent = formatMoney(totalDebt);
  document.getElementById("repActiveContracts").textContent = String(activeContracts);

  const tbody = document.getElementById("reportTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  state.invoices.forEach((inv) => {
    const room = state.rooms.find((r) => r.id === inv.roomId);
    const badgeClass = inv.status === "Đã thu" ? "badge-paid" : "badge-unpaid";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(room ? room.code : "-")}</td>
      <td>${escapeHtml(inv.month)}</td>
      <td>${escapeHtml(formatMoney(inv.total))}</td>
      <td><span class="badge ${badgeClass}">${escapeHtml(inv.status)}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

window.renderTV2 = function () {
  renderContracts();
  renderUtilities();
  renderInvoices();
  renderReports();
};

document.addEventListener("DOMContentLoaded", () => {
  // Tạo hợp đồng
  document.getElementById("contractForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const roomId = document.getElementById("contractRoomId").value;
    const tenantId = document.getElementById("contractTenantId").value;
    const startDate = document.getElementById("contractStartDate").value;
    const endDate = document.getElementById("contractEndDate").value;
    const deposit = Number(document.getElementById("contractDeposit").value);

    if (!roomId || !tenantId) {
      alert("Vui lòng chọn đầy đủ phòng và khách thuê.");
      return;
    }
    if (endDate <= startDate) {
      alert("Ngày kết thúc phải sau ngày bắt đầu.");
      return;
    }
    state.contracts.push({
      id: genId("hd"),
      roomId,
      tenantId,
      startDate,
      endDate,
      deposit,
      status: "Hiệu lực"
    });
    syncRoomOccupancy();
    saveData();
    e.target.reset();
    renderAll();
  });

  // Ghi chỉ số điện nước
  document.getElementById("utilityForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const roomId = document.getElementById("utilityRoomId").value;
    const month = document.getElementById("utilityMonth").value;
    const elecOld = Number(document.getElementById("elecOld").value);
    const elecNew = Number(document.getElementById("elecNew").value);
    const waterOld = Number(document.getElementById("waterOld").value);
    const waterNew = Number(document.getElementById("waterNew").value);

    if (!roomId || !month) {
      alert("Vui lòng chọn phòng và tháng.");
      return;
    }
    if (elecNew < elecOld || waterNew < waterOld) {
      alert("Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.");
      return;
    }
    if (state.utilities.some((u) => u.roomId === roomId && u.month === month)) {
      alert("Phòng này đã có chỉ số điện nước trong tháng " + month + ".");
      return;
    }
    const cost =
      (elecNew - elecOld) * ELEC_UNIT_PRICE +
      (waterNew - waterOld) * WATER_UNIT_PRICE;
    state.utilities.push({
      id: genId("dn"),
      roomId,
      month,
      elecOld,
      elecNew,
      waterOld,
      waterNew,
      cost
    });
    saveData();
    e.target.reset();
    renderAll();
  });

  // Lập hóa đơn
  document.getElementById("invoiceForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const roomId = document.getElementById("invoiceRoomId").value;
    const month = document.getElementById("invoiceMonth").value;
    if (!roomId || !month) {
      alert("Vui lòng chọn phòng và tháng.");
      return;
    }
    if (state.invoices.some((i) => i.roomId === roomId && i.month === month)) {
      alert("Hóa đơn tháng " + month + " của phòng này đã được lập.");
      return;
    }
    const room = state.rooms.find((r) => r.id === roomId);
    const util = state.utilities.find((u) => u.roomId === roomId && u.month === month);
    const roomFee = Number(room ? room.price : 0);
    const utilityFee = Number(util ? util.cost : 0);
    state.invoices.push({
      id: genId("inv"),
      roomId,
      month,
      roomFee,
      utilityFee,
      total: roomFee + utilityFee,
      status: "Chưa thu"
    });
    saveData();
    e.target.reset();
    renderAll();
  });

  window.renderTV2();
});
