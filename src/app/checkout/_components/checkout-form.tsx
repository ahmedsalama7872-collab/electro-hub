"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useStore } from "@/components/providers";
import { createOrder, track } from "@/lib/api";
import { money } from "@/lib/format";
import type { Order } from "@/lib/types";

type DeliveryDetails = {
  name: string;
  phone: string;
  address: string;
  city: string;
};

export default function CheckoutForm() {
  const { cart, loading, user, syncCart } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [deliveryDetails, setDeliveryDetails] =
    useState<DeliveryDetails | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );
  const shipping = subtotal >= 500 ? 0 : 120;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const details: DeliveryDetails = {
      name: String(formData.get("name") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim(),
      address: String(formData.get("address") ?? "").trim(),
      city: String(formData.get("city") ?? "").trim(),
    };
    if (!details.name || !details.phone || !details.address || !details.city)
      return;
    setSubmitting(true);
    setError("");
    try {
      const created = await createOrder({
        details: details.address,
        phone: details.phone,
        city: details.city,
      });
      setOrder(created);
      setDeliveryDetails(details);
      syncCart();
      void Promise.all(cart.map((item) => track("purchase", item.id))).catch(
        () => undefined,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "We couldn't place the order.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading)
    return (
      <main className="page wrap" role="status">
        Loading checkout…
      </main>
    );
  if (!user)
    return (
      <main className="page wrap">
        <h1>Checkout</h1>
        <div className="empty">
          <p>Please sign in before checking out.</p>
          <Link className="primary-link" href="/login">
            Sign in
          </Link>
        </div>
      </main>
    );

  if (order) {
    return (
      <main className="page wrap">
        <div className="empty">
          <span>✓</span>
          <h1>Thank you for your order.</h1>
          <p>Your order number is {order.id}.</p>
          {deliveryDetails && (
            <p>
              We'll deliver to {deliveryDetails.name} at {deliveryDetails.address},{" "}
              {deliveryDetails.city}.
            </p>
          )}
          <Link className="primary-link" href="/dashboard">
            View your orders
          </Link>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="page wrap">
        <div className="empty">
          <h1>Your cart is empty.</h1>
          <Link className="primary-link" href="/products">
            Explore the collection
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page wrap">
      <span className="eyebrow">A few details and your order is on its way</span>
      <h1>Checkout</h1>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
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
          <label>
            City
            <input name="city" autoComplete="address-level2" required />
          </label>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Placing your order…" : "Place order"}
          </button>
          <small>No payment is taken. This is a demo store.</small>
        </form>
        <aside className="summary">
          <h2>Order summary</h2>
          {cart.map(({ id, quantity, product }) => (
            <div key={id}>
              <span>
                {product.name} × {quantity}
              </span>
              <b>{money(product.price * quantity)}</b>
            </div>
          ))}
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
