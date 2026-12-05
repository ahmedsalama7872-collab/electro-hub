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
            Good technology, chosen with care. Find the devices that make
            everyday a little better.
          </p>
        </div>
        <div>
          <strong>Discover</strong>
          <Link href="/products">Shop all</Link>
          <Link href="/products">Categories</Link>
          <Link href="/dashboard">My account</Link>
        </div>
        <div>
          <strong>Here to help</strong>
          <a href="mailto:support@electrohub.com">Contact us</a>
          <span>Delivery &amp; returns</span>
          <span>Customer support · 24/7</span>
        </div>
        <div>
          <strong>A little good news.</strong>
          <p>Get new arrivals and thoughtful picks in your inbox.</p>
          <form className="newsletter">
            <input type="email" placeholder="Your email address" />
            <button>→</button>
          </form>
        </div>
      </div>
      <div className="wrap footer-bottom">
        © 2026 Electro Hub. All rights reserved.{" "}
        <span>Product photos: Amazon Berkeley Objects · CC BY 4.0</span>
      </div>
    </footer>
  );
}
