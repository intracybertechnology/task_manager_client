import { Modal } from '../../components/ui/dialog';
import { notify } from '../../components/ui/feedback';
import React, { useEffect, useState } from 'react';
import { worklogApi } from '../../lib/api';
import { Tags, Plus, Pencil, Power, Play, Search } from 'lucide-react';

// Worklog categories: create, edit, and retire.
//
// A category is not deleted here. Past worklog entries keep the category they
// were logged under, so removing one would take it off that history. It is
// deactivated instead: it stays on old entries and just cannot be picked for
// new ones. It can be reactivated at any time.
//
// The page is a table. "Create" and "Edit" open the same pop-up: one form,
// filled in with the row's values when editing.

const inputClass =
  'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand';

const BLANK_FORM = { name: '', description: '' };

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // The pop-up: closed when null. Otherwise { id }, where id is null for
  // "Create" and the row's id for "Edit".
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null); // the row whose Deactivate/Activate is in flight

  const loadData = async () => {
    try {
      setLoading(true);
      // Everything, including deactivated: this page manages them.
      const res = await worklogApi.getCategories({ include_inactive: 'true' });
      setCategories(res.data || []);
    } catch (err) {
      notify.error(err.message || 'Could not load categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ── The pop-up ─────────────────────────────────────────────────────────────

  const openCreate = () => {
    setForm({ ...BLANK_FORM });
    setModal({ id: null });
  };

  const openEdit = (cat) => {
    setForm({ name: cat.name, description: cat.description || '' });
    setModal({ id: cat.id });
  };

  const closeModal = () => {
    setModal(null);
    setForm({});
  };

  const setField = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  // ── Save: creates when the pop-up has no id, edits when it has one ─────────

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    // An empty description is stored as none, so the row shows a dash.
    const description = form.description.trim() || null;

    try {
      setSaving(true);
      if (modal.id) {
        await worklogApi.updateCategory(modal.id, { name, description });
        notify.success('Category updated.');
      } else {
        await worklogApi.createCategory({ name, description });
        notify.success(`Category "${name}" created.`);
      }
      closeModal();
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Activate / deactivate ───────────────────────────────────────────────────

  const toggleActive = async (cat) => {
    const deactivating = cat.is_active !== false;
    try {
      setBusyId(cat.id);
      await worklogApi.updateCategory(cat.id, { is_active: !deactivating });
      notify.success(deactivating ? `"${cat.name}" deactivated.` : `"${cat.name}" reactivated.`);
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  // ── What the header says ───────────────────────────────────────────────────

  const activeCount = categories.filter((c) => c.is_active !== false).length;
  const inactiveCount = categories.length - activeCount;

  const isEditing = modal?.id != null;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? categories.filter(
        (c) => (c.name || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q)
      )
    : categories;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Worklog Categories</h1>
          <p className="text-sm text-slate-500 mt-1">
            Work types employees choose when logging time.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 bg-brand hover:bg-brand-dark text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          Create Category
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center">
        <Search className="w-4 h-4 text-slate-500 mr-2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or description..."
          className="w-full text-xs text-slate-800 bg-transparent focus:outline-none"
        />
      </div>

      {/* Categories table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Categories</h3>
          <span className="text-[11px] text-slate-500">
            {activeCount} active
            {inactiveCount > 0 && ` · ${inactiveCount} deactivated`}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Name</th>
                <th className="py-3 px-4 font-bold">Description</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-slate-500">
                    {categories.length === 0
                      ? 'No categories yet. Click "Create Category" to add the first one.'
                      : `No categories match "${search.trim()}".`}
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((cat) => {
                  const inactive = cat.is_active === false;
                  return (
                    <tr key={cat.id} className={`hover:bg-slate-50 transition ${inactive ? 'bg-slate-50/60' : ''}`}>
                      <td className="py-3 px-4">
                        <span className={`font-semibold block ${inactive ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                          {cat.name}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={cat.description ? 'text-slate-500' : 'text-slate-300'}>{cat.description || '—'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            inactive ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {inactive ? 'Inactive' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 font-semibold inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(cat)}
                          disabled={busyId === cat.id}
                          className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 disabled:opacity-50 ${
                            inactive
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-red-50 text-red-600 hover:bg-red-100'
                          }`}
                        >
                          {inactive ? <Play className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                          {busyId === cat.id ? '…' : inactive ? 'Reactivate' : 'Deactivate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        {inactiveCount > 0 && (
          <p className="px-6 py-3 text-[11px] text-slate-500 border-t border-slate-100">
            A deactivated category stays on past entries. It just cannot be picked for new ones.
          </p>
        )}
      </div>

      {/* ── The pop-up: Create and Edit share it ─────────────────────────────── */}
      {modal && (
        <Modal open onOpenChange={(o) => { if (!o) closeModal(); }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-100">
            <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Tags className="w-4 h-4 text-brand" />
              {isEditing ? 'Edit Category' : 'Create Category'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Name</label>
                <input
                  type="text"
                  required
                  autoFocus
                  minLength={2}
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="e.g. Design"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Description <span className="text-slate-400 normal-case font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={form.description}
                  onChange={e => setField('description', e.target.value)}
                  placeholder="What this work type covers"
                  className={inputClass}
                />
              </div>
              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isEditing ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
