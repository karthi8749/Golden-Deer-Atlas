import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, CheckSquare, Circle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ResearchTask, TaskStatus } from '../../types/workspace';
import { ConfirmModal } from '../common/ConfirmModal';

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'todo', label: 'To Research' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'waiting', label: 'Waiting / Follow-up' },
  { id: 'done', label: 'Completed' },
];

function getPriorityStyle(priority?: 'low' | 'medium' | 'high'): React.CSSProperties {
  if (priority === 'high') {
    return { backgroundColor: 'rgba(185,28,28,0.12)', color: 'var(--gd-danger)' };
  }
  if (priority === 'medium') {
    return { backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' };
  }
  return { backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' };
}

function formatDueDate(dueDate?: string): string {
  if (!dueDate) return '';
  const parsed = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dueDate;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const TasksView: React.FC = () => {
  const { data, addTask, updateTask, deleteTask, openProduct, notify } = useWorkspace();
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [filterProduct, setFilterProduct] = useState('all');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [productId, setProductId] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const [editingTask, setEditingTask] = useState<ResearchTask | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStatus, setEditStatus] = useState<TaskStatus>('todo');
  const [editPriority, setEditPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [editDueDate, setEditDueDate] = useState('');
  const [editProductId, setEditProductId] = useState('');
  const [deletingTask, setDeletingTask] = useState<ResearchTask | null>(null);

  useEffect(() => {
    if (!editingTask) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingTask(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingTask]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const list = useMemo(() => {
    return data.tasks.filter((t) => filterProduct === 'all' || t.productId === filterProduct);
  }, [data.tasks, filterProduct]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({
      title: title.trim(),
      description: description.trim(),
      status: 'todo',
      priority,
      dueDate: dueDate || undefined,
      productId: productId || undefined,
    });
    setTitle('');
    setDescription('');
    setDueDate('');
    notify('Task added.', 'success');
  };

  const openEditModal = (t: ResearchTask) => {
    setEditingTask(t);
    setEditTitle(t.title);
    setEditDesc(t.description || '');
    setEditStatus(t.status);
    setEditPriority(t.priority || 'medium');
    setEditDueDate(t.dueDate || '');
    setEditProductId(t.productId || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    updateTask(editingTask.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      status: editStatus,
      priority: editPriority,
      dueDate: editDueDate || undefined,
      productId: editProductId || undefined,
    });
    notify('Task updated.', 'success');
    setEditingTask(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">Tasks &amp; Roadmap</h2>

        <div className="flex items-center gap-2 text-xs">
          <select
            aria-label="Filter tasks by product"
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="px-3 py-2 rounded-xl border"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <option value="all">All Products</option>
            {data.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div
            data-tour="tsk-view"
            className="flex rounded-xl border p-0.5"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="px-3.5 py-1.5 min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer font-medium"
              style={{
                backgroundColor: viewMode === 'list' ? 'var(--gd-gold-soft)' : 'transparent',
                color: viewMode === 'list' ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
              }}
            >
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className="px-3.5 py-1.5 min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer font-medium"
              style={{
                backgroundColor: viewMode === 'board' ? 'var(--gd-gold-soft)' : 'transparent',
                color: viewMode === 'board' ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
              }}
            >
              Board
            </button>
          </div>
        </div>
      </div>

      {/* Quick Add Task Bar */}
      <form
        data-tour="tsk-form"
        onSubmit={handleAdd}
        className="rounded-2xl p-3 border space-y-2 text-xs"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            required
            aria-label="Task title"
            placeholder="Add a research action or next step..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border bg-transparent"
            style={{ borderColor: 'var(--gd-border)' }}
          />
          <select
            aria-label="Task product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="px-3 py-2 rounded-xl border bg-transparent"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            <option value="">General</option>
            {data.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Task priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
            className="px-3 py-2 rounded-xl border bg-transparent"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          <input
            type="date"
            aria-label="Task due date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 rounded-xl border bg-transparent"
            style={{ borderColor: 'var(--gd-border)' }}
          />
          <button
            type="submit"
            className="flex items-center gap-1 px-4 py-2 min-h-[40px] rounded-xl font-semibold cursor-pointer shrink-0"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
        <input
          type="text"
          aria-label="Task notes or description"
          placeholder="Optional details / notes (e.g. ask mill for 5kg sample quote)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border bg-transparent"
          style={{ borderColor: 'var(--gd-border)' }}
        />
      </form>

      {list.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <CheckSquare className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No tasks yet</div>
          <p style={{ color: 'var(--gd-muted)' }}>Add follow-ups, mill calls, document checks, or sample requests above.</p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-2">
          {list.map((t) => {
            const prod = data.products.find((p) => p.id === t.productId);
            const isOverdue = Boolean(t.dueDate && t.status !== 'done' && t.dueDate < todayIso);

            return (
              <div
                key={t.id}
                className="rounded-2xl p-3.5 border flex flex-wrap items-start justify-between gap-3 text-xs"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => updateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' })}
                    aria-label={t.status === 'done' ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`}
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center cursor-pointer shrink-0 -ml-1"
                  >
                    {t.status === 'done' ? (
                      <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--gd-success)' }} />
                    ) : (
                      <Circle className="w-5 h-5" style={{ color: 'var(--gd-muted)' }} />
                    )}
                  </button>
                  <div className="min-w-0 flex-1 space-y-1 pt-1">
                    <div className={`text-sm font-medium break-words ${t.status === 'done' ? 'line-through opacity-60' : ''}`}>
                      {t.title}
                    </div>
                    {t.description && (
                      <p className="text-xs whitespace-pre-line leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
                        {t.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                      {prod && (
                        <button
                          type="button"
                          onClick={() => openProduct(prod.id, 'categories')}
                          className="hover:underline cursor-pointer font-medium"
                          style={{ color: 'var(--gd-gold-strong)' }}
                        >
                          {prod.name}
                        </button>
                      )}
                      {t.priority && (
                        <span
                          className="px-2 py-0.5 rounded-md font-medium capitalize"
                          style={getPriorityStyle(t.priority)}
                        >
                          {t.priority}
                        </span>
                      )}
                      {t.dueDate && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md"
                          style={{
                            backgroundColor: isOverdue ? 'rgba(185,28,28,0.12)' : 'var(--gd-subtle)',
                            color: isOverdue ? 'var(--gd-danger)' : 'var(--gd-muted)',
                          }}
                        >
                          <Calendar className="w-3 h-3" />
                          <span>{formatDueDate(t.dueDate)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    aria-label={`Status for ${t.title}`}
                    value={t.status}
                    onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}
                    className="px-2.5 py-2 rounded-lg border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => openEditModal(t)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--gd-border)' }}
                    title="Edit task"
                    aria-label={`Edit ${t.title}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTask(t)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border hover:text-red-500 cursor-pointer"
                    style={{ borderColor: 'var(--gd-border)' }}
                    title="Delete task"
                    aria-label={`Delete ${t.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {COLUMNS.map((col) => {
            const items = list.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="rounded-2xl p-3 border space-y-2.5 text-xs min-w-0"
                style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-center justify-between px-1 font-semibold">
                  <span>{col.label}</span>
                  <span style={{ color: 'var(--gd-muted)' }}>{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((t) => {
                    const prod = data.products.find((p) => p.id === t.productId);
                    const isOverdue = Boolean(t.dueDate && t.status !== 'done' && t.dueDate < todayIso);

                    return (
                      <div
                        key={t.id}
                        className="rounded-xl p-3 border space-y-2 min-w-0"
                        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className={`font-medium break-words min-w-0 ${t.status === 'done' ? 'line-through opacity-60' : ''}`}>
                            {t.title}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(t)}
                              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                              style={{ borderColor: 'var(--gd-border)' }}
                              title="Edit task"
                              aria-label={`Edit ${t.title}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTask(t)}
                              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg border hover:text-red-500 cursor-pointer"
                              style={{ borderColor: 'var(--gd-border)' }}
                              title="Delete task"
                              aria-label={`Delete ${t.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {t.description && (
                          <p className="text-[11px] line-clamp-3 whitespace-pre-line" style={{ color: 'var(--gd-muted)' }}>
                            {t.description}
                          </p>
                        )}

                        {(t.priority || t.dueDate) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {t.priority && (
                              <span
                                className="px-2 py-0.5 rounded-md font-medium capitalize"
                                style={getPriorityStyle(t.priority)}
                              >
                                {t.priority}
                              </span>
                            )}
                            {t.dueDate && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md"
                                style={{
                                  backgroundColor: isOverdue ? 'rgba(185,28,28,0.12)' : 'var(--gd-subtle)',
                                  color: isOverdue ? 'var(--gd-danger)' : 'var(--gd-muted)',
                                }}
                              >
                                <Calendar className="w-3 h-3" />
                                <span>{formatDueDate(t.dueDate)}</span>
                              </span>
                            )}
                          </div>
                        )}

                        <div
                          className="flex items-center justify-between gap-2 text-[11px] min-w-0 pt-1 border-t"
                          style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                        >
                          {prod ? (
                            <button
                              type="button"
                              onClick={() => openProduct(prod.id, 'categories')}
                              className="min-w-0 flex-1 truncate text-left hover:underline cursor-pointer"
                              style={{ color: 'var(--gd-gold-strong)' }}
                            >
                              {prod.name}
                            </button>
                          ) : (
                            <span className="min-w-0 flex-1 truncate">General</span>
                          )}
                          <select
                            aria-label={`Status for ${t.title}`}
                            value={t.status}
                            onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}
                            className="px-1.5 py-1 rounded border bg-transparent shrink-0 max-w-[130px]"
                            style={{ borderColor: 'var(--gd-border)' }}
                          >
                            {COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Task Edit Modal */}
      {editingTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit task: ${editingTask.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setEditingTask(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <h3 className="text-sm sm:text-base font-semibold">Edit Task</h3>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                aria-label="Close edit task dialog"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-3 overflow-y-auto text-xs">
              <label className="space-y-1 block">
                <span className="font-medium">Task Title *</span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>

              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Notes / Description</span>
                <textarea
                  rows={3}
                  placeholder="Add details, links, or next steps..."
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Status</span>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Priority</span>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as 'low' | 'medium' | 'high')}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Due Date</span>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Product</span>
                  <select
                    value={editProductId}
                    onChange={(e) => setEditProductId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <option value="">General</option>
                    {data.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-4 py-2 min-h-[44px] rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[44px] rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingTask)}
        title="Delete Task?"
        message={`Remove "${deletingTask?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeletingTask(null)}
        onConfirm={() => {
          if (deletingTask) {
            deleteTask(deletingTask.id);
            notify('Task deleted.', 'info');
          }
          setDeletingTask(null);
        }}
      />
    </div>
  );
};
