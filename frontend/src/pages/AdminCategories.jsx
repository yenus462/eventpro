import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchAdminCategories, createCategory, renameCategory, deleteCategory } from "../api/admin";
import { getErrorMessage } from "../api/client";
import AdminNav from "../components/AdminNav";
import Alert from "../components/Alert";
import PageState from "../components/PageState";
import "./Dashboard.css";

function AdminCategories() {
  usePageTitle("Manage categories");

  const { data: categories, loading, error, reload } = useFetch(fetchAdminCategories);

  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [notice, setNotice] = useState({ type: "success", text: "" });
  const [busy, setBusy] = useState(false);

  // Runs one action, shows the result, and reloads the list. Returns true on success.
  const run = async (action, successText) => {
    setBusy(true);
    setNotice({ type: "success", text: "" });
    try {
      await action();
      setNotice({ type: "success", text: successText });
      reload();
      return true;
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (event) => {
    event.preventDefault();
    if (newName.trim().length < 2) {
      setNotice({ type: "error", text: "The category name must be at least 2 characters." });
      return;
    }
    if (await run(() => createCategory(newName.trim()), "Category added.")) setNewName("");
  };

  const startEdit = (category) => {
    setEditingId(category.id);
    setEditName(category.name);
  };

  const handleRename = async (id) => {
    if (await run(() => renameCategory(id, editName.trim()), "Category renamed.")) setEditingId(null);
  };

  const handleDelete = async (category) => {
    if (!window.confirm('Delete the category "' + category.name + '"?')) return;
    await run(() => deleteCategory(category.id), "Category deleted.");
  };

  return (
    <div className="container dash">
      <div className="dash-head">
        <div>
          <h1>Admin</h1>
          <p className="dash-sub">Categories group events. A category can only be deleted when no event uses it.</p>
        </div>
      </div>

      <AdminNav />

      <form className="panel" onSubmit={handleAdd}>
        <h2 style={{ marginBottom: 12 }}>Add a category</h2>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="cat-new">Name</label>
            <input id="cat-new" type="text" maxLength="50" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
            Add category
          </button>
        </div>
      </form>

      <Alert type={notice.type} message={notice.text} />
      <PageState loading={loading} error={error} onRetry={reload} />

      {categories && (
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Events</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {editingId === c.id ? (
                        <input
                          type="text"
                          maxLength="50"
                          aria-label="Category name"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          style={{ padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: 10, width: "100%" }}
                        />
                      ) : (
                        c.name
                      )}
                    </td>
                    <td>{c.eventCount}</td>
                    <td>
                      <div className="row-actions">
                        {editingId === c.id ? (
                          <>
                            <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => handleRename(c.id)}>
                              Save
                            </button>
                            <button type="button" className="btn btn-outline btn-small" onClick={() => setEditingId(null)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => startEdit(c)}>
                              Rename
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-small"
                              disabled={busy || c.eventCount > 0}
                              title={c.eventCount > 0 ? "This category still has events." : "Delete this category"}
                              onClick={() => handleDelete(c)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminCategories;