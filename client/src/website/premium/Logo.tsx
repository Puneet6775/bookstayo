import { Link } from "react-router-dom";

export function Logo() {
  return (
    <Link className="logo brand-logo" to="/" aria-label="BookStayo home">
      <img
        src="/brand/bookstayo-logo.svg"
        alt="BookStayo"
        width={419}
        height={99}
        fetchpriority="high"
      />
    </Link>
  );
}
