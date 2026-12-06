import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { workspaceService } from '../services/workspaceService';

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/60 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-bold text-white">DevCollab</span>
          <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            Workspaces
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-white">{user?.name}</p>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-700 hover:border-slate-500 px-3.5 py-1.5 text-sm text-slate-200 transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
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
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex items-start justify-between gap-4">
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
                        className="py-3 flex items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">
                            {memberUser?.name}{' '}
                            {isSelf && <span className="text-xs text-slate-400">(You)</span>}
                          </p>
                          <p className="text-xs text-slate-400">{memberUser?.email}</p>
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
