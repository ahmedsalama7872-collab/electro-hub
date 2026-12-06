import Link from "next/link";
export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-main">
        <div>
          <Link className="brand" href="/">
            <b>
              Electro Hub<span>✳</span>
            </b>
          </Link>
          <p>
            تقنية مختارة بعناية. اكتشف الأجهزة التي تجعل يومك أفضل.
          </p>
        </div>
        <div>
          <strong>اكتشف</strong>
          <Link href="/products">تسوق جميع المنتجات</Link>
          <Link href="/products">الفئات</Link>
          <Link href="/dashboard">حسابي</Link>
        </div>
        <div>
          <strong>نحن هنا لمساعدتك</strong>
          <a href="mailto:support@electrohub.com">اتصل بنا</a>
          <span>التوصيل والإرجاع</span>
          <span>دعم العملاء · على مدار الساعة</span>
        </div>
        <div>
          <strong>أخبار رائعة لك.</strong>
          <p>استقبل أحدث المنتجات واختياراتنا المميزة.</p>
          <form className="newsletter">
            <input type="email" placeholder="بريدك الإلكتروني" />
            <button>→</button>
          </form>
        </div>
      </div>
      <div className="wrap footer-bottom">
        © 2026 Electro Hub. جميع الحقوق محفوظة.{" "}
        <span>صور المنتجات: Amazon Berkeley Objects · CC BY 4.0</span>
      </div>
    </footer>
  );
}
