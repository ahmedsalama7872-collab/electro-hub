import Link from "next/link";
import { ArrowRightIcon, SparkIcon } from "@/components/icons";

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-main">
        <div>
          <Link className="brand" href="/">
            <b>
              Electro Hub
              <span>
                <SparkIcon />
              </span>
            </b>
          </Link>
          <p>
            Thoughtfully chosen technology. Devices that quietly make every day
            better.
          </p>
        </div>
        <div>
          <strong>Explore</strong>
          <Link href="/products">Shop all products</Link>
          <Link href="/products">Categories</Link>
          <Link href="/dashboard">My account</Link>
        </div>
        <div>
          <strong>We&apos;re here to help</strong>
          <a href="mailto:support@electrohub.com">Contact us</a>
          <span>Delivery and returns</span>
          <span>Support · around the clock</span>
        </div>
        <div>
          <strong>Good news, delivered</strong>
          <p>New arrivals and our favorite picks, once in a while.</p>
          <form className="newsletter">
            <input type="email" placeholder="Your email address" aria-label="Your email address" />
            <button type="submit" aria-label="Subscribe">
              <ArrowRightIcon />
            </button>
          </form>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© 2026 Electro Hub. All rights reserved.</span>
        <span>Product photography: Amazon Berkeley Objects · CC BY 4.0</span>
      </div>
    </footer>
  );
}
