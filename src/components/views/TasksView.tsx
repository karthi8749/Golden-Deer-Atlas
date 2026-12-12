import React, { useMemo, useState } from 'react';
import { CheckCircle2, CheckSquare, Circle, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { TaskStatus } from '../../types/workspace';

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'todo', label: 'To Research' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'waiting', label: 'Waiting / Follow-up' },
  { id: 'done', label: 'Completed' },
];

export const TasksView: React.FC = () => {
  const { data, addTask, updateTask, deleteTask, openProduct, notify } = useWorkspace();
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [filterProduct, setFilterProduct] = useState('all');

  const [title, setTitle] = useState('');
  const [productId, setProductId] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const list = useMemo(() => {
    return data.tasks.filter((t) => filterProduct === 'all' || t.productId === filterProduct);
  }, [data.tasks, filterProduct]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({
      title: title.trim(),
      description: '',
      status: 'todo',
      priority,
      productId: productId || undefined,
    });
    setTitle('');
    notify('Task added.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">Tasks &amp; Roadmap</h2>
          <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
            Keep next actions clear across products — pending tasks appear on your Dashboard.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="px-3 py-1.5 rounded-xl border"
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
            className="flex rounded-xl border p-0.5"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="px-2.5 py-1 rounded-lg cursor-pointer font-medium"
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
              className="px-2.5 py-1 rounded-lg cursor-pointer font-medium"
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
        onSubmit={handleAdd}
        className="rounded-2xl p-3 border flex flex-wrap gap-2 text-xs"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <input
          type="text"
          required
          placeholder="Add a research action or next step..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border bg-transparent"
          style={{ borderColor: 'var(--gd-border)' }}
        />
        <select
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
          value={priority}
          onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
          className="px-3 py-2 rounded-xl border bg-transparent"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <button
          type="submit"
          className="flex items-center gap-1 px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Task</span>
        </button>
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
            return (
              <div
                key={t.id}
                className="rounded-2xl p-3.5 border flex flex-wrap items-center justify-between gap-3 text-xs"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => updateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' })}
                    className="cursor-pointer shrink-0"
                  >
                    {t.status === 'done' ? (
                      <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--gd-success)' }} />
                    ) : (
                      <Circle className="w-5 h-5" style={{ color: 'var(--gd-muted)' }} />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className={`text-sm font-medium ${t.status === 'done' ? 'line-through opacity-60' : ''}`}>
                      {t.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                      {prod && (
                        <button
                          type="button"
                          onClick={() => openProduct(prod.id, 'categories')}
                          className="hover:underline cursor-pointer"
                        >
                          {prod.name}
                        </button>
                      )}
                      {t.priority && <span className="capitalize">{t.priority} priority</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={t.status}
                    onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}
                    className="px-2.5 py-1 rounded-lg border bg-transparent"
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
                    onClick={() => deleteTask(t.id)}
                    className="p-1.5 rounded-lg border hover:text-red-500 cursor-pointer"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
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
                className="rounded-2xl p-3 border space-y-2.5 text-xs"
                style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-center justify-between px-1 font-semibold">
                  <span>{col.label}</span>
                  <span style={{ color: 'var(--gd-muted)' }}>{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((t) => {
                    const prod = data.products.find((p) => p.id === t.productId);
                    return (
                      <div
                        key={t.id}
                        className="rounded-xl p-3 border space-y-2"
                        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                      >
                        <div className="font-medium">{t.title}</div>
                        <div className="flex items-center justify-between gap-1 text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                          <span>{prod?.name || 'General'}</span>
                          <select
                            value={t.status}
                            onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}
                            className="px-1.5 py-0.5 rounded border bg-transparent"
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
    </div>
  );
};
