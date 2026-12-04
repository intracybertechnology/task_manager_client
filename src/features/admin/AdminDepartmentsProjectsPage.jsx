import { Modal } from '../../components/ui/dialog';
import { notify, confirmDialog, LoadingSkeleton } from '../../components/ui/feedback';
import React, { useEffect, useState } from 'react';
import { adminApi, projectApi } from '../../lib/api';
import { Building2, FolderKanban, Plus, Pencil, Power, Play } from 'lucide-react';

// Departments and projects: create, edit, and retire.
//
// Neither is ever deleted here. Deleting a department would take it away from
// its people; deleting a project would take the project off every task and
// every logged worklog entry in it, and the hours-by-project history would be
// lost. Both are deactivated instead, and can be reactivated.
//
//   Department  deactivated = cannot be chosen for new users or new recurring
//                              templates. People already in it are untouched.
//   Project     deactivated = put on hold. Tasks and logged hours are untouched;
//                              it just stops counting as an active project.

const inputClass =
  'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand';

const STATUS_LABEL = { PLANNING: 'Planning', ACTIVE: 'Active', ON_HOLD: 'On hold', COMPLETED: 'Completed' };
const STATUS_STYLE = {
  PLANNING: 'bg-slate-100 text-slate-600 border-slate-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ON_HOLD: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-brand-light text-brand-dark border-brand-light',
};

const emptyDepartment = { name: '', description: '' };
const emptyProject = { name: '', description: '', status: 'ACTIVE' };

export default function AdminDepartmentsProjectsPage() {
  const [tab, setTab] = useState('departments');

  const [departments, setDepartments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create forms
  const [newDepartment, setNewDepartment] = useState(emptyDepartment);
  const [newProject, setNewProject] = useState(emptyProject);
  const [creating, setCreating] = useState(null); // 'department' | 'project'

  // Edit: the row being edited, in a modal
  const [editing, setEditing] = useState(null); // { kind, id }
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyId, setBusyId] = useState(null); // the row whose Activate/Deactivate is in flight

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, projRes] = await Promise.all([
        // Everything, including deactivated: this page manages them.
        adminApi.getDepartments({ include_inactive: 'true' }),
        projectApi.list(),
      ]);
      setDepartments(deptRes.data || []);
      setProjects(projRes.data || []);
    } catch (err) {
      notify.error(err.message || 'Could not load departments and projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ── Create ──────────────────────────────────────────────────────────────────

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    const name = newDepartment.name.trim();
    if (!name) return;
    try {
      setCreating('department');
      await adminApi.createDepartment({ name, description: newDepartment.description.trim() });
      setNewDepartment(emptyDepartment);
      notify.success(`Department "${name}" created.`);
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setCreating(null);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    const name = newProject.name.trim();
    if (!name) return;
    try {
      setCreating('project');
      await projectApi.create({
        name,
        description: newProject.description.trim(),
        status: newProject.status,
      });
      setNewProject(emptyProject);
      notify.success(`Project "${name}" created.`);
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setCreating(null);
    }
  };

  // ── Edit ────────────────────────────────────────────────────────────────────

  const openEdit = (kind, row) => {
    setEditing({ kind, id: row.id });
    setEditForm({ name: row.name, description: row.description || '', status: row.status });
  };

  const closeEdit = () => {
    setEditing(null);
    setEditForm({});
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const name = editForm.name.trim();
    if (!name) return;
    try {
      setSavingEdit(true);
      if (editing.kind === 'department') {
        await adminApi.updateDepartment(editing.id, { name, description: editForm.description.trim() });
        notify.success('Department updated.');
      } else {
        await projectApi.update(editing.id, { name, description: editForm.description.trim(), status: editForm.status });
        notify.success('Project updated.');
      }
      closeEdit();
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  // ── Activate / deactivate ───────────────────────────────────────────────────

  const toggleDepartment = async (dept) => {
    const deactivating = dept.is_active !== false;
    const members = dept.users?.length || 0;
    const confirmed = await confirmDialog(
      deactivating
        ? `Deactivate "${dept.name}"? It can no longer be chosen for new users or new recurring templates. The ${members} member${members === 1 ? '' : 's'} already in it are not affected.`
        : `Reactivate "${dept.name}"? It can be chosen for new users and new recurring templates again.`
    );
    if (!confirmed) return;
    try {
      setBusyId(dept.id);
      await adminApi.updateDepartment(dept.id, { is_active: !deactivating });
      notify.success(deactivating ? `${dept.name} deactivated.` : `${dept.name} reactivated.`);
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const toggleProject = async (project) => {
    const deactivating = project.status !== 'ON_HOLD';
    const confirmed = await confirmDialog(
      deactivating
        ? `Deactivate "${project.name}"? Its tasks and logged hours stay exactly as they are. It just stops counting as an active project.`
        : `Reactivate "${project.name}"? It counts as an active project again.`
    );
    if (!confirmed) return;
    try {
      setBusyId(project.id);
      if (deactivating) await projectApi.deactivate(project.id);
      else await projectApi.activate(project.id);
      notify.success(deactivating ? `${project.name} deactivated.` : `${project.name} reactivated.`);
      await loadData();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const activeDepartments = departments.filter((d) => d.is_active !== false).length;
  const inactiveDepartments = departments.length - activeDepartments;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Departments &amp; Projects</h1>
        <p className="text-sm text-slate-500 mt-1">
          Create and edit departments and projects. Neither is ever deleted: deactivate one to retire it.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'departments', label: `Departments (${departments.length})`, Icon: Building2 },
          { id: 'projects', label: `Projects (${projects.length})`, Icon: FolderKanban },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-5 py-3 text-xs font-semibold border-b-2 transition ${
              tab === id ? 'border-brand text-brand' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <>
          {tab === 'departments' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Create */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm self-start">
                <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-brand" /> New department
                </h2>
                <form onSubmit={handleCreateDepartment} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Name</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={newDepartment.name}
                      onChange={(e) => setNewDepartment({ ...newDepartment, name: e.target.value })}
                      placeholder="e.g. Finance"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Description <span className="text-slate-400 normal-case font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      maxLength={1000}
                      value={newDepartment.description}
                      onChange={(e) => setNewDepartment({ ...newDepartment, description: e.target.value })}
                      placeholder="What this department does"
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creating !== null}
                    className="px-4 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {creating === 'department' ? 'Adding…' : 'Add department'}
                  </button>
                </form>
              </div>

              {/* List */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Departments</h3>
                  <span className="text-[11px] text-slate-500">
                    {activeDepartments} active
                    {inactiveDepartments > 0 && ` · ${inactiveDepartments} deactivated`}
                  </span>
                </div>
                {departments.length === 0 ? (
                  <p className="px-6 py-10 text-center text-xs text-slate-500">No departments yet. Add the first one with the form.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-4 font-bold">Department</th>
                          <th className="py-3 px-4 font-bold">Members</th>
                          <th className="py-3 px-4 font-bold">Status</th>
                          <th className="py-3 px-4 font-bold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {departments.map((d) => {
                          const inactive = d.is_active === false;
                          return (
                            <tr key={d.id} className={`hover:bg-slate-50 transition ${inactive ? 'bg-slate-50/60' : ''}`}>
                              <td className="py-3 px-4">
                                <span className={`font-semibold block ${inactive ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                                  {d.name}
                                </span>
                                {d.description && (
                                  <span className="text-[11px] text-slate-500 block mt-0.5">{d.description}</span>
                                )}
                              </td>
                              <td
                                className="py-3 px-4 text-slate-600"
                                title={(d.users || []).map((u) => `${u.first_name} ${u.last_name}`).join(', ')}
                              >
                                {d.users?.length || 0}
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
                                  onClick={() => openEdit('department', d)}
                                  className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 font-semibold inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleDepartment(d)}
                                  disabled={busyId === d.id}
                                  className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 disabled:opacity-50 ${
                                    inactive
                                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                      : 'bg-red-50 text-red-600 hover:bg-red-100'
                                  }`}
                                >
                                  {inactive ? <Play className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                                  {busyId === d.id ? '…' : inactive ? 'Reactivate' : 'Deactivate'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {inactiveDepartments > 0 && (
                  <p className="px-6 py-3 text-[11px] text-slate-500 border-t border-slate-100">
                    A deactivated department keeps its members and its history. It just cannot be chosen for new users or new recurring templates.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'projects' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Create */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm self-start">
                <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-brand" /> New project
                </h2>
                <form onSubmit={handleCreateProject} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Name</label>
                    <input
                      type="text"
                      required
                      maxLength={255}
                      value={newProject.name}
                      onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                      placeholder="e.g. Mobile Redesign"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Description <span className="text-slate-400 normal-case font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={newProject.description}
                      onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Status</label>
                    <select
                      value={newProject.status}
                      onChange={(e) => setNewProject({ ...newProject, status: e.target.value })}
                      className={inputClass}
                    >
                      <option value="PLANNING">Planning</option>
                      <option value="ACTIVE">Active</option>
                      <option value="ON_HOLD">On hold</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={creating !== null}
                    className="px-4 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {creating === 'project' ? 'Adding…' : 'Add project'}
                  </button>
                </form>
              </div>

              {/* List */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Projects</h3>
                  <span className="text-[11px] text-slate-500">
                    {projects.filter((p) => p.status === 'ACTIVE').length} active ·{' '}
                    {projects.filter((p) => p.status === 'ON_HOLD').length} on hold
                  </span>
                </div>
                {projects.length === 0 ? (
                  <p className="px-6 py-10 text-center text-xs text-slate-500">No projects yet. Add the first one with the form.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-4 font-bold">Project</th>
                          <th className="py-3 px-4 font-bold">Members</th>
                          <th className="py-3 px-4 font-bold">Status</th>
                          <th className="py-3 px-4 font-bold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {projects.map((p) => {
                          const parked = p.status === 'ON_HOLD';
                          // Only an active project can be put on hold, and only a
                          // parked one brought back. For Planning and Completed
                          // the button would not mean anything, so it is not
                          // offered; Edit is the way to change those.
                          const togglable = p.status === 'ACTIVE' || parked;
                          return (
                            <tr key={p.id} className={`hover:bg-slate-50 transition ${parked ? 'bg-slate-50/60' : ''}`}>
                              <td className="py-3 px-4">
                                <span className={`font-semibold block ${parked ? 'text-slate-500' : 'text-slate-900'}`}>{p.name}</span>
                                {p.description && (
                                  <span className="text-[11px] text-slate-500 block mt-0.5">{p.description}</span>
                                )}
                              </td>
                              <td
                                className="py-3 px-4 text-slate-600"
                                title={(p.members || []).map((m) => `${m.first_name} ${m.last_name}`).join(', ')}
                              >
                                {p.members?.length || 0}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${STATUS_STYLE[p.status] || STATUS_STYLE.PLANNING}`}>
                                  {STATUS_LABEL[p.status] || p.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                                <button
                                  type="button"
                                  onClick={() => openEdit('project', p)}
                                  className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 font-semibold inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" /> Edit
                                </button>
                                {togglable ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleProject(p)}
                                    disabled={busyId === p.id}
                                    className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 disabled:opacity-50 ${
                                      parked
                                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                        : 'bg-red-50 text-red-600 hover:bg-red-100'
                                    }`}
                                  >
                                    {parked ? <Play className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                                    {busyId === p.id ? '…' : parked ? 'Reactivate' : 'Deactivate'}
                                  </button>
                                ) : (
                                  <span
                                    className="text-[10px] text-slate-400 italic px-1"
                                    title="Use Edit to change the status."
                                  >
                                    {STATUS_LABEL[p.status]}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {projects.some((p) => p.status === 'ON_HOLD') && (
                  <p className="px-6 py-3 text-[11px] text-slate-500 border-t border-slate-100">
                    A project on hold keeps its tasks and logged hours. It just stops counting as an active project.
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Edit modal (a department or a project) ──────────────────────────── */}
      {editing && (
        <Modal open onOpenChange={(o) => { if (!o) closeEdit(); }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-100">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              Edit {editing.kind}
            </h2>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={editing.kind === 'department' ? 100 : 255}
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Description <span className="text-slate-400 normal-case font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={1000}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className={inputClass}
                />
              </div>
              {editing.kind === 'project' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="PLANNING">Planning</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_HOLD">On hold</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
              )}
              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm disabled:opacity-50"
                >
                  {savingEdit ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
