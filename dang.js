const elecCost = (m) => (m.eNew - m.eOld) * m.ePrice;
const waterCost = (m) => (m.wNew - m.wOld) * m.wPrice;

// US-05: Hợp đồng
function renderContracts() {
  options("c-tenant", tenants.map((t) => [t.id, `${t.name} (${t.phone})`]));
  options("c-room", rooms.filter((r) => !activeContract(r.code)).map((r) => [r.code, r.code]));
  if (!$("c-price").value) fillPrice();
  table("contracts-tbody", contracts.map((c) => row([
    esc(c.tenantName), esc(c.roomCode), `${c.start} đến ${c.end}`, formatMoney(c.price), formatMoney(c.deposit),
    c.ended ? "Đã kết thúc" : c.end < today() ? "Quá hạn" : "Hiệu lực",
    c.ended ? "" : button("Kết thúc", `endContract(${c.id})`)
  ])), 7);
}
function fillPrice() {
  const r = rooms.find((x) => x.code === $("c-room").value);
  $("c-price").value = r ? r.price : "";
}
$("c-room").addEventListener("change", fillPrice);
$("contract-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const tenant = tenants.find((t) => t.id === Number($("c-tenant").value));
  const roomCode = $("c-room").value, start = $("c-start").value, end = $("c-end").value;
  if (!tenant || !roomCode) return alert("Cần có khách thuê và phòng trống.");
  if (end <= start) return alert("Ngày kết thúc phải sau ngày bắt đầu.");
  if (activeContract(roomCode)) return alert("Phòng này đang được thuê.");
  contracts.push({ id: Date.now(), tenantId: tenant.id, tenantName: tenant.name, roomCode, start, end,
    price: Number($("c-price").value), deposit: Number($("c-deposit").value), ended: "" });
  tenants = tenants.map((t) => (t.id === tenant.id ? { ...t, roomCode } : t));
  e.target.reset();
  commit();
});
window.endContract = (id) => {
  if (!confirm("Kết thúc hợp đồng này?")) return;
  contracts = contracts.map((c) => (c.id === id ? { ...c, ended: today() } : c));
  commit();
};

// US-06: Điện nước
const lastReading = (code) =>
  readings.filter((m) => m.roomCode === code).sort((a, b) => b.month.localeCompare(a.month))[0];
function fillOld() {
  const last = lastReading($("m-room").value);
  [["m-eold", "eNew"], ["m-wold", "wNew"]].forEach(([id, key]) => {
    if (last) $(id).value = last[key];
    else if ($(id).readOnly) $(id).value = "";
    $(id).readOnly = !!last;
  });
}
function renderReadings() {
  options("m-room", rooms.map((r) => [r.code, r.code]));
  fillOld();
  table("readings-tbody", readings.map((m) => row([
    m.month, esc(m.roomCode), `${m.eOld}, ${m.eNew}`, `${m.wOld}, ${m.wNew}`,
    formatMoney(elecCost(m)), formatMoney(waterCost(m)), button("Xóa", `deleteReading(${m.id})`)
  ])), 7);
}
$("m-room").addEventListener("change", fillOld);
$("reading-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const n = (id) => Number($(id).value);
  const m = { id: Date.now(), roomCode: $("m-room").value, month: $("m-month").value,
    eOld: n("m-eold"), eNew: n("m-enew"), wOld: n("m-wold"), wNew: n("m-wnew"),
    ePrice: n("m-eprice"), wPrice: n("m-wprice") };
  const last = lastReading(m.roomCode);
  if (last && m.month <= last.month) return alert(`Phòng này đã ghi đến tháng ${last.month}. Hãy chọn tháng sau đó.`);
  if (m.eNew < m.eOld || m.wNew < m.wOld) return alert("Chỉ số mới không được nhỏ hơn chỉ số cũ.");
  readings.push(m);
  e.target.reset();
  commit();
});
window.deleteReading = (id) => {
  const m = readings.find((x) => x.id === id);
  if (lastReading(m.roomCode).id !== id) return alert("Chỉ xóa được tháng mới nhất của phòng.");
  if (invoices.some((i) => i.roomCode === m.roomCode && i.month === m.month)) return alert("Tháng này đã có hóa đơn.");
  if (!confirm("Xóa chỉ số này?")) return;
  readings = readings.filter((x) => x.id !== id);
  commit();
};

// US-07: Hóa đơn và thanh toán
function renderInvoices() {
  options("i-room", rooms.map((r) => [r.code, r.code]));
  const month = $("f-month").value, paid = $("f-paid").value;
  const list = invoices.filter((i) => (!month || i.month === month) && (paid === "ALL" || String(i.paid) === paid));
  table("invoices-tbody", list.map((i) => row([
    i.month, esc(i.roomCode), formatMoney(i.rent), formatMoney(i.elec), formatMoney(i.water),
    formatMoney(i.service), `<b>${formatMoney(i.total)}</b>`,
    `<span class="badge ${i.paid ? "ok" : "busy"}">${i.paid ? "Đã thanh toán" : "Chưa thanh toán"}</span>`,
    button(i.paid ? "Hủy thu" : "Đã thu", `togglePaid(${i.id})`) + (i.paid ? "" : button("Xóa", `deleteInvoice(${i.id})`))
  ])), 9);
}
$("invoice-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const roomCode = $("i-room").value, month = $("i-month").value;
  const same = (x) => x.roomCode === roomCode && x.month === month;
  if (invoices.some(same)) return alert("Phòng này đã có hóa đơn tháng đó.");
  const c = contracts.filter((x) => x.roomCode === roomCode && x.start.slice(0, 7) <= month &&
    (!x.ended || x.ended.slice(0, 7) >= month)).pop();
  if (!c) return alert("Phòng không có hợp đồng trong tháng này.");
  const m = readings.find(same);
  if (!m) return alert("Hãy ghi chỉ số điện nước của tháng này trước.");
  const inv = { id: Date.now(), roomCode, month, rent: c.price, elec: elecCost(m), water: waterCost(m),
    service: Number($("i-service").value), paid: false };
  inv.total = inv.rent + inv.elec + inv.water + inv.service;
  invoices.push(inv);
  commit();
});
window.togglePaid = (id) => {
  invoices = invoices.map((i) => (i.id === id ? { ...i, paid: !i.paid } : i));
  commit();
};
window.deleteInvoice = (id) => {
  if (!confirm("Xóa hóa đơn này?")) return;
  invoices = invoices.filter((i) => i.id !== id);
  commit();
};
["f-month", "f-paid"].forEach((id) => $(id).addEventListener("input", renderInvoices));

// Thống kê
function renderReports() {
  const months = [...new Set(invoices.map((i) => i.month))].sort().reverse();
  table("reports-tbody", months.map((month) => {
    const all = invoices.filter((i) => i.month === month);
    return row([month, all.length, formatMoney(sum(all)),
      formatMoney(sum(all.filter((i) => i.paid))), formatMoney(sum(all.filter((i) => !i.paid)))]);
  }), 5);
}

checkAuth();
