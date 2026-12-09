import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import { workspaceService } from '../services/workspaceService';
import { useSocket } from '../context/SocketContext';
import TaskDetailModal from '../components/TaskDetailModal';
import NotificationBell from '../components/NotificationBell';

const COLUMNS = ['To Do', 'In Progress', 'In Review', 'Done'];

const PRIORITY_BADGE = {
  High: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export default function ProjectBoardPage() {
  const { projectId } = useParams();
  const { socket } = useSocket();

  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick create task state
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [creating, setCreating] = useState(false);

  // Drag & modal state
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);

  // Activity log drawer state
  const [showActivities, setShowActivities] = useState(false);
  const [activities, setActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  useEffect(() => {
    const loadBoard = async () => {
      try {
        const [projData, tasksData, wsData] = await Promise.all([
          projectService.getById(projectId),
          taskService.getByProject(projectId),
          workspaceService.getAll(),
        ]);
        setProject(projData.project);
        setTasks(tasksData.tasks);

        const ws = wsData.workspaces.find((w) => w._id === projData.project.workspaceId);
        setMembers(ws?.members || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load project board');
      } finally {
        setLoading(false);
      }
    };
    loadBoard();
  }, [projectId]);

  // Real-time Kanban synchronization via Socket.IO
  useEffect(() => {
    if (!socket || !projectId) return;

    socket.emit('join_project', projectId);

    const onCreated = ({ task }) => {
      setTasks((prev) => (prev.some((t) => t._id === task._id) ? prev : [...prev, task]));
    };

    const onUpdated = ({ task }) => {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
    };

    const onDeleted = ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
    };

    socket.on('task:created', onCreated);
    socket.on('task:updated', onUpdated);
    socket.on('task:moved', onUpdated);
    socket.on('task:deleted', onDeleted);

    return () => {
      socket.emit('leave_project', projectId);
      socket.off('task:created', onCreated);
      socket.off('task:updated', onUpdated);
      socket.off('task:moved', onUpdated);
      socket.off('task:deleted', onDeleted);
    };
  }, [socket, projectId]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError('');
    setCreating(true);
    try {
      const data = await taskService.create(projectId, {
        title,
        priority,
        assignedTo: assignedTo || null,
        dueDate: dueDate || null,
      });
      setTasks((prev) =>
        prev.some((t) => t._id === data.task._id) ? prev : [...prev, data.task]
      );
      setTitle('');
      setPriority('Medium');
      setAssignedTo('');
      setDueDate('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  // Drag-and-drop with Optimistic UI update
  const handleDrop = async (targetStatus) => {
    setDragOverCol(null);
    if (!draggedTaskId) return;

    const dragged = tasks.find((t) => t._id === draggedTaskId);
    setDraggedTaskId(null);
    if (!dragged || dragged.status === targetStatus) return;

    const previousTasks = tasks;
    const newOrder = tasks.filter((t) => t.status === targetStatus).length;

    // 1. Update UI immediately
    setTasks((prev) =>
      prev.map((t) =>
        t._id === dragged._id ? { ...t, status: targetStatus, order: newOrder } : t
      )
    );

    // 2. Sync with backend; roll back on error
    try {
      const data = await taskService.move(dragged._id, targetStatus, newOrder);
      setTasks((prev) => prev.map((t) => (t._id === data.task._id ? data.task : t)));
    } catch (err) {
      setTasks(previousTasks);
      setError(err.response?.data?.message || 'Failed to move task');
    }
  };

  const handleSaveTask = async (taskId, updates) => {
    const data = await taskService.update(taskId, updates);
    setTasks((prev) => prev.map((t) => (t._id === data.task._id ? data.task : t)));
  };

  const handleDeleteTask = async (taskId) => {
    await taskService.delete(taskId);
    setTasks((prev) => prev.filter((t) => t._id !== taskId));
    setSelectedTask(null);
  };

  const toggleActivities = async () => {
    const next = !showActivities;
    setShowActivities(next);
    if (next) {
      setLoadingActivities(true);
      try {
        const data = await projectService.getActivities(projectId);
        setActivities(data.activities);
      } finally {
        setLoadingActivities(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        Loading Kanban board...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/60 px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard"
            className="rounded-lg border border-slate-700 hover:border-slate-500 px-2.5 sm:px-3 py-1.5 text-xs text-slate-300 shrink-0"
          >
            ← Back
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-white truncate">{project?.name}</h1>
            <p className="text-xs text-slate-400 truncate hidden sm:block">
              {project?.description || 'Drag and drop tasks across columns'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-xs text-slate-400 hidden sm:inline">
            {tasks.filter((t) => t.status === 'Done').length} / {tasks.length} tasks done
          </span>
          <button
            onClick={toggleActivities}
            className="rounded-lg border border-slate-700 hover:border-slate-500 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm text-slate-200 transition cursor-pointer"
          >
            {showActivities ? 'Hide Activity' : 'Activity'}
          </button>
          <NotificationBell />
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-4 sm:space-y-6 flex-1">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}

        {showActivities && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Recent Project Activity
            </h2>
            {loadingActivities ? (
              <p className="text-xs text-slate-400">Loading activity...</p>
            ) : activities.length === 0 ? (
              <p className="text-xs text-slate-500">No activity recorded yet.</p>
            ) : (
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-800">
                {activities.map((a) => (
                  <div key={a._id} className="py-2 flex items-center justify-between text-xs gap-4">
                    <span className="text-slate-200">{a.description}</span>
                    <span className="text-slate-500 shrink-0">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quick Create Task Bar */}
        <form
          onSubmit={handleCreateTask}
          className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 flex flex-col md:flex-row gap-3"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New task title (e.g. Implement Login API)..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none"
          >
            <option value="Low">Low Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="High">High Priority</option>
          </select>
          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none"
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.user._id} value={m.user._id}>
                {m.user.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            title="Due Date (optional)"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white [color-scheme:dark] focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition cursor-pointer"
          >
            {creating ? 'Adding...' : '+ Add Task'}
          </button>
        </form>

        {/* 4-Column Kanban Board */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col);
            const isOver = dragOverCol === col;

            return (
              <div
                key={col}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={() => handleDrop(col)}
                className={`rounded-2xl border p-4 min-h-[220px] lg:min-h-[420px] flex flex-col transition ${
                  isOver
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-white">{col}</h2>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {colTasks.map((task) => (
                    <div
                      key={task._id}
                      draggable
                      onDragStart={() => setDraggedTaskId(task._id)}
                      onClick={() => setSelectedTask(task)}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 hover:border-indigo-500/60 cursor-grab active:cursor-grabbing transition space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-white leading-snug">
                          {task.title}
                        </p>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${
                            PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.Medium
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                        <span>
                          {task.assignedTo ? `Assigned: ${task.assignedTo.name}` : 'Unassigned'}
                        </span>
                        <div className="flex items-center gap-2">
                          {task.dueDate && (
                            <span
                              className={
                                task.status !== 'Done' &&
                                new Date(task.dueDate) < new Date(new Date().toDateString())
                                  ? 'text-rose-400 font-medium'
                                  : 'text-slate-400'
                              }
                            >
                              {new Date(task.dueDate).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          )}
                          {task.subtasks?.length > 0 && (
                            <span>
                              {task.subtasks.filter((s) => s.completed).length}/
                              {task.subtasks.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          members={members}
          onClose={() => setSelectedTask(null)}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
        />
      )}
    </div>
  );
}
