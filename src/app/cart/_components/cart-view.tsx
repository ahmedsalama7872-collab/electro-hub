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
        جارٍ تحميل سلتك…
      </main>
    );
  if (!user)
    return (
      <main className="page wrap">
        <h1>سلة التسوق</h1>
        <div className="empty">
          <p>سجل الدخول لعرض سلتك وإدارتها.</p>
          <Link className="primary-link" href="/login">
            تسجيل الدخول ←
          </Link>
        </div>
      </main>
    );
  return (
    <main className="page wrap">
      <span className="eyebrow">حقيبتك</span>
      <h1>سلة التسوق</h1>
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
                  <button onClick={() => void setQuantity(id, quantity - 1)}>
                    −
                  </button>
                  {quantity}
                  <button onClick={() => void setQuantity(id, quantity + 1)}>
                    ＋
                  </button>
                </div>
                <button
                  className="remove"
                  onClick={() => void setQuantity(id, 0)}
                >
                  إزالة
                </button>
              </article>
            ))}
          </div>
          <aside className="summary">
            <h2>ملخص الطلب</h2>
            <div>
              <span>المجموع الفرعي</span>
              <b>{money(total)}</b>
            </div>
            <div>
              <span>الشحن</span>
              <b>{total >= 500 ? "مجاني" : money(120)}</b>
            </div>
            <hr />
            <div>
              <strong>الإجمالي</strong>
              <strong>{money(total + (total >= 500 ? 0 : 120))}</strong>
            </div>
            <Link className="btn" href="/checkout">
              متابعة إتمام الطلب
            </Link>
            <small>إتمام الطلب تجربة توضيحية.</small>
          </aside>
        </div>
      ) : (
        <div className="empty">
          <span>♧</span>
          <h2>سلتك فارغة حالياً.</h2>
          <p>اكتشف ما يجعل يومك أفضل.</p>
          <Link className="primary-link" href="/products">
            اكتشف التشكيلة ←
          </Link>
        </div>
      )}
    </main>
  );
}
