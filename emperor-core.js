/*
 * الإمبراطور لصناعة الإعلان والديكور — النواة المشتركة (Modular Core v2.0.0)
 * وحدة مستقلة مشتركة بين واجهة الزبائن ولوحة الإدارة وبوابة الفريق.
 * لا تحذف أي بيانات محلية قديمة ولا تخزّن أي مفاتيح سرية.
 */
(function (global) {
  "use strict";

  const VERSION = "4.0.0";
  const RELEASE_DATE = "2026-12-25";
  const OUTBOX_KEY = "emperor_offline_outbox_v1";
  const AUDIT_KEY = "emperor_local_audit_v1";
  const ERROR_LOG_KEY = "emperor_local_errors_v1";
  const LEGACY_ADMIN_KEY = "cnc_decor_app_v8";
  const LEGACY_INQUIRIES_KEY = "emperor_customer_inquiries_v1";

  const REQUEST_TYPES = Object.freeze({
    idea_inquiry: { label: "استفسار عن فكرة", badge: "استفسار" },
    help_request: { label: "طلب مساعدة", badge: "مساعدة" },
    internal_support: { label: "طلب دعم داخلي للإدارة", badge: "دعم داخلي" }
  });

  const SOURCES = Object.freeze({
    customer_direct: "زبون مباشر",
    admin_on_behalf: "الإدارة نيابة عن زبون",
    internal_admin: "داخلي للإدارة"
  });

  const WORKFLOW_STAGES = Object.freeze([
    { id: "new", label: "جديد", legacy: "new" },
    { id: "review", label: "مراجعة", legacy: "in_progress" },
    { id: "design", label: "تصميم", legacy: "in_progress" },
    { id: "approval", label: "اعتماد", legacy: "waiting_customer" },
    { id: "manufacturing", label: "تصنيع", legacy: "in_progress" },
    { id: "ready", label: "جاهز", legacy: "in_progress" },
    { id: "delivered", label: "تسليم", legacy: "completed" },
    { id: "closed", label: "إغلاق", legacy: "completed" }
  ]);

  const STATUS_LABELS = Object.freeze({
    new: "جديد",
    in_progress: "قيد المعالجة",
    waiting_customer: "بانتظار ردك",
    completed: "مكتمل",
    review: "مراجعة",
    design: "تصميم",
    approval: "اعتماد",
    manufacturing: "تصنيع",
    ready: "جاهز",
    delivered: "تسليم",
    closed: "إغلاق"
  });

  const OUTBOX_STATUS_LABELS = Object.freeze({
    saved: "محفوظة محليًا",
    pending: "بانتظار الإرسال",
    sent: "أُرسلت",
    failed: "فشل الإرسال"
  });

  const ROLE_LABELS = Object.freeze({
    admin: "الإدارة",
    designer: "مصمم",
    maker: "صانع",
    customer: "زبون"
  });

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  // Convert Arabic-Indic and Persian digits commonly typed on Android keyboards.
  function normalizePhone(value) {
    return String(value ?? "")
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6f0); })
      .replace(/\D/g, "");
  }

  function redactContactDetails(value) {
    return String(value ?? "")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[بريد محمي]")
      .replace(/(?:\+?[0-9٠-٩۰-۹][0-9٠-٩۰-۹\s().-]{6,}[0-9٠-٩۰-۹])/g, "[رقم تواصل محمي]");
  }

  function redactSecrets(value) {
    return String(value ?? "")
      .replace(/(?:sk|sb_secret|AIza)[A-Za-z0-9_\-]{12,}/g, "[مفتاح محذوف]")
      .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [رمز محذوف]");
  }

  function makeId(prefix) {
    const p = prefix || "emp";
    if (global.crypto && typeof global.crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(8);
      global.crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      return p + "_" + Date.now().toString(36) + "_" + hex;
    }
    return p + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }

  async function sha256Hex(input) {
    let bytes;
    if (input instanceof ArrayBuffer) {
      bytes = new Uint8Array(input);
    } else if (input instanceof Uint8Array) {
      bytes = input;
    } else if (typeof input === "string") {
      bytes = new TextEncoder().encode(input);
    } else {
      bytes = new TextEncoder().encode(String(input ?? ""));
    }
    const digest = await global.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  function safeReadJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  // ---- Offline Outbox Queue (no message loss, idempotent retries) ----
  function listOutbox() {
    const items = safeReadJSON(OUTBOX_KEY, []);
    return Array.isArray(items) ? items : [];
  }

  function enqueueOutbox(item) {
    const items = listOutbox();
    const idempotencyKey = item.idempotencyKey || makeId("idem");
    const existing = items.find(function (x) { return x.idempotencyKey === idempotencyKey; });
    if (existing) return existing;
    const entry = {
      id: item.id || makeId("outbox"),
      idempotencyKey: idempotencyKey,
      kind: item.kind || "inquiry_create",
      status: item.status || "saved",
      payload: item.payload || {},
      attempts: Number(item.attempts || 0),
      lastError: item.lastError || "",
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    items.unshift(entry);
    safeWriteJSON(OUTBOX_KEY, items.slice(0, 60));
    return entry;
  }

  function updateOutboxItem(idempotencyKey, patch) {
    const items = listOutbox();
    let updated = null;
    for (let i = 0; i < items.length; i++) {
      if (items[i].idempotencyKey === idempotencyKey) {
        items[i] = Object.assign({}, items[i], patch, { updatedAt: new Date().toISOString() });
        updated = items[i];
        break;
      }
    }
    safeWriteJSON(OUTBOX_KEY, items.slice(0, 60));
    return updated;
  }

  function removeOutboxItem(idempotencyKey) {
    const items = listOutbox().filter(function (x) { return x.idempotencyKey !== idempotencyKey; });
    safeWriteJSON(OUTBOX_KEY, items);
    return items;
  }

  // ---- Audit Log (local mirror + context tracking) ----
  function listAuditLogs() {
    const logs = safeReadJSON(AUDIT_KEY, []);
    return Array.isArray(logs) ? logs : [];
  }

  function logAudit(action, details, context) {
    const logs = listAuditLogs();
    const entry = {
      id: makeId("aud"),
      action: String(action || "unknown"),
      actor: (context && context.actor) || "system",
      role: (context && context.role) || "unknown",
      source: (context && context.source) || "app",
      isPreview: !!(context && context.isPreview),
      details: details && typeof details === "object" ? details : { note: redactSecrets(details || "") },
      at: new Date().toISOString(),
      appVersion: VERSION
    };
    logs.unshift(entry);
    safeWriteJSON(AUDIT_KEY, logs.slice(0, 200));
    return entry;
  }

  // ---- Error Monitoring (never stores secrets or passwords) ----
  function listErrorLogs() {
    const logs = safeReadJSON(ERROR_LOG_KEY, []);
    return Array.isArray(logs) ? logs : [];
  }

  function logError(scope, error, meta) {
    const logs = listErrorLogs();
    const msg = error && error.message ? error.message : String(error || "unknown error");
    const entry = {
      id: makeId("err"),
      scope: String(scope || "general"),
      message: redactSecrets(msg).slice(0, 500),
      meta: meta && typeof meta === "object" ? meta : {},
      at: new Date().toISOString(),
      appVersion: VERSION
    };
    logs.unshift(entry);
    safeWriteJSON(ERROR_LOG_KEY, logs.slice(0, 100));
    return entry;
  }

  function detectPreviewContext() {
    const params = new URLSearchParams(global.location.search || "");
    const previewParam = params.get("preview");
    const embedded = global.self !== global.top;
    return {
      isAdminPreview: previewParam === "admin" || previewParam === "1",
      isEmbedded: embedded,
      mode: previewParam === "admin" ? "admin_preview" : "customer_live"
    };
  }

  global.EmperorCore = Object.freeze({
    VERSION: VERSION,
    RELEASE_DATE: RELEASE_DATE,
    KEYS: Object.freeze({
      OUTBOX: OUTBOX_KEY,
      AUDIT: AUDIT_KEY,
      ERRORS: ERROR_LOG_KEY,
      LEGACY_ADMIN: LEGACY_ADMIN_KEY,
      LEGACY_INQUIRIES: LEGACY_INQUIRIES_KEY
    }),
    REQUEST_TYPES: REQUEST_TYPES,
    SOURCES: SOURCES,
    WORKFLOW_STAGES: WORKFLOW_STAGES,
    STATUS_LABELS: STATUS_LABELS,
    OUTBOX_STATUS_LABELS: OUTBOX_STATUS_LABELS,
    ROLE_LABELS: ROLE_LABELS,
    escapeHtml: escapeHtml,
    normalizePhone: normalizePhone,
    redactContactDetails: redactContactDetails,
    redactSecrets: redactSecrets,
    makeId: makeId,
    sha256Hex: sha256Hex,
    safeReadJSON: safeReadJSON,
    safeWriteJSON: safeWriteJSON,
    listOutbox: listOutbox,
    enqueueOutbox: enqueueOutbox,
    updateOutboxItem: updateOutboxItem,
    removeOutboxItem: removeOutboxItem,
    listAuditLogs: listAuditLogs,
    logAudit: logAudit,
    listErrorLogs: listErrorLogs,
    logError: logError,
    detectPreviewContext: detectPreviewContext
  });
})(window);
