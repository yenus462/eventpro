import { Component } from "react";
import { Link } from "react-router-dom";
import "../pages/Pages.css";

// Catches a crash inside a page and shows a friendly message instead of a blank screen.
// resetKey: when it changes (the address), the page is tried again.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // The details stay in the browser console for developers
    console.error("A page crashed:", error);
  }

  componentDidUpdate(previousProps) {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="simple-page" role="alert">
          <h1>Something went wrong</h1>
          <p>This page hit an unexpected problem. Reloading usually fixes it.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload the page
          </button>{" "}
          <Link to="/" className="btn btn-outline">
            Go to home
          </Link>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;