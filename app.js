"use strict";

const domain = SaigonBite;
const storeKey = "saigonbite-team-f7-demo-v1";
const customer = "DEMO_CUSTOMER";
const views = {
  uc5: ["Customer order tracking", "524H0001"],
  uc7: ["Kitchen display", "524H0001"],
  uc13: ["Hub administration", "524H0024"],
  uc16: ["Manager reporting", "524H0024"]
};
const reportDefaults = { type: "Sales", from: "2026-11-01", to: "2026-11-30", hubId: "HUB_D1" };
const byId = id => document.getElementById(id);
const screen = byId("screen");
const dialog = byId("dialog");
const money = amount => new Intl.NumberFormat("en-US").format(amount) + " VND";
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

let state = readState();
let orderId = "ORD_1002";
let kitchenHubId = "HUB_D1";
let ticketId = "ORD_1001";
let adminHubId = "HUB_D1";
let criteria = { ...reportDefaults };
let reportResult = domain.report(state, criteria);
let reportError = "";
let dialogAction;

function readState() {
  try {
    const cached = JSON.parse(localStorage.getItem(storeKey));
    if (cached?.hubs?.length && cached?.orders?.length && cached.audit && cached.refunds && cached.decisions) return cached;
  } catch {
    // The demo can also run with session-only state when file storage is unavailable.
  }
  return domain.fixture();
}

function saveState() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(state));
  } catch {
    // Keep the active demo session usable when local storage is unavailable.
  }
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function select(id, entries, value, extra = "") {
  const options = entries.map(([key, label]) =>
    `<option value="${esc(key)}"${key === value ? " selected" : ""}>${esc(label)}</option>`
  );
  return `<select id="${id}" name="${id}" ${extra}>${options.join("")}</select>`;
}

function input(id, value, extra = "") {
  return `<input id="${id}" name="${id}" value="${esc(value)}" ${extra}>`;
}

function field(label, control) {
  return `<label class="field"><span>${label}</span>${control}</label>`;
}

function bar(buttons) {
  return `<div class="button-bar">${buttons.join('<span class="bar-divider" aria-hidden="true">/</span>')}</div>`;
}

function button(label, action, disabled = false) {
  return `<button type="${action ? "button" : "submit"}"${action ? ` data-action="${action}"` : ""}${disabled ? " disabled" : ""}>${label}</button>`;
}

function card(title, description, kind = "", html = "", feedback = false) {
  return `<section class="result ${kind}"${feedback ? ' id="feedback-card" aria-live="polite"' : ""}>
    <h3>${esc(title)}</h3><p>${esc(description)}</p>${html}
  </section>`;
}

function panel(formName, fields, actionBar, cards, supporting = "") {
  return `<div class="panel">
    <form class="column controls" data-form="${formName}" novalidate>
      <h2 class="section-title">INPUT AND CONTROLS</h2>
      <div class="fields">${fields.join("")}</div>${supporting}${actionBar}
    </form>
    <section class="column response" aria-label="System response">
      <h2 class="section-title">SYSTEM RESPONSE</h2>
      <div class="stack">${cards.join("")}</div>
    </section>
  </div>`;
}

function feedback(message) {
  const node = byId("feedback-card");
  if (!node) return;
  node.className = "result " + message.kind;
  if (message.title) node.querySelector("h3").textContent = message.title;
  node.querySelector("p").textContent = message.text;
}

function renderCustomer() {
  const orders = state.orders.filter(order => order.customer === customer);
  const order = orders.find(order => order.id === orderId) || orders[0];
  const allowed = domain.guard(order);
  const refund = state.refunds.find(refund => refund.orderId === order.id);
  const guardText = (allowed.edit ? "Edit delivery available." : "Edit delivery unavailable.") +
    (allowed.cancel ? " Cancel available." : " Cancel unavailable.");
  const feedbackText = refund ? "Refund " + refund.status + " · " + money(refund.amount) :
    allowed.edit ? "Edit the recipient phone or delivery notes." : "Delivery details are read-only at this stage.";
  const disabled = allowed.edit ? "" : "disabled";
  const fields = [
    field("Order", select("customer-order", orders.map(item => [item.id, item.id]), order.id)),
    field("Recipient phone", input("phone", order.phone, 'type="tel" maxlength="24" ' + disabled)),
    field("Delivery notes", input("notes", order.notes, 'maxlength="180" ' + disabled))
  ];
  const actions = [button("Edit delivery details", "", !allowed.edit)];
  if (allowed.cancel) actions.push(button("Cancel order", "cancel"));
  return panel("customer", fields, bar(actions), [
    card("Status", order.status),
    card("Guard", guardText),
    card("Feedback", feedbackText, "", "", true)
  ]);
}

function renderKitchen() {
  const hub = state.hubs.find(item => item.id === kitchenHubId);
  const tickets = state.orders.filter(order => order.hubId === hub.id && domain.open.has(order.status));
  const ticket = tickets.find(order => order.id === ticketId) || tickets[0];
  ticketId = ticket?.id || "";
  const placed = ticket?.status === domain.statuses.placed;
  const confirmed = ticket?.status === domain.statuses.confirmed;
  const counts = domain.counters(state, hub.id);
  const fields = [
    field("Hub", select("kitchen-hub", state.hubs.map(item => [item.id, item.id]), hub.id)),
    field("Ticket", select("ticket", tickets.length ?
      tickets.map(item => [item.id, item.id + " | " + item.status]) : [["", "No active tickets"]], ticketId, tickets.length ? "" : "disabled")),
    field("Prep estimate", select("estimate", [
      ["15", "15 minutes"], ["25", "25 minutes"], ["35", "35 minutes"]
    ], String(ticket?.prepMinutes || 25), placed ? "" : "disabled"))
  ];
  const details = ticket
    ? `<details class="note"><summary>Ticket details · ${counts.load}/${hub.capacity} kitchen slots</summary>
        <p>${esc(ticket.items || "No line items in this fixture")}. Delivery notes: ${esc(ticket.notes || "None")}.</p></details>`
    : "";
  const actions = confirmed ? [button("Start cooking", "start-cooking")] :
    [button("Confirm ticket", "", !placed), button("Reject with reason", "reject", !placed)];
  return panel("kitchen", fields, bar(actions), [
    card("Confirmation", ticket?.prepMinutes && !placed ? "Prep estimate: " + ticket.prepMinutes + " minutes." : "Ticket becomes Confirmed."),
    card("Rejection", "A reason is required. Prepaid tickets queue a refund."),
    card("Preparation", ticket?.status === domain.statuses.preparing ? "Ticket is Preparing." : "Start only after confirmation.", "", "", true)
  ], details);
}

function renderAdmin() {
  const hub = state.hubs.find(item => item.id === adminHubId);
  const counts = domain.counters(state, hub.id);
  const locked = hub.status === "Archived" ? "disabled" : "";
  const lastAudit = state.audit.findLast(event => event.hubId === hub.id);
  const limit = `<span class="readout joined hub-limit"><span class="load-count">${counts.load}</span><span>/</span>
    ${input("capacity", hub.capacity, 'aria-label="Maximum kitchen capacity" type="number" step="1" ' + locked)}
    <span class="note">kitchen slots</span></span>`;
  const fields = [
    field("Selected hub", select("admin-hub", state.hubs.map(hub => [hub.id, hub.id + " | " + hub.status]), hub.id)),
    `<div class="field"><span>Used / maximum</span>${limit}</div>`,
    field("Delivery radius", `<span class="readout joined radius">${input("radius", hub.radius.toFixed(2), 'type="number" step="0.01" aria-label="Delivery radius (km)" ' + locked)} <span>km</span></span>`)
  ];
  return panel("admin", fields, bar([button("Save settings", "", Boolean(locked)), button("Archive hub", "archive", Boolean(locked))]), [
    card("Save", lastAudit ? "Audit recorded: " + lastAudit.action + "." : "Validate hub information and append audit."),
    card("Archive request", "Confirm the request to check open orders."),
    card("Open orders", counts.open + " open " + (counts.open === 1 ? "order" : "orders") + " · Hub is " + hub.status + ".", "", "", true)
  ], `<p class="note"><button type="button" class="plain" data-action="hub-profile" ${locked}>Hub profile</button>
    <button type="button" class="plain" data-action="create-hub">Create hub</button></p>`);
}

function reportCards(result) {
  const sales = result.type === "Sales";
  const workload = result.type === "Hub Workload";
  const total = sales ? money(result.total) : workload ?
    result.total + (result.total === 1 ? " order received" : " orders received") :
    result.total === null ? "No measured deliveries" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(result.total) + " minutes";
  const count = result.count + (workload ? " received orders" : sales ? " delivered orders" : " measured deliveries");
  const summary = result.rows.length ? result.rows.map(row => row[0]).join(", ") : "No orders match these filters.";
  const metric = sales ? "Amount" : workload ? "Orders" : "Duration";
  const rows = result.rows.map(([label, value]) => `<tr><td>${esc(label)}</td><td>${esc(sales ? money(value) : workload ? value : value + " min")}</td></tr>`).join("");
  const formatDate = value => dateFormat.format(new Date(value + "T12:00:00+07:00"));
  const details = `<details class="note report-details">
    <summary>View result scope and breakdown</summary>
    <div class="print-content">
      <p>${esc(result.type)} · ${esc(result.hubId || "All hubs")} · ${formatDate(result.from)} – ${formatDate(result.to)}</p>
      <p>Generated ${esc(timeFormat.format(new Date(result.at)))} (ICT)</p>
      ${rows ? `<table class="report-table"><thead><tr><th scope="col">${workload ? "Hub / status" : "Order"}</th>
        <th scope="col">${metric}</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
    </div></details>
    <button type="button" id="print-report" class="plain note" data-action="print">Print / Save as PDF</button>`;
  return [
    card(sales ? "Fixture total" : workload ? "Workload total" : "Average delivery time", total),
    card("Included", count),
    card("Details", summary, "", details, true)
  ];
}

function renderReports() {
  const range = `<span class="readout joined range">${input("from", criteria.from, 'type="date" aria-label="Start date"')}
    <span aria-hidden="true">–</span>${input("to", criteria.to, 'type="date" aria-label="End date"')}</span>`;
  return panel("report", [
    field("Report type", select("report-type", domain.reportTypes.map(item => [item, item]), criteria.type)),
    `<div class="field"><span>Local date range</span>${range}</div>`,
    field("Hub", select("report-hub", [["", "All hubs"], ...state.hubs.map(item => [item.id, item.id])], criteria.hubId))
  ], bar([button("Generate report")]), reportError ? [card("Invalid filters", reportError, "error", "", true)] : reportCards(reportResult));
}

function currentView() {
  const key = location.hash.slice(1);
  return Object.hasOwn(views, key) ? key : "uc5";
}

function render(message) {
  const view = currentView();
  const [title, owner] = views[view];
  byId("screen-title").textContent = view.toUpperCase() + " | " + title;
  byId("screen-owner").textContent = "Interface concept | Use case owner " + owner;
  document.querySelectorAll(".workbench nav a").forEach(link => {
    if (link.hash === "#" + view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const viewRenderers = { uc5: renderCustomer, uc7: renderKitchen, uc13: renderAdmin, uc16: renderReports };
  screen.innerHTML = viewRenderers[view]();
  if (message) feedback(message);
}

function showDialog({ title, text, fields = "", confirmLabel, action, customerReason = false }) {
  dialog.innerHTML = `<form novalidate>
    <h2 id="dialog-title">${esc(title)}</h2><p>${esc(text)}</p>${fields}
    <p class="field-error" id="dialog-error" role="alert" hidden></p>
    <div class="dialog-actions">
      <button type="button" data-action="close-dialog">Back</button>
      <button type="submit" class="primary">${esc(confirmLabel)}</button>
    </div>
  </form>`;
  dialogAction = action;
  dialog.showModal();
  if (customerReason) byId("reason").focus();
}

const ok = (text, title) => ({ kind: "success", title, text });

function closeTicket(kitchen) {
  const order = state.orders.find(order => order.id === (kitchen ? ticketId : orderId));
  if (!order) return;
  const actor = kitchen ? { hubId: kitchenHubId } : { customer };
  const version = order.version;
  const fields = kitchen ?
    `<label>Rejection reason${select("reason", [["", "Choose a reason"], ...Object.entries(domain.rejectReasons)], "")}</label>` :
    `<label>Cancellation reason<textarea id="reason" name="reason" maxlength="180" rows="3" placeholder="Why are you cancelling?"></textarea></label>`;
  showDialog({
    title: kitchen ? "Reject ticket" : "Cancel order",
    text: order.id + (order.prepaid ? " · A full refund will be queued." : " · Payment has not been collected."),
    fields, confirmLabel: kitchen ? "Reject ticket" : "Confirm cancellation", customerReason: !kitchen,
    action(values) {
      const { order: updated, refund } = domain.closeOrder(state, { id: order.id, version, actor, reason: values.get("reason") });
      saveState();
      return ok(updated.id + " · " + updated.status + (refund ? " · Refund PENDING (" + money(refund.amount) + ")." : "."), kitchen ? "Rejection recorded" : "Feedback");
    }
  });
}

function hubProfile(create) {
  const hub = create ? { id: "", name: "", address: "", latitude: "", longitude: "", radius: 5, capacity: 25, status: "Active" } :
    state.hubs.find(item => item.id === adminHubId);
  const label = (text, control) => `<label>${text}${control}</label>`;
  const fields = [
    ...(create ? [label("Hub code", input("hub-code", "", 'placeholder="HUB_D3" maxlength="16"'))] : []),
    label("Hub name", input("hub-name", hub.name, 'maxlength="80"')),
    label("Address", input("hub-address", hub.address, 'maxlength="120"')),
    label("Latitude", input("latitude", hub.latitude, 'type="number" step="any"')),
    label("Longitude", input("longitude", hub.longitude, 'type="number" step="any"')),
    ...(create ? [label("Max capacity", input("profile-capacity", hub.capacity, 'type="number"')), label("Delivery radius (km)", input("profile-radius", hub.radius, 'type="number" step="any"'))] : []),
    label("Status", select("hub-status", [["Active", "Active"], ["Inactive", "Inactive"]], hub.status))
  ].join("");
  showDialog({
    title: create ? "Create hub" : "Hub profile",
    text: create ? "Set the address, delivery boundary and capacity." : hub.id + " · Edit profile or change operating status.",
    fields,
    confirmLabel: create ? "Create hub" : "Save profile",
    action(values) {
      const id = create ? values.get("hub-code").trim().toUpperCase() : hub.id;
      if (create && state.hubs.some(item => item.id === id)) throw new Error("This hub code is already in use.");
      const numeric = name => values.get(name).trim() ? Number(values.get(name)) : NaN;
      domain.saveHub(state, { ...hub, id, name: values.get("hub-name"), address: values.get("hub-address"),
        latitude: numeric("latitude"), longitude: numeric("longitude"), status: values.get("hub-status"),
        capacity: create ? numeric("profile-capacity") : hub.capacity,
        radius: create ? numeric("profile-radius") : hub.radius });
      adminHubId = id;
      saveState();
      return ok(id + " · Settings saved. Audit recorded.", "Save");
    }
  });
}

function archive() {
  const id = adminHubId;
  showDialog({
    title: "Archive hub",
    text: id + " can be archived once it has zero open orders. Historical orders remain in reports.",
    confirmLabel: "Confirm archive",
    action() {
      try {
        domain.archiveHub(state, id);
      } catch (error) {
        return { kind: "error", title: "Conflict", text: error.message };
      }
      saveState();
      return ok(id + " archived. Historical orders are available in reports.", "Archive request");
    }
  });
}

function reset() {
  showDialog({
    title: "Reset demo data",
    text: "Restore the sample hubs, orders and report filters for a new walkthrough.",
    confirmLabel: "Reset data",
    action() {
      state = domain.fixture();
      orderId = "ORD_1002";
      kitchenHubId = adminHubId = "HUB_D1";
      ticketId = "ORD_1001";
      criteria = { ...reportDefaults };
      reportResult = domain.report(state, criteria);
      reportError = "";
      saveState();
    }
  });
}

const actions = {
  cancel: () => closeTicket(false),
  reject: () => closeTicket(true),
  archive,
  "hub-profile": () => hubProfile(false),
  "create-hub": () => hubProfile(true),
  "start-cooking"() {
    const ticket = state.orders.find(order => order.id === ticketId);
    if (!ticket) return;
    try {
      domain.startCooking(state, { id: ticketId, version: ticket.version, hubId: kitchenHubId });
      saveState();
      render(ok(ticketId + " is Preparing. Customer edits are now locked.", "Preparation"));
    } catch (error) {
      feedback({ kind: "error", title: "Preparation", text: error.message });
    }
  },
  reset,
  print() {
    const details = screen.querySelector(".report-details");
    if (!details) return;
    const wasOpen = details.open;
    details.open = true;
    window.print();
    details.open = wasOpen;
  },
  "close-dialog": () => dialog.close()
};

document.addEventListener("click", event => {
  const action = event.target.closest("button[data-action]")?.dataset.action;
  if (action && Object.hasOwn(actions, action)) actions[action]();
});

screen.addEventListener("change", event => {
  const { id, value } = event.target;
  const selectors = {
    "customer-order": () => { orderId = value; },
    "kitchen-hub": () => { kitchenHubId = value; ticketId = ""; },
    ticket: () => { ticketId = value; },
    "admin-hub": () => { adminHubId = value; }
  };
  if (Object.hasOwn(selectors, id)) {
    selectors[id]();
    render();
    byId(id)?.focus();
  }
});

screen.addEventListener("submit", event => {
  event.preventDefault();
  const values = new FormData(event.target);
  const form = event.target.dataset.form;
  try {
    if (form === "customer") {
      const order = state.orders.find(order => order.id === orderId);
      if (!domain.guard(order).edit) return;
      domain.editDelivery(state, { id: order.id, version: order.version, customer, phone: values.get("phone"), notes: values.get("notes") });
      saveState();
      render(ok("Contact saved. Items and amount are unchanged.", "Feedback"));
    } else if (form === "kitchen") {
      const ticket = state.orders.find(order => order.id === ticketId);
      if (!ticket || ticket.status !== domain.statuses.placed) return;
      const minutes = Number(values.get("estimate"));
      domain.confirm(state, { id: ticket.id, version: ticket.version, hubId: kitchenHubId, minutes });
      const hub = state.hubs.find(hub => hub.id === kitchenHubId);
      const counts = domain.counters(state, hub.id);
      saveState();
      render(ok(ticket.id + " confirmed · " + minutes + " min · Kitchen load " + counts.load + "/" + hub.capacity +
        " · " + counts.open + " open orders.", "Confirmation"));
    } else if (form === "admin") {
      const hub = state.hubs.find(item => item.id === adminHubId);
      if (hub.status === "Archived") return;
      domain.saveHub(state, { ...hub, capacity: Number(values.get("capacity")), radius: Number(values.get("radius")) });
      saveState();
      render(ok("Settings saved. Audit recorded.", "Save"));
    } else if (form === "report") {
      criteria = { type: values.get("report-type"), from: values.get("from"), to: values.get("to"), hubId: values.get("report-hub") };
      reportResult = domain.report(state, criteria);
      reportError = "";
      render();
    }
  } catch (error) {
    if (form === "report") {
      reportError = error.message;
      const stack = screen.querySelector(".response .stack");
      stack.innerHTML = card("Invalid filters", error.message, "error", "", true);
    } else {
      feedback({ kind: "error", title: form === "kitchen" ? "Confirmation conflict" : "Validation", text: error.message });
    }
  }
});

dialog.addEventListener("submit", event => {
  event.preventDefault();
  try {
    const message = dialogAction(new FormData(event.target));
    dialog.close();
    render(message);
  } catch (error) {
    const output = byId("dialog-error");
    output.hidden = false;
    output.textContent = error.message;
  }
});

window.addEventListener("hashchange", () => {
  render();
  const heading = byId("screen-title");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});
render();
