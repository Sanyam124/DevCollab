import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { workspaceService } from '../services/workspaceService';
import { projectService } from '../services/projectService';
import NotificationBell from '../components/NotificationBell';

const ROLE_STYLES = {
  Owner: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Admin: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  Member: 'bg-slate-700/50 text-slate-300 border-slate-600',
};

export default function DashboardPage() {
  const { user, logout } = useAuth();

  const [workspaces, setWorkspaces] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create workspace form
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  // Invite member form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviting, setInviting] = useState(false);

  // Projects & Analytics inside active workspace
  const [projects, setProjects] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [projectName, setProjectName] = useState('');
  const [projectPriority, setProjectPriority] = useState('Medium');
  const [creatingProject, setCreatingProject] = useState(false);

  useEffect(() => {
    workspaceService
      .getAll()
      .then((data) => {
        setWorkspaces(data.workspaces);
        if (data.workspaces.length > 0) {
          setActiveId(data.workspaces[0]._id);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load workspaces'))
      .finally(() => setLoading(false));
  }, []);

  // Load projects & analytics whenever active workspace changes
  useEffect(() => {
    if (!activeId) {
      setProjects([]);
      setAnalytics(null);
      return;
    }
    projectService
      .getByWorkspace(activeId)
      .then((data) => setProjects(data.projects))
      .catch(() => setProjects([]));

    workspaceService
      .getAnalytics(activeId)
      .then((data) => setAnalytics(data.analytics))
      .catch(() => setAnalytics(null));
  }, [activeId]);

  const activeWorkspace = workspaces.find((w) => w._id === activeId) || null;
  const myMember = activeWorkspace?.members.find((m) => m.user?._id === user?._id);
  const myRole = myMember?.role;
  const canManageMembers = myRole === 'Owner' || myRole === 'Admin';

  const replaceWorkspaceInList = (updated) => {
    setWorkspaces((prev) => prev.map((w) => (w._id === updated._id ? updated : w)));
  };

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError('');
    setCreating(true);
    try {
      const data = await workspaceService.create({ name: newName, description: newDesc });
      setWorkspaces((prev) => [data.workspace, ...prev]);
      setActiveId(data.workspace._id);
      setNewName('');
      setNewDesc('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create workspace');
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!activeWorkspace || !inviteEmail.trim()) return;
    setError('');
    setInviting(true);
    try {
      const data = await workspaceService.addMember(activeWorkspace._id, {
        email: inviteEmail,
        role: inviteRole,
      });
      replaceWorkspaceInList(data.workspace);
      setInviteEmail('');
      setInviteRole('Member');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to invite member');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId, nextRole) => {
    setError('');
    try {
      const data = await workspaceService.updateMemberRole(activeWorkspace._id, memberId, nextRole);
      replaceWorkspaceInList(data.workspace);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleRemoveMember = async (memberId) => {
    setError('');
    try {
      const data = await workspaceService.removeMember(activeWorkspace._id, memberId);
      if (memberId === user?._id) {
        const remaining = workspaces.filter((w) => w._id !== activeWorkspace._id);
        setWorkspaces(remaining);
        setActiveId(remaining[0]?._id || null);
      } else {
        replaceWorkspaceInList(data.workspace);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove member');
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!activeWorkspace) return;
    setError('');
    try {
      await workspaceService.delete(activeWorkspace._id);
      const remaining = workspaces.filter((w) => w._id !== activeWorkspace._id);
      setWorkspaces(remaining);
      setActiveId(remaining[0]?._id || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete workspace');
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!activeWorkspace || !projectName.trim()) return;
    setError('');
    setCreatingProject(true);
    try {
      const data = await projectService.create(activeWorkspace._id, {
        name: projectName,
        priority: projectPriority,
      });
      setProjects((prev) => [data.project, ...prev]);
      setProjectName('');
      setProjectPriority('Medium');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create project');
    } finally {
      setCreatingProject(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/60 px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-lg sm:text-xl font-bold text-white">DevCollab</span>
          <span className="text-[11px] sm:text-xs px-2 sm:px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            Workspaces
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <NotificationBell />
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-white">{user?.name}</p>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-700 hover:border-slate-500 px-3 py-1.5 text-xs sm:text-sm text-slate-200 transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6">
        {/* Left Sidebar: Workspace List & Create Form */}
        <aside className="md:col-span-4 space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Your Workspaces
            </h2>

            {loading ? (
              <p className="text-sm text-slate-400">Loading workspaces...</p>
            ) : workspaces.length === 0 ? (
              <p className="text-sm text-slate-500">No workspaces yet. Create one below!</p>
            ) : (
              <div className="space-y-2">
                {workspaces.map((ws) => {
                  const isActive = ws._id === activeId;
                  return (
                    <button
                      key={ws._id}
                      onClick={() => setActiveId(ws._id)}
                      className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition cursor-pointer ${
                        isActive
                          ? 'border-indigo-500/60 bg-indigo-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="font-medium text-sm truncate">{ws.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {ws.members.length} {ws.members.length === 1 ? 'member' : 'members'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleCreateWorkspace}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white">Create New Workspace</h3>
            <input
              type="text"
              required
              minLength={2}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. DevTeam"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 py-2 text-sm font-semibold text-white transition cursor-pointer"
            >
              {creating ? 'Creating...' : '+ Create Workspace'}
            </button>
          </form>
        </aside>

        {/* Right Panel: Active Workspace Details & Members */}
        <main className="md:col-span-8 space-y-6">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          {!activeWorkspace ? (
            <div className="rounded-2xl h-[53%] flex justify-center items-center border border-slate-800 bg-slate-900/40 p-10 text-center text-slate-400">
              Select or create a workspace on the left to manage your team.
            </div>
          ) : (
            <>
              {/* Workspace Header Card */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-bold text-white">{activeWorkspace.name}</h1>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full border ${
                        ROLE_STYLES[myRole] || ROLE_STYLES.Member
                      }`}
                    >
                      Your role: {myRole}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 mt-1">
                    {activeWorkspace.description || 'No description added yet.'}
                  </p>
                </div>

                {myRole === 'Owner' && (
                  <button
                    onClick={handleDeleteWorkspace}
                    className="rounded-lg border border-rose-500/40 hover:bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 transition cursor-pointer"
                  >
                    Delete Workspace
                  </button>
                )}
              </div>

              {/* Workspace Analytics Cards */}
              {analytics && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
                  <h2 className="text-sm font-semibold text-white">Workspace Analytics</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <p className="text-[11px] text-slate-400">Projects</p>
                      <p className="text-xl font-bold text-white mt-0.5">{analytics.totalProjects}</p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <p className="text-[11px] text-slate-400">Total Tasks</p>
                      <p className="text-xl font-bold text-white mt-0.5">{analytics.totalTasks}</p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <p className="text-[11px] text-slate-400">Completed</p>
                      <p className="text-xl font-bold text-emerald-400 mt-0.5">{analytics.completedTasks}</p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <p className="text-[11px] text-slate-400">Pending</p>
                      <p className="text-xl font-bold text-amber-400 mt-0.5">{analytics.pendingTasks}</p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <p className="text-[11px] text-slate-400">Overdue</p>
                      <p className="text-xl font-bold text-rose-400 mt-0.5">{analytics.overdueTasks}</p>
                    </div>
                  </div>

                  {analytics.memberContributions.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs font-medium text-slate-400 mb-2">
                        Team Contributions (Completed / Assigned)
                      </p>
                      <div className="space-y-2">
                        {analytics.memberContributions.map((mc) => {
                          const pct =
                            mc.assignedTasks > 0
                              ? Math.round((mc.completedTasks / mc.assignedTasks) * 100)
                              : 0;
                          return (
                            <div key={mc._id} className="text-xs">
                              <div className="flex justify-between text-slate-300 mb-1">
                                <span>{mc.name}</span>
                                <span>
                                  {mc.completedTasks}/{mc.assignedTasks} ({pct}%)
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Projects Section */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    Projects ({projects.length})
                  </h2>
                </div>

                {canManageMembers && (
                  <form onSubmit={handleCreateProject} className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="New project name (e.g. ReCircle)"
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                    <select
                      value={projectPriority}
                      onChange={(e) => setProjectPriority(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                    <button
                      type="submit"
                      disabled={creatingProject}
                      className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white transition cursor-pointer"
                    >
                      {creatingProject ? 'Creating...' : '+ New Project'}
                    </button>
                  </form>
                )}

                {projects.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No projects in this workspace yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {projects.map((proj) => (
                      <Link
                        key={proj._id}
                        to={`/projects/${proj._id}`}
                        className="rounded-xl border border-slate-800 bg-slate-950/60 hover:border-indigo-500/60 p-4 transition block space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-sm text-white truncate">{proj.name}</p>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            {proj.priority}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 transition-all"
                            style={{ width: `${proj.progress || 0}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>
                            {proj.completedTasks || 0}/{proj.totalTasks || 0} tasks
                          </span>
                          <span className="text-indigo-400 font-medium">
                            {proj.progress || 0}% · Open Board →
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Invite Teammate (Owner & Admin only) */}
              {canManageMembers && (
                <form
                  onSubmit={handleInvite}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3"
                >
                  <h2 className="text-sm font-semibold text-white">Add Teammate by Email</h2>
                  <p className="text-xs text-slate-400">
                    The teammate must already have a registered DevCollab account.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="teammate@devcollab.dev"
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="Member">Member</option>
                      {myRole === 'Owner' && <option value="Admin">Admin</option>}
                    </select>
                    <button
                      type="submit"
                      disabled={inviting}
                      className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white transition cursor-pointer"
                    >
                      {inviting ? 'Adding...' : 'Add Member'}
                    </button>
                  </div>
                </form>
              )}

              {/* Members List */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                <h2 className="text-sm font-semibold text-white mb-4">
                  Team Members ({activeWorkspace.members.length})
                </h2>
                <div className="divide-y divide-slate-800">
                  {activeWorkspace.members.map((m) => {
                    const memberUser = m.user;
                    const isSelf = memberUser?._id === user?._id;
                    return (
                      <div
                        key={memberUser?._id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {memberUser?.name}{' '}
                            {isSelf && <span className="text-xs text-slate-400">(You)</span>}
                          </p>
                          <p className="text-xs text-slate-400 truncate">{memberUser?.email}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          {myRole === 'Owner' && m.role !== 'Owner' ? (
                            <select
                              value={m.role}
                              onChange={(e) => handleRoleChange(memberUser._id, e.target.value)}
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:outline-none"
                            >
                              <option value="Member">Member</option>
                              <option value="Admin">Admin</option>
                            </select>
                          ) : (
                            <span
                              className={`text-xs px-2.5 py-0.5 rounded-full border ${
                                ROLE_STYLES[m.role] || ROLE_STYLES.Member
                              }`}
                            >
                              {m.role}
                            </span>
                          )}

                          {m.role !== 'Owner' &&
                            (isSelf ||
                              myRole === 'Owner' ||
                              (myRole === 'Admin' && m.role === 'Member')) && (
                              <button
                                onClick={() => handleRemoveMember(memberUser._id)}
                                className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1 cursor-pointer"
                              >
                                {isSelf ? 'Leave' : 'Remove'}
                              </button>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
