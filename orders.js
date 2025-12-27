
import { dishes, loadDishes } from "./dishes.js";

const API_KEY = "107be99b-aad2-4eee-826e-0d53e1dc8ae7";
const ORDERS_URL = "https://edu.std-900.ist.mospolytech.ru/labs/api/orders";



const bodyEl = document.querySelector("#orders-body");
const emptyEl = document.querySelector("#orders-empty");

const mView = document.querySelector("#modal-view");
const mEdit = document.querySelector("#modal-edit");
const mDel  = document.querySelector("#modal-delete");

const viewContent = document.querySelector("#view-content");

const editId = document.querySelector("#edit-id");
const editName = document.querySelector("#edit-name");
const editEmail = document.querySelector("#edit-email");
const editPhone = document.querySelector("#edit-phone");
const editAddr = document.querySelector("#edit-address");
const editTime = document.querySelector("#edit-time");
const editComment = document.querySelector("#edit-comment");
const saveEditBtn = document.querySelector("#save-edit");

const delYesBtn = document.querySelector("#confirm-delete");

const byId = (id) => dishes.find(d => d.id === id) || null;

const dishLabel = (d) =>
  d.category === "main" ? "Основное блюдо" :
  d.category === "soup" ? "Суп" :
  d.category === "salad" ? "Салат/стартер" :
  d.category === "drink" ? "Напиток" : "Десерт";

const fmtDateTime = (iso) => {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yy} ${hh}:${mi}`;
};

const deliveryText = (o) => (
  o.delivery_type === "by_time"
    ? (o.delivery_time || "—")
    : "Как можно скорее (с 07:00 до 23:00)"
);

const orderDishIds = (o) =>
  [o.soup_id, o.main_course_id, o.salad_id, o.drink_id, o.dessert_id].filter(Boolean);

const orderTotal = (o) =>
  orderDishIds(o).reduce((s, id) => s + (byId(id)?.price || 0), 0);

const orderComposition = (o) =>
  orderDishIds(o).map(id => byId(id)?.name).filter(Boolean).join(", ");

function openModal(el) { el.classList.add("active"); }
function closeModal(el) { el.classList.remove("active"); }

function setupCloseHandlers() {
  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("[data-close]");
    if (!closeBtn) return;
    const overlay = closeBtn.closest(".modal-overlay");
    if (overlay) closeModal(overlay);
  });

  [mView, mEdit, mDel].forEach(m => {
    m.addEventListener("click", (e) => {
      if (e.target === m) closeModal(m);
    });
  });
}

function validateEdit() {
  const type = document.querySelector('input[name="delivery_type"]:checked')?.value || "now";
  const t = (editTime.value || "").trim();

  if (type === "by_time") {
    if (!t) return "Укажите время доставки";

    const [hh, mm] = t.split(":").map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return "Некорректное время";
    if (hh < 7 || (hh === 23 && mm > 0) || hh > 23) return "Время доставки: 07:00—23:00";
    if (mm % 5 !== 0) return "Шаг времени — 5 минут";
  }

  return null;
}

async function api(method, path = "", body = null) {
  const url = `${ORDERS_URL}${path}?api_key=${encodeURIComponent(API_KEY)}`;

  const opts = { method };
  if (body) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }

  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) throw new Error(data?.error || "Ошибка запроса к серверу");
  return data;
}

function toast(msg) {
  alert(msg);
}

let cache = [];
let currentDeleteId = null;

function renderTable(list) {
  bodyEl.innerHTML = "";
  emptyEl.style.display = list.length ? "none" : "block";

  list.forEach((o, i) => {
    const tr = document.createElement("tr");
    tr.dataset.id = o.id;

    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${fmtDateTime(o.created_at)}</td>
      <td class="compose">${orderComposition(o) || "—"}</td>
      <td>${orderTotal(o)}₽</td>
      <td>${deliveryText(o)}</td>
      <td class="acts">
        <button class="icon-btn" data-act="view" title="Подробнее">👁</button>
        <button class="icon-btn" data-act="edit" title="Редактировать">✏️</button>
        <button class="icon-btn" data-act="del" title="Удалить">🗑</button>
      </td>
    `;

    bodyEl.appendChild(tr);
  });
}

async function reload() {
  const orders = await api("GET");
  cache = (Array.isArray(orders) ? orders : [])
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  renderTable(cache);
}

function openView(order) {
  const dishRows = orderDishIds(order).map(id => {
    const d = byId(id);
    if (!d) return "";
    return `
      <div class="kv">
        <div>${dishLabel(d)}</div>
        <div>${d.name} (${d.price}₽)</div>
      </div>
    `;
  }).join("");

  viewContent.innerHTML = `
    <div class="kv"><div>Дата оформления</div><div>${fmtDateTime(order.created_at)}</div></div>
    <div class="kv"><div>Имя</div><div>${order.full_name || "—"}</div></div>
    <div class="kv"><div>Адрес доставки</div><div>${order.delivery_address || "—"}</div></div>
    <div class="kv"><div>Телефон</div><div>${order.phone || "—"}</div></div>
    <div class="kv"><div>Email</div><div>${order.email || "—"}</div></div>
    <div class="kv"><div>Доставка</div><div>${deliveryText(order)}</div></div>
    ${order.comment ? `<div class="kv"><div>Комментарий</div><div>${order.comment}</div></div>` : ""}

    <hr style="margin:14px 0">

    <h4 style="margin:0 0 10px">Состав заказа</h4>
    ${dishRows || "<p>—</p>"}

    <p style="margin-top:12px"><strong>Стоимость:</strong> ${orderTotal(order)}₽</p>
  `;

  openModal(mView);
}

function openEdit(order) {
  editId.value = order.id;
  editName.value = order.full_name || "";
  editEmail.value = order.email || "";
  editPhone.value = order.phone || "";
  editAddr.value = order.delivery_address || "";
  editTime.value = order.delivery_time || "";
  editComment.value = order.comment || "";

  const type = order.delivery_type === "by_time" ? "by_time" : "now";
  const radio = document.querySelector(`input[name="delivery_type"][value="${type}"]`);
  if (radio) radio.checked = true;

  openModal(mEdit);
}

function openDelete(order) {
  currentDeleteId = order.id;
  openModal(mDel);
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".icon-btn");
  if (!btn) return;

  const tr = btn.closest("tr");
  const id = Number(tr.dataset.id);
  const order = cache.find(o => o.id === id);
  if (!order) return;

  const act = btn.dataset.act;
  if (act === "view") openView(order);
  if (act === "edit") openEdit(order);
  if (act === "del") openDelete(order);
});

saveEditBtn.addEventListener("click", async () => {
  const err = validateEdit();
  if (err) return toast(err);

  const type = document.querySelector('input[name="delivery_type"]:checked')?.value || "now";
  const payload = {
    full_name: editName.value.trim(),
    email: editEmail.value.trim(),
    phone: editPhone.value.trim(),
    delivery_address: editAddr.value.trim(),
    delivery_type: type,
    delivery_time: type === "by_time" ? (editTime.value || "").trim() : null,
    comment: (editComment.value || "").trim() || null
  };

  try {
    await api("PUT", `/${encodeURIComponent(editId.value)}`, payload);
    closeModal(mEdit);
    toast("Заказ успешно изменён");
    await reload();
  } catch (e) {
    toast(e.message || "Не удалось изменить заказ");
  }
});

delYesBtn.addEventListener("click", async () => {
  if (!currentDeleteId) return;

  try {
    await api("DELETE", `/${encodeURIComponent(currentDeleteId)}`);
    closeModal(mDel);
    toast("Заказ успешно удалён");
    currentDeleteId = null;
    await reload();
  } catch (e) {
    toast(e.message || "Не удалось удалить заказ");
  }
});

async function init() {
  setupCloseHandlers();
  await loadDishes();
  await reload();
}

init().catch(e => toast(e.message || "Ошибка загрузки"));
