(function(){
  if (window.__EMP_ERP_DIRECT_LOADED__) return;
  window.__EMP_ERP_DIRECT_LOADED__ = true;

  const POLICY = "إقرار اعتماد التصميم وإخلاء المسؤولية: بتوقيعي الإلكتروني أو موافقتي على ملف التصميم النهائي (PDF)، أقرّ بمراجعة جميع التفاصيل والمقاسات والنصوص والألوان والموافقة عليها نهائياً. وبمجرد البدء في القص أو الطباعة أو التنفيذ، أتحمل كامل المسؤولية عن أي خطأ لم أُبلّغ عنه قبل التوقيع أو أي رغبة لاحقة في التعديل أو الإلغاء، ولا يحق لي استرداد قيمة الخامات أو الأعمال المنفذة.";
  const PHONE_STORE = "emperor_erp_party_phones_v1";

  function loadPhones(){ try { return JSON.parse(localStorage.getItem(PHONE_STORE) || "{}") || {}; } catch (_) { return {}; } }
  function savePhone(party, phone){
    if (!party) return;
    const p = loadPhones();
    const digits = String(phone || "").replace(/[^\d]/g, "");
    if (digits) p[party] = digits;
    try { localStorage.setItem(PHONE_STORE, JSON.stringify(p)); } catch (_) {}
  }

  function loadImg(src){
    return new Promise((res) => {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
  }

  function jpegToPdfBlob(dataUrl, W, H){
    const b64 = dataUrl.split(",")[1];
    const bin = atob(b64);
    const imgBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) imgBytes[i] = bin.charCodeAt(i);
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let len = 0;
    const ps = (s) => { const b = enc.encode(s); parts.push(b); len += b.length; };
    const pb = (b) => { parts.push(b); len += b.length; };
    ps("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");
    offsets[1] = len; ps("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    offsets[2] = len; ps("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    offsets[3] = len; ps("3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 595 842] /Contents 5 0 R >>\nendobj\n");
    offsets[4] = len; ps(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
    pb(imgBytes); ps("\nendstream\nendobj\n");
    const c = "q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n";
    offsets[5] = len; ps(`5 0 obj\n<< /Length ${c.length} >>\nstream\n${c}endstream\nendobj\n`);
    const xp = len;
    ps("xref\n0 6\n0000000000 65535 f \n");
    for (let i = 1; i <= 5; i++) ps(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    ps(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xp}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }

  function wrapRtl(ctx, text, xRight, y, maxW, lh){
    const words = String(text || "").split(/\s+/);
    let line = "";
    for (const w of words) {
      const t = line ? (line + " " + w) : w;
      if (ctx.measureText(t).width > maxW && line) {
        ctx.fillText(line, xRight, y); line = w; y += lh;
      } else line = t;
    }
    if (line) { ctx.fillText(line, xRight, y); y += lh; }
    return y;
  }

  function getErpState(){
    try { return JSON.parse(localStorage.getItem("emperor_erp_v1") || "{}") || {}; } catch (_) { return {}; }
  }

  function formatDocDate(doc){
    const value = doc && (doc.at || doc.date);
    if (!value) return "—";
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d.toLocaleDateString("ar-YE") : String(value);
  }

  async function downloadDocPdf(docId){
    const st = getErpState();
    const d = (st.docs || []).find(x => String(x.id) === String(docId));
    if (!d) return alert("لم يُعثر على المستند.");

    const W = 1240, H = 1754;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");

    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#172b36"; ctx.lineWidth = 4; ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.fillStyle = "#f7f4ee"; ctx.fillRect(40, 40, W - 80, 175);

    const logo = await loadImg("logo-horizontal.png");
    if (logo) {
      const r = Math.min(340 / logo.width, 120 / logo.height);
      const lw = logo.width * r, lh = logo.height * r;
      ctx.drawImage(logo, W - 70 - lw, 68 + (120 - lh) / 2, lw, lh);
    }

    const typeMap = {
      sales_invoice: "فاتورة مبيعات",
      quotation: "عرض سعر",
      purchase_bill: "فاتورة مشتريات / توريد",
      receipt: "سند قبض",
      payment: "سند صرف",
      sale_invoice: "فاتورة مبيعات",
      receipt_voucher: "سند قبض",
      payment_voucher: "سند صرف",
      purchase_order: "أمر شراء"
    };
    ctx.direction = "rtl";
    ctx.textAlign = "left";
    ctx.fillStyle = "#172b36";
    ctx.font = "bold 36px Tahoma, Arial, sans-serif";
    ctx.fillText(typeMap[d.type] || d.type || "مستند محاسبي", 74, 118);
    ctx.font = "bold 21px Tahoma, Arial, sans-serif"; ctx.fillStyle = "#5c6b73";
    ctx.fillText("الإمبراطور لصناعة الإعلان والديكور", 74, 158);
    ctx.font = "19px Tahoma, Arial, sans-serif";
    ctx.fillText(`المرجع: ${d.ref || d.id}   |   التاريخ: ${formatDocDate(d)}`, 74, 194);

    ctx.textAlign = "right";
    let y = 268;
    ctx.fillStyle = "#172b36"; ctx.font = "bold 24px Tahoma, Arial, sans-serif";
    ctx.fillText(`الطرف / العميل أو المورد: ${d.party || "—"}`, W - 74, y); y += 38;
    if (d.desc || d.notes) {
      ctx.font = "20px Tahoma, Arial, sans-serif"; ctx.fillStyle = "#3f4f57";
      y = wrapRtl(ctx, `البيان: ${d.desc || d.notes}`, W - 74, y, W - 148, 30);
    }

    // Table header
    y += 18;
    ctx.fillStyle = "#172b36"; ctx.fillRect(74, y, W - 148, 48);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 20px Tahoma, Arial, sans-serif";
    ctx.fillText("المادة / البند", W - 94, y + 32);
    ctx.textAlign = "center"; ctx.fillText("الكمية", 520, y + 32);
    ctx.fillText("السعر", 340, y + 32);
    ctx.textAlign = "left"; ctx.fillText("الإجمالي", 96, y + 32);
    y += 48;

    const items = Array.isArray(d.items) && d.items.length ? d.items : [{ name: d.desc || d.notes || typeMap[d.type] || "بند", qty: 1, price: d.amount || 0 }];
    items.slice(0, 18).forEach((it, idx) => {
      const rowH = 44;
      ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#faf8f4";
      ctx.fillRect(74, y, W - 148, rowH);
      ctx.strokeStyle = "#e2dbd0"; ctx.lineWidth = 1; ctx.strokeRect(74, y, W - 148, rowH);
      const q = Number(it.qty || 1);
      const pr = Number(it.price || it.unitPrice || 0);
      const tot = q * pr;
      ctx.fillStyle = "#172b36"; ctx.font = "19px Tahoma, Arial, sans-serif";
      ctx.textAlign = "right"; ctx.fillText(String(it.name || it.item || "بند").slice(0, 48), W - 94, y + 29);
      ctx.textAlign = "center"; ctx.fillText(String(q), 520, y + 29);
      ctx.fillText(pr.toLocaleString("en-US"), 340, y + 29);
      ctx.textAlign = "left"; ctx.fillText(tot.toLocaleString("en-US"), 96, y + 29);
      y += rowH;
    });

    // Total box
    y += 26;
    const totalAmt = Number(d.amount || 0).toLocaleString("en-US");
    ctx.fillStyle = "#172b36"; ctx.fillRect(74, y, 420, 60);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 24px Tahoma, Arial, sans-serif";
    ctx.textAlign = "right"; ctx.fillText("الإجمالي:", 470, y + 39);
    ctx.textAlign = "left"; ctx.fillText(`${totalAmt} ر.ي`, 96, y + 39);

    // Policy box near bottom
    const polY = Math.max(y + 110, 1280);
    ctx.fillStyle = "#fff8eb"; ctx.fillRect(74, polY, W - 148, 175);
    ctx.strokeStyle = "#d7b46a"; ctx.lineWidth = 2; ctx.strokeRect(74, polY, W - 148, 175);
    ctx.fillStyle = "#5c3d00"; ctx.font = "bold 18px Tahoma, Arial, sans-serif";
    ctx.textAlign = "right";
    wrapRtl(ctx, POLICY, W - 96, polY + 38, W - 192, 30);

    // Signature lines
    const sigY = polY + 235;
    ctx.strokeStyle = "#8a979e"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(W - 430, sigY); ctx.lineTo(W - 90, sigY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(90, sigY); ctx.lineTo(430, sigY); ctx.stroke();
    ctx.fillStyle = "#4a5860"; ctx.font = "18px Tahoma, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("توقيع المحاسب / الإدارة", W - 260, sigY + 30);
    ctx.fillText("توقيع العميل / المستلم", 260, sigY + 30);

    const blob = jpegToPdfBlob(cv.toDataURL("image/jpeg", 0.88), W, H);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `emperor-${String(d.ref || d.id).replace(/[^a-zA-Z0-9_-]/g, "")}.pdf`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function sendDocWhatsApp(docId){
    const st = getErpState();
    const d = (st.docs || []).find(x => String(x.id) === String(docId));
    if (!d) return alert("لم يُعثر على المستند.");
    const phones = loadPhones();
    let phone = phones[d.party] || d.phone || "";
    phone = prompt(`رقم واتساب ${d.party || "العميل / المورد"} (مع رمز الدولة مثل 9677XXXXXXXX):`, phone || "967");
    if (!phone) return;
    const digits = phone.replace(/[^\d]/g, "");
    if (!digits || digits.length < 8) return alert("يرجى إدخال رقم صحيح مع رمز الدولة.");
    savePhone(d.party, digits);

    const typeMap = {
      sales_invoice: "فاتورة مبيعات",
      quotation: "عرض سعر",
      purchase_bill: "فاتورة مشتريات / توريد",
      receipt: "سند قبض",
      payment: "سند صرف",
      sale_invoice: "فاتورة مبيعات",
      receipt_voucher: "سند قبض",
      payment_voucher: "سند صرف",
      purchase_order: "أمر شراء"
    };
    const msg = [
      `الإمبراطور لصناعة الإعلان والديكور`,
      `${typeMap[d.type] || "مستند"} رقم: ${d.ref || d.id}`,
      `التاريخ: ${formatDocDate(d)}`,
      `الطرف: ${d.party || ""}`,
      `المبلغ الإجمالي: ${Number(d.amount || 0).toLocaleString("en-US")} ر.ي`,
      (d.desc || d.notes) ? `البيان: ${d.desc || d.notes}` : "",
      d.attachmentUrl ? `رابط PDF: ${d.attachmentUrl}` : ""
    ].filter(Boolean).join("\n");

    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  }

  function injectButtons(){
    document.querySelectorAll("[data-doc-pdf]").forEach(btn => {
      if (btn.dataset.empEnhanced) return;
      btn.dataset.empEnhanced = "1";
      const id = btn.getAttribute("data-doc-pdf");
      const box = btn.parentNode;

      const dl = document.createElement("button");
      dl.type = "button";
      dl.className = "btn ok";
      dl.style.cssText = "padding:3px 8px;font-size:.71rem";
      dl.textContent = "⬇️ تحميل PDF";
      dl.onclick = () => downloadDocPdf(id);
      box.insertBefore(dl, btn.nextSibling);

      const wa = document.createElement("button");
      wa.type = "button";
      wa.className = "btn";
      wa.style.cssText = "padding:3px 8px;font-size:.71rem;background:#1d6b45;color:#fff";
      wa.textContent = "📲 واتساب";
      wa.onclick = () => sendDocWhatsApp(id);
      box.insertBefore(wa, dl.nextSibling);
    });
  }

  document.addEventListener("DOMContentLoaded", injectButtons, { once: true });
  const mo = new MutationObserver(injectButtons);
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  injectButtons();
})();
