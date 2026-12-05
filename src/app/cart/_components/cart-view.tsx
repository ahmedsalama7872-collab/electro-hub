"use client";
import Link from "next/link";
import products from "@/data/products.json";
import { useStore } from "@/components/providers";
import { money } from "@/lib/format";
export default function CartView() {
  const { cart, setQuantity } = useStore();
  const rows = cart
    .map((item) => ({
      ...item,
      product: products.find((p) => p.id === item.id),
    }))
    .filter((item) => item.product);
  const total = rows.reduce(
    (sum, item) => sum + item.product!.price * item.quantity,
    0,
  );
  return (
    <main className="page wrap">
      <span className="eyebrow">YOUR BAG</span>
      <h1>Shopping cart</h1>
      {rows.length ? (
        <div className="cart-layout">
          <div>
            {rows.map(
              ({ id, quantity, product }) =>
                product && (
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
                      <button onClick={() => setQuantity(id, quantity - 1)}>
                        −
                      </button>
                      {quantity}
                      <button onClick={() => setQuantity(id, quantity + 1)}>
                        ＋
                      </button>
                    </div>
                    <button
                      className="remove"
                      onClick={() => setQuantity(id, 0)}
                    >
                      Remove
                    </button>
                  </article>
                ),
            )}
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
          <h2>Your bag is taking a little break.</h2>
          <p>Find something good for your everyday.</p>
          <Link className="primary-link" href="/products">
            Explore the collection →
          </Link>
        </div>
      )}
    </main>
  );
}
