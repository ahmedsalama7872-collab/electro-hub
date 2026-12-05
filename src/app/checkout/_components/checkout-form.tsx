"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import products from "@/data/products.json";
import { useStore } from "@/components/providers";
import { money } from "@/lib/format";

type DeliveryDetails = { name: string; phone: string; address: string };

export default function CheckoutForm() {
  const { cart, setQuantity } = useStore();
  const [orderNumber, setOrderNumber] = useState("");
  const [deliveryDetails, setDeliveryDetails] =
    useState<DeliveryDetails | null>(null);
  const rows = cart
    .map((item) => ({
      ...item,
      product: products.find((product) => product.id === item.id),
    }))
    .filter((item) => item.product);
  const subtotal = rows.reduce(
    (sum, item) => sum + item.product!.price * item.quantity,
    0,
  );
  const shipping = subtotal >= 500 || subtotal === 0 ? 0 : 120;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const details: DeliveryDetails = {
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      address: String(formData.get("address") ?? ""),
    };
    if (
      !details.name.trim() ||
      !details.phone.trim() ||
      !details.address.trim()
    ) {
      return;
    }
    setDeliveryDetails(details);
    setOrderNumber(`EH-${Date.now().toString().slice(-8)}`);
    for (const item of cart) setQuantity(item.id, 0);
  }

  if (orderNumber) {
    return (
      <main className="page wrap">
        <div className="empty">
          <span>✓</span>
          <h1>Thank you for your order.</h1>
          <p>Your demo order number is {orderNumber}.</p>
          {deliveryDetails && (
            <p>
              Delivery for {deliveryDetails.name} to {deliveryDetails.address}.
            </p>
          )}
          <Link className="primary-link" href="/products">
            Continue shopping →
          </Link>
        </div>
      </main>
    );
  }

  if (rows.length === 0) {
    return (
      <main className="page wrap">
        <div className="empty">
          <h1>Your bag is empty.</h1>
          <Link className="primary-link" href="/products">
            Explore the collection →
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page wrap">
      <span className="eyebrow">A FEW DETAILS, THEN YOU’RE ALL SET</span>
      <h1>Checkout</h1>
      <div className="cart-layout">
        <form className="auth-card checkout-form" onSubmit={submit}>
          <h2>Delivery details</h2>
          <label>
            Full name
            <input name="name" autoComplete="name" required />
          </label>
          <label>
            Phone number
            <input name="phone" type="tel" autoComplete="tel" required />
          </label>
          <label>
            Delivery address
            <textarea name="address" autoComplete="street-address" required />
          </label>
          <button className="btn" type="submit">
            Place demo order
          </button>
          <small>No payment is collected. This is a local demo checkout.</small>
        </form>
        <aside className="summary">
          <h2>Order summary</h2>
          {rows.map(
            ({ id, quantity, product }) =>
              product && (
                <div key={id}>
                  <span>
                    {product.name} × {quantity}
                  </span>
                  <b>{money(product.price * quantity)}</b>
                </div>
              ),
          )}
          <hr />
          <div>
            <span>Subtotal</span>
            <b>{money(subtotal)}</b>
          </div>
          <div>
            <span>Shipping</span>
            <b>{shipping === 0 ? "Free" : money(shipping)}</b>
          </div>
          <div>
            <strong>Total</strong>
            <strong>{money(subtotal + shipping)}</strong>
          </div>
        </aside>
      </div>
    </main>
  );
}
