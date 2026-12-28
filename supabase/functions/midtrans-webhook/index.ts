import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

async function sha512Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuf = await crypto.subtle.digest("SHA-512", data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const serverKey = (Deno.env.get("MIDTRANS_SERVER_KEY") || "").trim();
    if (!serverKey) {
      return new Response(JSON.stringify({ ok: false, error: "MIDTRANS_SERVER_KEY belum dikonfigurasi." }), {
        status: 503,
        headers: { "Content-Type": "application/json" }
      });
    }

    const payload = await req.json();
    const orderId = String(payload.order_id || "");
    const statusCode = String(payload.status_code || "");
    const grossAmount = String(payload.gross_amount || "");
    const signatureKey = String(payload.signature_key || "");
    const txStatus = String(payload.transaction_status || "");
    const fraudStatus = String(payload.fraud_status || "accept");
    const paymentType = String(payload.payment_type || "");

    const expectedSig = await sha512Hex(`${orderId}${statusCode}${grossAmount}${serverKey}`);
    if (!signatureKey || signatureKey.toLowerCase() !== expectedSig.toLowerCase()) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid Midtrans signature." }), {
        status: 401,
        headers: { "Content-Type": "application/json" }
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { data: order, error: findErr } = await admin
      .from("orders")
      .select("*")
      .or(`midtrans_order_id.eq.${orderId},order_number.eq.${orderId}`)
      .maybeSingle();

    if (findErr || !order) {
      return new Response(JSON.stringify({ ok: false, error: "Order not found." }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    let nextPaymentStatus = order.payment_status;
    let nextOrderStatus = order.status;
    let shouldDecrementStock = false;

    if (txStatus === "settlement" || (txStatus === "capture" && fraudStatus === "accept")) {
      if (order.payment_status !== "paid") shouldDecrementStock = true;
      nextPaymentStatus = "paid";
      if (order.status === "pending_payment") nextOrderStatus = "diterima";
    } else if (txStatus === "pending") {
      nextPaymentStatus = "pending";
    } else if (txStatus === "expire") {
      nextPaymentStatus = "expired";
      if (order.status === "pending_payment") nextOrderStatus = "dibatalkan";
    } else if (txStatus === "deny" || txStatus === "cancel") {
      nextPaymentStatus = "failed";
      if (order.status === "pending_payment") nextOrderStatus = "dibatalkan";
    } else if (txStatus === "refund" || txStatus === "partial_refund") {
      nextPaymentStatus = "refunded";
    }

    await admin
      .from("orders")
      .update({
        payment_status: nextPaymentStatus,
        payment_channel: paymentType || order.payment_channel,
        status: nextOrderStatus
      })
      .eq("id", order.id);

    // Decrement stock once upon verified paid settlement
    if (shouldDecrementStock) {
      const { data: items } = await admin
        .from("order_items")
        .select("product_id, qty")
        .eq("order_id", order.id);

      if (Array.isArray(items)) {
        for (const it of items) {
          const { data: prod } = await admin
            .from("products")
            .select("stock, badge, is_sold_out")
            .eq("id", it.product_id)
            .single();
          if (prod) {
            const nextStock = Math.max(0, Number(prod.stock) - Number(it.qty));
            await admin
              .from("products")
              .update({
                stock: nextStock,
                is_sold_out: nextStock === 0 ? true : prod.is_sold_out,
                badge: nextStock === 0 ? "Habis" : prod.badge
              })
              .eq("id", it.product_id);
          }
        }
      }
    }

    return new Response(JSON.stringify({ ok: true, order_number: order.order_number, status: nextOrderStatus, payment_status: nextPaymentStatus }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    console.error("midtrans-webhook error:", err);
    return new Response(JSON.stringify({ ok: false, error: "Webhook processing failed." }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
});
