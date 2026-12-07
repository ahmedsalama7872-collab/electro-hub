"use client";
import Link from "next/link";
import { useStore } from "@/components/providers";
import { money } from "@/lib/format";

export default function CartView() {
  const { cart, setQuantity, loading, user, error } = useStore();
  const total = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );

  if (loading)
    return (
      <main className="page wrap" role="status">
        Loading your cart…
      </main>
    );
  if (!user)
    return (
      <main className="page wrap">
        <h1>Your cart</h1>
        <div className="empty">
          <p>Sign in to see and manage your cart.</p>
          <Link className="primary-link" href="/login">
            Sign in
          </Link>
        </div>
      </main>
    );
  return (
    <main className="page wrap">
      <span className="eyebrow">Your bag</span>
      <h1>Your cart</h1>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {cart.length ? (
        <div className="cart-layout">
          <div>
            {cart.map(({ id, quantity, product }) => (
              <article className="cart-row" key={id}>
                <Link href={`/products/${id}`}>
                  <img src={product.image} alt={product.name} />
                </Link>
                <div>
                  <small>
                    {product.brand} · {product.category}
                  </small>
                  <Link href={`/products/${id}`}>
                    <b>{product.name}</b>
                  </Link>
                  <strong>{money(product.price)}</strong>
                </div>
                <div className="quantity">
                  <button
                    onClick={() => void setQuantity(id, quantity - 1)}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  {quantity}
                  <button
                    onClick={() => void setQuantity(id, quantity + 1)}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
                <button
                  className="remove"
                  onClick={() => void setQuantity(id, 0)}
                >
                  Remove
                </button>
              </article>
            ))}
          </div>
          <aside className="summary">
            <h2>Order summary</h2>
            <div>
              <span>Subtotal</span>
              <b>{money(total)}</b>
            </div>
            <div>
              <span>Shipping</span>
              <b>{total >= 500 ? "Free" : money(120)}</b>
            </div>
            <hr />
            <div>
              <strong>Total</strong>
              <strong>{money(total + (total >= 500 ? 0 : 120))}</strong>
            </div>
            <Link className="btn" href="/checkout">
              Continue to checkout
            </Link>
            <small>Checkout is a demo experience.</small>
          </aside>
        </div>
      ) : (
        <div className="empty">
          <span>♧</span>
          <h2>Your cart is empty.</h2>
          <p>Find something that makes your day better.</p>
          <Link className="primary-link" href="/products">
            Explore the collection
          </Link>
        </div>
      )}
    </main>
  );
}
