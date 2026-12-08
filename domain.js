"use strict";

const SaigonBite = (() => {
  const statuses = {
    placed: "Placed", confirmed: "Confirmed", preparing: "Preparing",
    ready: "ReadyForPickup", delivered: "Delivered",
    customerCancelled: "Cancelled_By_Customer", kitchenCancelled: "Cancelled_By_Kitchen"
  };
  const open = new Set([statuses.placed, statuses.confirmed, statuses.preparing, statuses.ready]);
  const load = new Set([statuses.confirmed, statuses.preparing]);
  const reportTypes = ["Sales", "Hub Workload", "Delivery Performance"];
  const rejectReasons = {
    OUT_OF_STOCK: "Out of ingredients", HUB_OVERLOADED: "Hub overloaded",
    TECHNICAL_ISSUE: "Technical issue"
  };
  const fail = message => { throw new Error(message); };

  function fixture() {
    const hubs = [
      { id: "HUB_D1", name: "District 1 Kitchen", address: "36 Nguyễn Huệ, District 1", latitude: 10.773, longitude: 106.703, radius: 5, capacity: 25, status: "Active" },
      { id: "HUB_Q7", name: "District 7 Kitchen", address: "101 Nguyễn Đức Cảnh, District 7", latitude: 10.732, longitude: 106.710, radius: 5, capacity: 20, status: "Active" }
    ];
    const order = (num, status, total, date, extra = {}) => ({
      id: "ORD_100" + num, customer: "DEMO_CUSTOMER", hubId: "HUB_D1",
      status, total, date: "2026-11-" + date, prepaid: true, phone: "090100000" + num,
      notes: "", version: 0, ...extra
    });
    return {
      hubs,
      orders: [
        order(1, statuses.placed, 160000, "22", { notes: "Call on arrival", items: "1 × Cơm tấm, 1 × Iced tea" }),
        order(2, statuses.confirmed, 195000, "22", { notes: "Leave at reception", prepMinutes: 25, items: "2 × Bánh mì, 1 × Coffee" }),
        order(3, statuses.delivered, 245000, "12", { preparedAt: "2026-11-12T12:00:00+07:00", deliveredAt: "2026-11-12T12:22:00+07:00" }),
        order(4, statuses.delivered, 185000, "19", { preparedAt: "2026-11-19T18:00:00+07:00", deliveredAt: "2026-11-19T18:28:00+07:00" }),
        order(5, statuses.preparing, 145000, "22", { prepaid: false, notes: "Gate B", prepMinutes: 15, items: "1 × Bún thịt nướng" }),
        order(6, statuses.delivered, 210000, "23", { hubId: "HUB_Q7", preparedAt: "2026-11-23T11:00:00+07:00", deliveredAt: "2026-11-23T11:30:00+07:00" })
      ],
      refunds: [], decisions: [], audit: []
    };
  }

  function counters(state, hubId) {
    const orders = state.orders.filter(order => order.hubId === hubId);
    return {
      load: orders.filter(order => load.has(order.status)).length,
      open: orders.filter(order => open.has(order.status)).length
    };
  }

  function guard(order) {
    return { cancel: order.status === statuses.placed, edit: [statuses.placed, statuses.confirmed].includes(order.status) };
  }

  function orderFor(state, id, version, actor) {
    const order = state.orders.find(order => order.id === id);
    if (!order || (actor.customer && order.customer !== actor.customer) || (actor.hubId && order.hubId !== actor.hubId)) {
      fail("This order is unavailable to the selected role.");
    }
    if (order.version !== version) fail("The order changed. Reopen the action and try again.");
    return order;
  }

  function editDelivery(state, { id, version, customer, phone, notes }) {
    const order = orderFor(state, id, version, { customer });
    if (!guard(order).edit) fail("Delivery edits are locked at " + order.status + ".");
    const digits = phone.trim().replace(/[\s()-]/g, "");
    if (!/^(?:0\d{9}|\+84\d{9})$/.test(digits)) fail("Enter a Vietnamese phone number, e.g. 0901000002.");
    if (notes.length > 180) fail("Use up to 180 characters for delivery notes.");
    Object.assign(order, { phone: digits, notes: notes.trim(), version: order.version + 1 });
    return order;
  }

  function closeOrder(state, { id, version, actor, reason }) {
    const order = orderFor(state, id, version, actor);
    if (order.status !== statuses.placed) fail("This action requires a Placed order. Current status is " + order.status + ".");
    const kitchen = Boolean(actor.hubId);
    const cleanReason = reason.trim();
    if (!cleanReason || (kitchen && !Object.hasOwn(rejectReasons, cleanReason))) fail("A valid reason is required.");
    const status = kitchen ? statuses.kitchenCancelled : statuses.customerCancelled;
    const refund = order.prepaid ? { orderId: id, amount: order.total, status: "PENDING" } : null;
    state.decisions.push({ orderId: id, status, reason: cleanReason });
    if (refund) state.refunds.push(refund);
    Object.assign(order, { status, version: order.version + 1 });
    return { order, refund };
  }

  function confirm(state, { id, version, hubId, minutes }) {
    const order = orderFor(state, id, version, { hubId });
    const hub = state.hubs.find(hub => hub.id === hubId);
    if (order.status !== statuses.placed) fail("Only Placed tickets can be confirmed.");
    if (![15, 25, 35].includes(minutes)) fail("Choose a 15, 25 or 35 minute estimate.");
    if (hub?.status !== "Active") fail("The assigned hub must be Active.");
    if (counters(state, hubId).load >= hub.capacity) fail("Kitchen is at capacity. The ticket remains Placed.");
    Object.assign(order, { status: statuses.confirmed, prepMinutes: minutes, version: order.version + 1 });
    return order;
  }

  function startCooking(state, { id, version, hubId }) {
    const order = orderFor(state, id, version, { hubId });
    if (order.status !== statuses.confirmed) fail("Start cooking requires a Confirmed ticket.");
    Object.assign(order, { status: statuses.preparing, preparedAt: new Date().toISOString(), version: order.version + 1 });
    return order;
  }

  function saveHub(state, input) {
    const { id, status, capacity, radius, latitude, longitude } = input;
    const name = input.name.trim();
    const address = input.address.trim();
    const existing = state.hubs.find(hub => hub.id === id);
    if (existing?.status === "Archived") fail("Archived hubs are read-only.");
    if (!/^HUB_[A-Z0-9]{1,12}$/.test(id)) fail("Use a hub code such as HUB_D3.");
    if (!["Active", "Inactive"].includes(status)) fail("Choose Active or Inactive.");
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 200) fail("Maximum capacity must be a whole number from 1 to 200.");
    if (!(radius > 0 && radius <= 5)) fail("Delivery radius must be greater than 0 and at most 5 km.");
    if (!name || !address || !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) {
      fail("Enter a hub name, address and valid GPS coordinates.");
    }
    if (state.hubs.some(hub => hub.id !== id && hub.name.toLowerCase() === name.toLowerCase())) fail("This hub name is already in use.");
    const hub = { id, name, address, status, capacity, radius, latitude, longitude };
    if (existing) Object.assign(existing, hub);
    else state.hubs.push(hub);
    auditHub(state, id, existing ? "UPDATE_HUB" : "CREATE_HUB");
    return hub;
  }

  function auditHub(state, hubId, action) {
    state.audit.push({ hubId, action, actor: "DEMO_ADMIN", at: new Date().toISOString() });
  }

  function archiveHub(state, id) {
    const hub = state.hubs.find(hub => hub.id === id);
    if (!hub || hub.status === "Archived") fail("Choose an existing hub that can be archived.");
    const orders = counters(state, id).open;
    if (orders) fail(orders + " open " + (orders === 1 ? "order" : "orders") + ". Hub remains " + hub.status + ".");
    hub.status = "Archived";
    auditHub(state, id, "ARCHIVE_HUB");
    return hub;
  }

  function localToday() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  }

  function validDate(value) {
    const parsed = new Date(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
  }

  function report(state, criteria, today = localToday()) {
    const { type, from, to, hubId } = criteria;
    if (!reportTypes.includes(type)) fail("Choose a supported report type.");
    if (!validDate(from) || !validDate(to) || from > to) fail("Enter a start date on or before the end date.");
    if (to > today) fail("End date cannot be after today in Ho Chi Minh City.");
    if (hubId && !state.hubs.some(hub => hub.id === hubId)) fail("Choose an existing hub or All hubs.");
    const matches = state.orders.filter(order => (!hubId || order.hubId === hubId) && order.date >= from && order.date <= to);
    const snapshot = { ...criteria, at: new Date().toISOString() };
    if (type === "Hub Workload") {
      const breakdown = new Map();
      for (const { hubId, status } of matches) {
        const key = hubId + " / " + status;
        breakdown.set(key, (breakdown.get(key) || 0) + 1);
      }
      return { ...snapshot, count: matches.length, total: matches.length, rows: [...breakdown].map(([key, count]) => [key, count]) };
    }
    const delivered = matches.filter(order => order.status === statuses.delivered);
    if (type === "Sales") {
      return { ...snapshot, count: delivered.length, total: delivered.reduce((sum, order) => sum + order.total, 0), rows: delivered.map(order => [order.id, order.total]) };
    }
    const times = delivered
      .map(order => [order.id, (Date.parse(order.deliveredAt) - Date.parse(order.preparedAt)) / 60000])
      .filter(([, minutes]) => Number.isFinite(minutes) && minutes >= 0);
    const minutes = times.length ? times.reduce((sum, row) => sum + row[1], 0) / times.length : null;
    return { ...snapshot, count: times.length, total: minutes, rows: times };
  }

  return { statuses, open, reportTypes, rejectReasons, fixture, counters, guard, editDelivery, closeOrder, confirm, startCooking, saveHub, archiveHub, report };
})();

if (typeof module === "object" && module.exports) module.exports = SaigonBite;
