import { Link } from "react-router-dom";

import { ArrowLeftIcon } from "../../components/icons";

export function BackToStart() {
  return (
    <Link to="/" className="back-link">
      <ArrowLeftIcon size={20} />
      Back to start
    </Link>
  );
}
