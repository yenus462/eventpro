import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import "./Pages.css";

// A placeholder for pages built in later tasks
function ComingSoon({ title }) {
  usePageTitle(title);

  return (
    <div className="simple-page">
      <h1>{title}</h1>
      <p>This page is being built and will be available soon.</p>
      <Link to="/" className="btn btn-outline">
        Back to home
      </Link>
    </div>
  );
}

export default ComingSoon;