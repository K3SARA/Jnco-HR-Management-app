import { useState } from 'react';
import { LayoutGrid, List, Plus, X } from 'lucide-react';
import { Employee, ProjectTask, TaskPriority, TaskStatus } from '../types';
import { getInitials } from '../utils/formatters';

interface TasksViewProps {
  employees: Employee[];
  tasks: ProjectTask[];
  globalSearch: string;
  onAddTask: (task: Omit<ProjectTask, 'id'>) => void;
  onMoveTaskStatus: (taskId: string, status: TaskStatus) => void;
}

const COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Done'];

export function TasksView({
  employees,
  tasks,
  globalSearch,
  onAddTask,
  onMoveTaskStatus,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [assigneeId, setAssigneeId] = useState(employees[0]?.id ?? '');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [dueDate, setDueDate] = useState('2026-12-18');
  const [description, setDescription] = useState('');

  const employeeById = new Map(employees.map((e) => [e.id, e]));
  const query = globalSearch.trim().toLowerCase();
  const filtered = tasks.filter(
    (t) =>
      !query ||
      t.title.toLowerCase().includes(query) ||
      t.project.toLowerCase().includes(query) ||
      (employeeById.get(t.assigneeId)?.name.toLowerCase().includes(query) ?? false)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title: title.trim(),
      project: project.trim() || 'General',
      assigneeId,
      priority,
      status: 'To Do',
      dueDate,
      description: description.trim(),
    });
    setTitle('');
    setProject('');
    setDescription('');
    setModalOpen(false);
  };

  const priorityBadge = (p: TaskPriority) => {
    if (p === 'High') return 'badge-dark';
    if (p === 'Medium') return 'badge-navy';
    return 'badge-outline';
  };

  return (
    <>
      <div className="toolbar">
        <div className="filter-group">
          <span className="badge badge-navy">{filtered.length} Total Tasks</span>
          <span className="badge badge-outline">
            {filtered.filter((t) => t.status === 'Done').length} Completed
          </span>
        </div>

        <div className="filter-group">
          <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '9px', overflow: 'hidden' }}>
            <button
              type="button"
              className={`btn-sm ${viewMode === 'board' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 0, border: 'none' }}
              onClick={() => setViewMode('board')}
              aria-label="Kanban board view"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              className={`btn-sm ${viewMode === 'list' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 0, border: 'none' }}
              onClick={() => setViewMode('list')}
              aria-label="List view"
            >
              <List size={15} />
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} />
            New Task
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="panel">
          <div
            className="panel-body"
            style={{
              padding: '44px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '15px', fontWeight: 600 }}>
              {tasks.length === 0 ? 'No tasks yet' : 'No matching tasks found'}
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', maxWidth: '360px' }}>
              {tasks.length === 0
                ? 'Create a task to track team deliverables and project progress.'
                : 'Try adjusting your search filter or create a new task.'}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: '6px' }}
              onClick={() => setModalOpen(true)}
            >
              <Plus size={15} /> New Task
            </button>
          </div>
        </section>
      ) : viewMode === 'board' ? (
        <div className="kanban-grid">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="kanban-col">
                <div className="kanban-col-header">
                  <span>{col}</span>
                  <span className="badge badge-muted mono">{colTasks.length}</span>
                </div>
                {colTasks.map((task) => {
                  const owner = employeeById.get(task.assigneeId);
                  return (
                    <article key={task.id} className="task-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span className={`badge ${priorityBadge(task.priority)}`}>{task.priority}</span>
                        <span className="mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {task.dueDate}
                        </span>
                      </div>
                      <div className="task-title">{task.title}</div>
                      <div className="task-project">{task.project}</div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingTop: '8px',
                          borderTop: '1px solid var(--border-color)',
                          gap: '8px',
                        }}
                      >
                        <div className="person-cell" style={{ gap: '7px' }}>
                          <div className="avatar" style={{ width: '26px', height: '26px', fontSize: '10px' }}>
                            {owner ? getInitials(owner.name) : 'JN'}
                          </div>
                          <span style={{ fontSize: '12px', fontWeight: 500 }}>
                            {owner?.name.split(' ')[0] ?? 'Team'}
                          </span>
                        </div>

                        <select
                          className="select-control"
                          style={{ height: '28px', fontSize: '11.5px', padding: '0 6px' }}
                          value={task.status}
                          onChange={(e) => onMoveTaskStatus(task.id, e.target.value as TaskStatus)}
                          aria-label={`Change status for ${task.title}`}
                        >
                          {COLUMNS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Assignee</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((task) => {
                  const owner = employeeById.get(task.assigneeId);
                  return (
                    <tr key={task.id}>
                      <td style={{ fontWeight: 600 }}>{task.title}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{task.project}</td>
                      <td>{owner?.name ?? 'Unassigned'}</td>
                      <td>
                        <span className={`badge ${priorityBadge(task.priority)}`}>{task.priority}</span>
                      </td>
                      <td className="mono" style={{ fontSize: '12.5px' }}>{task.dueDate}</td>
                      <td>
                        <select
                          className="select-control"
                          style={{ height: '32px', fontSize: '12.5px' }}
                          value={task.status}
                          onChange={(e) => onMoveTaskStatus(task.id, e.target.value as TaskStatus)}
                        >
                          {COLUMNS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Management Task</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-field">
                  <label>Task Title *</label>
                  <input
                    className="input-control"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter task title"
                  />
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Project</label>
                    <input
                      className="input-control"
                      value={project}
                      onChange={(e) => setProject(e.target.value)}
                      placeholder="Project name (optional)"
                    />
                  </div>
                  <div className="form-field">
                    <label>Assignee</label>
                    <select
                      className="select-control"
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                    >
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Priority</label>
                    <select
                      className="select-control"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Due Date</label>
                    <input
                      type="date"
                      className="input-control"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label>Notes</label>
                  <textarea
                    className="textarea-control"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Deliverable acceptance criteria..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
