import "./PageState.css";

// Shows "Loading..." or an error with a "Try again" button. Shows nothing otherwise.
function PageState({ loading, error, onRetry }) {
  if (loading) {
    return (
      <p className="page-state" role="status">
        Loading...
      </p>
    );
  }

  if (error) {
    return (
      <div className="page-state page-state-error" role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" className="btn btn-primary btn-small" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }

  return null;
}

export default PageState;