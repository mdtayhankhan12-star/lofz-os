import React, { useEffect, useState } from "react";
import { sb, tk } from "./lib.js";
import { downloadPng } from "./sheetImage.js";
import QRCode from "qrcode";

// ইনভয়েসের QR: ভেতরে "LOFZ:<অর্ডার নম্বর>" — অ্যাপের স্ক্যানার এটা পড়ে বুক করে
export function InvQr({ no }) {
  const [u, setU] = useState("");
  useEffect(() => { QRCode.toDataURL("LOFZ:" + no, { margin: 2, width: 400, errorCorrectionLevel: "L" }).then(setU).catch(() => {}); }, [no]);
  return u ? <img className="iqr" src={u} alt="" /> : null;
}

// আপনার অনুমোদিত ডিজাইন: এক A4-এ ২টা ইনভয়েস, M ID লাল, নিচে Thank you
export async function loadOrders(ids) {
  const { data } = await sb.from("orders")
    .select("id,order_no,source,status,invoice_printed_at,invoice_png_at,invoice_opened_at,order_date,customer_name,phone,address,delivery_charge,discount,total,advance,is_exchange,order_items(product_name,image_url,size,color,quantity,price),parcels(consignment_id,tracking_code)")
    .in("id", ids);
  const byId = Object.fromEntries((data ?? []).map((o) => [o.id, o]));
  return ids.map((i) => byId[i]).filter(Boolean);
}

// প্রিন্ট শেষে জিজ্ঞেস করি — সত্যিই প্রিন্ট হলে তবেই চিহ্ন (Cancel করলে চিহ্ন পড়বে না)
export function AskPrinted({ onYes, onNo, what = "প্রিন্ট" }) {
  return (
    <div className="askmodal noprint">
      <div className="askbox">
        <div className="askic">🖨️</div>
        <h2>আপনি কি {what} করে ফেলেছেন?</h2>
        <p>"হ্যাঁ" দিলে এই অর্ডারগুলো {what}-এর ঘর থেকে সরে যাবে। Confirmed-এ ঠিকই থাকবে।</p>
        <div className="row" style={{ justifyContent: "center", gap: 12 }}>
          <button className="btn ok2 big" onClick={onYes}>✅ হ্যাঁ, করেছি</button>
          <button className="btn alt big" onClick={onNo}>❌ না, এখনো না</button>
        </div>
      </div>
    </div>
  );
}
// কোন অর্ডারের ইনভয়েস/শিট বের হলো তা সেভ থাকে
export async function markPrinted(ids, col) {
  if (!ids?.length) return;
  const { error } = await sb.from("orders").update({ [col]: new Date().toISOString() }).in("id", ids);
  return error;
}

const d2 = (s) => { const d = new Date(s); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };

export function InvoiceSheet({ o }) {
  const items = o.order_items ?? [];
  // ২টা পর্যন্ত জুতা: বড় ছবি; বেশি হলে ছবি ছোট হয়ে এক পাতায় ২টা ইনভয়েসই থাকে
  const room = Number(o.advance) > 0 ? 27 : 38; // অগ্রিম থাকলে ২টা বাড়তি লাইন, তাই জুতার ঘর একটু ছোট
  const rh = items.length <= 2 ? Math.min(18, room / 2) : Math.max(7.5, room / items.length);
  const fill = Math.max(0, room - items.length * rh);
  return (
    <div className="inv">
      <div className="ihd">
        <InvQr no={o.order_no} />
        <div className="imid">M ID : 307473</div>
        <img src="/logo.png" alt="LOFZ" />
        <p>Kamrangir Char Dhaka Chad Mosjid 1211 Bangladesh</p>
        <p>🟢 +880 1898 444 786</p>
        <p>🌐 www.lofzz.com</p>
      </div>
      <div className="irule" />
      <div className="iinfo">
        <div className="c">
          <div><b>Customer Name:</b> {o.customer_name}</div>
          <div><b>Address:</b> {o.address}</div>
          <div><b>Number:</b> {o.phone}</div>
        </div>
        <div className="d">
          <div><span className="k">DATE :</span> <span className="v">{d2(o.order_date)}</span></div>
          <div><span className="k">INVOICE :</span> <span className="v">{o.order_no}{o.is_exchange ? <b style={{ color: "#c0392b" }}> · EXCHANGE</b> : null}</span></div>
          <div><span className="k">PARCEL ID :</span> <span className="v">{o.parcels?.find((p) => p.consignment_id)?.consignment_id ?? "—"}</span></div>
        </div>
      </div>
      <table className="itab">
        <thead><tr><th style={{ width: "50%" }}>Product Photo</th><th>Size</th><th>Quantity</th><th style={{ width: "20%" }}>Amount</th></tr></thead>
        <tbody>
          {items.map((i, k) => (
            <tr className="it" key={k} style={{ height: rh + "mm" }}>
              <td className="p"><div className="w">{i.image_url ? <img src={i.image_url} alt="" style={{ width: rh - 2 + "mm", height: rh - 2 + "mm" }} /> : <div className="ph" style={{ width: rh - 2 + "mm", height: rh - 2 + "mm" }} />}<span>{i.product_name}</span></div></td>
              <td>{i.size}</td><td>{i.quantity}</td><td>{tk(i.quantity * i.price)}</td>
            </tr>
          ))}
          <tr style={{ height: fill + "mm" }}><td /><td /><td /><td /></tr>
          {Number(o.discount) > 0 && <tr className="sum"><td className="l" colSpan={3}>Discount</td><td>-{tk(o.discount)}</td></tr>}
          <tr className="sum"><td className="l" colSpan={3}>Charge (Delivery)</td><td>{tk(o.delivery_charge)}</td></tr>
          {Number(o.advance) > 0 ? <>
            <tr className="sum"><td className="l" colSpan={3}>Total</td><td>{tk(o.total)}</td></tr>
            <tr className="sum"><td className="l" colSpan={3}>Advance Paid</td><td>-{tk(o.advance)}</td></tr>
            <tr className="sum"><td className="l" colSpan={3}>Due (COD)</td><td className="t">{tk(Math.max(0, Number(o.total) - Number(o.advance)))}</td></tr>
          </> : <tr className="sum"><td className="l" colSpan={3}>Total</td><td className="t">{tk(o.total)}</td></tr>}
        </tbody>
      </table>
      <div className="ity">Thank you for shopping with LOFZ</div>
    </div>
  );
}

export function PrintView({ ids, onClose }) {
  const [list, setList] = useState(null);
  const refs = React.useRef([]); const [busy, setBusy] = useState(""); const [ask, setAsk] = useState(false);
  const [dup, setDup] = useState(null); // null = এখনো জিজ্ঞেস করা হয়নি, "skip" = আগের ছাপা বাদ, "again" = তবুও আবার
  const [sim, setSim] = useState(null); // একই ফোন নম্বরের অন্য অর্ডার, যার ইনভয়েস সম্প্রতি বের হয়েছে
  useEffect(() => { setDup(null); setSim(null); loadOrders(ids).then(setList); }, [ids]);
  useEffect(() => {
    if (!list) return;
    const ph = [...new Set(list.map((o) => String(o.phone ?? "").replace(/\D/g, "").slice(-10)).filter((x) => x.length >= 10))];
    if (!ph.length) { setSim({}); return; }
    const since = new Date(Date.now() - 4 * 864e5).toISOString();
    sb.from("orders").select("id,order_no,phone,customer_name,invoice_printed_at,invoice_png_at,invoice_opened_at").or(ph.map((x) => `phone.ilike.%${x}`).join(",")).not("id", "in", `(${ids.join(",")})`).neq("status", "cancelled")
      .or(`invoice_printed_at.gte.${since},invoice_png_at.gte.${since},invoice_opened_at.gte.${since}`)
      .then(({ data }) => { const m = {}; for (const r of data ?? []) { const k = String(r.phone ?? "").replace(/\D/g, "").slice(-10); (m[k] ??= []).push(r.order_no); } setSim(m); });
  }, [list]);
  if (!list || sim === null) return <div className="card">লোড হচ্ছে...</div>;
  // একই ইনভয়েস দ্বিতীয়বার বের হওয়া ঠেকাতে: আগেই ছাপা/PNG হয়ে থাকলে আগে জিজ্ঞেস করি
  const was = (o) => o.invoice_printed_at || o.invoice_png_at || o.invoice_opened_at;
  const k10 = (o) => String(o.phone ?? "").replace(/\D/g, "").slice(-10);
  const simOf = (o) => sim[k10(o)] ?? [];
  const doneBefore = list.filter((o) => was(o) || simOf(o).length);
  if (doneBefore.length && dup === null) {
    const fresh = list.length - doneBefore.length;
    return (
      <div className="askmodal">
        <div className="askbox">
          <div className="askic">⚠️</div>
          <h2>{doneBefore.length}টা ইনভয়েস আগেই বের হয়ে গেছে!</h2>
          <p style={{ textAlign: "left" }}>{doneBefore.map((o) => `${o.order_no} — ${o.customer_name}${was(o) ? "" : ` (এই ফোন নম্বরের ${simOf(o).join(", ")} অর্ডারের ইনভয়েস গত ৪ দিনে বের হয়েছে — একই কাস্টমার দুইবার ঢোকানো হয়নি তো?)`}`).join(" · ")}</p>
          <p>একই ইনভয়েস দুইবার বের হলে কারিগর বা কুরিয়ারের কাছে দুইটা কপি যেতে পারে।</p>
          <div className="row" style={{ justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
            {fresh > 0 && <button className="btn ok2 big" onClick={() => { setList(list.filter((o) => !was(o) && !simOf(o).length)); setDup("skip"); }}>✅ বাদ দিন, বাকি {fresh}টা বের করুন</button>}
            <button className="btn alt big" onClick={() => setDup("again")}>🔁 তবুও আবার বের করব</button>
            <button className="btn alt big" onClick={onClose}>← ফিরে যান</button>
          </div>
        </div>
      </div>
    );
  }
  // সবসময় এক পাতায় ২টা; শুধু ৬টার বেশি জুতা হলে আলাদা পাতা
  const pages = []; let cur = [];
  for (const o of list) {
    if ((o.order_items ?? []).length > 6) { if (cur.length) pages.push(cur); pages.push([o]); cur = []; continue; }
    cur.push(o); if (cur.length === 2) { pages.push(cur); cur = []; }
  }
  if (cur.length) pages.push(cur);
  return (
    <div className="printwrap">
      <div className="row noprint">
        <button className="btn" onClick={() => { window.print(); markPrinted(ids, "invoice_opened_at"); setAsk(true); }}>🖨️ Print / PDF</button>
        <button className="btn alt" disabled={!!busy && !busy.startsWith("✓")} onClick={async () => { try { const n = await downloadPng(refs.current.slice(0, pages.length), `LOFZ-invoice-${new Date().toISOString().slice(0, 10)}`, setBusy); await markPrinted(ids, "invoice_png_at"); setBusy(`✓ ${n}টা PNG ছবি নামানো হয়েছে — "PNG ✓" চিহ্ন বসেছে`); } catch (e) { setBusy("সমস্যা: " + e.message); } }}>🖼️ PNG ছবি</button>
        {busy && <span className="small" style={{ fontWeight: 700 }}>{busy}</span>}
        <button className="chip" onClick={onClose}>← ফিরে যান</button>
        <span className="muted small">{list.length}টা ইনভয়েস · {pages.length} পাতা · PDF চাইলে প্রিন্টারে “Save as PDF” বাছুন</span>
      </div>
      {ask && <AskPrinted what="ইনভয়েস প্রিন্ট" onYes={async () => { await markPrinted(ids, "invoice_printed_at"); setAsk(false); setBusy("✓ প্রিন্ট চিহ্ন বসেছে"); }} onNo={() => setAsk(false)} />}
      {pages.map((pg, k) => (
        <div className="sheet" key={k} ref={(el) => (refs.current[k] = el)}>
          <InvoiceSheet o={pg[0]} />
          {pg[1] && <><div className="icut" /><InvoiceSheet o={pg[1]} /></>}
        </div>
      ))}
    </div>
  );
}
