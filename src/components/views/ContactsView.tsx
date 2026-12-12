import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ContactRole, CustomField, TradeContact } from '../../types/workspace';
import { createId } from '../../utils/id';
import { ConfirmModal } from '../common/ConfirmModal';

export const ContactsView: React.FC<{
  scopedProductId?: string;
  fixedRole?: 'supplier' | 'buyer';
}> = ({ scopedProductId, fixedRole }) => {
  const { data, addContact, updateContact, deleteContact, notify } = useWorkspace();
  const [roleFilter, setRoleFilter] = useState<'all' | ContactRole>(fixedRole || 'all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TradeContact | null>(null);
  const [deleting, setDeleting] = useState<TradeContact | null>(null);

  const [role, setRole] = useState<ContactRole>(fixedRole || 'supplier');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [country, setCountry] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [productId, setProductId] = useState(scopedProductId || '');
  const [customFields, setCustomFields] = useState<CustomField[]>([]);

  const effectiveRoleFilter = fixedRole || roleFilter;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.contacts.filter((c) => {
      if (scopedProductId && c.productId !== scopedProductId) return false;
      if (effectiveRoleFilter !== 'all' && c.role !== effectiveRoleFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q) ||
        (c.country || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    });
  }, [data.contacts, effectiveRoleFilter, scopedProductId, search]);

  const openEditor = (contact?: TradeContact) => {
    if (contact) {
      setEditing(contact);
      setRole(contact.role);
      setName(contact.name);
      setCompany(contact.company || '');
      setCountry(contact.country || '');
      setLocation(contact.location || '');
      setPhone(contact.phone || '');
      setEmail(contact.email || '');
      setWebsite(contact.website || '');
      setStatus(contact.status || '');
      setNotes(contact.notes);
      setPros(contact.pros || '');
      setCons(contact.cons || '');
      setProductId(contact.productId || '');
      setCustomFields(contact.customFields || []);
    } else {
      setEditing(null);
      setRole(fixedRole || 'supplier');
      setName('');
      setCompany('');
      setCountry('');
      setLocation('');
      setPhone('');
      setEmail('');
      setWebsite('');
      setStatus('');
      setNotes('');
      setPros('');
      setCons('');
      setProductId(scopedProductId || '');
      setCustomFields([]);
    }
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      role,
      name: name.trim(),
      company: company.trim() || undefined,
      country: country.trim() || undefined,
      location: location.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      website: website.trim() || undefined,
      status: status.trim() || undefined,
      notes: notes.trim(),
      pros: pros.trim() || undefined,
      cons: cons.trim() || undefined,
      productId: productId || undefined,
      customFields: customFields.filter((f) => f.label.trim() || f.value.trim()),
      linkedAssetIds: editing?.linkedAssetIds || [],
      linkedResourceIds: editing?.linkedResourceIds || [],
    };
    if (editing) {
      updateContact(editing.id, payload);
      notify(`Updated ${name.trim()}.`, 'success');
    } else {
      addContact(payload);
      notify(`Added ${name.trim()}.`, 'success');
    }
    setModalOpen(false);
  };

  const heading =
    fixedRole === 'supplier'
      ? 'Suppliers'
      : fixedRole === 'buyer'
        ? 'Buyers & Importers'
        : 'Suppliers & Buyers Directory';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">{heading}</h2>
          <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
            Track mills, factories, buyers, agents &amp; forwarders with custom quote fields and pros/cons.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {fixedRole ? fixedRole : 'Contact'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            placeholder="Search name, company, location, notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>
        {!fixedRole &&
          (['all', 'supplier', 'buyer', 'agent'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className="px-3 py-2 rounded-xl border capitalize cursor-pointer"
              style={{
                backgroundColor: roleFilter === r ? 'var(--gd-gold-soft)' : 'var(--gd-card)',
                borderColor: roleFilter === r ? 'var(--gd-gold)' : 'var(--gd-border)',
                color: roleFilter === r ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
              }}
            >
              {r === 'all' ? 'All' : `${r}s`}
            </button>
          ))}
      </div>

      {list.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Users className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No contacts saved yet</div>
          <p style={{ color: 'var(--gd-muted)' }}>
            Only contact name is required — add MOQ, quoted price, location, or any custom field you need.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((c) => {
            const prod = data.products.find((p) => p.id === c.productId);
            return (
              <div
                key={c.id}
                className="rounded-2xl p-4 sm:p-5 border space-y-3 text-xs"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-md font-medium capitalize"
                        style={{ backgroundColor: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' }}
                      >
                        {c.role}
                      </span>
                      {c.status && (
                        <span
                          className="px-2 py-0.5 rounded-md font-medium"
                          style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                        >
                          {c.status}
                        </span>
                      )}
                      {prod && <span style={{ color: 'var(--gd-muted)' }}>· {prod.name}</span>}
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold mt-1">{c.name}</h3>
                    {(c.company || c.location || c.country) && (
                      <div style={{ color: 'var(--gd-muted)' }}>
                        {[c.company, c.location, c.country].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEditor(c)}
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(c)}
                      className="p-1.5 rounded-lg border cursor-pointer hover:text-red-500"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {c.notes && <p className="leading-relaxed whitespace-pre-line">{c.notes}</p>}

                {(c.pros || c.cons) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {c.pros && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                        <strong className="text-emerald-600">Pros:</strong> {c.pros}
                      </div>
                    )}
                    {c.cons && (
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                        <strong className="text-rose-600">Cons:</strong> {c.cons}
                      </div>
                    )}
                  </div>
                )}

                {c.customFields.length > 0 && (
                  <div
                    className="rounded-xl border divide-y overflow-hidden"
                    style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                  >
                    {c.customFields.map((cf) => (
                      <div key={cf.id} className="px-3 py-1.5 flex justify-between">
                        <span style={{ color: 'var(--gd-muted)' }}>{cf.label}</span>
                        <span className="font-semibold">{cf.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Editor */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
          <div
            className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--gd-border)' }}>
              <h3 className="text-sm sm:text-base font-semibold">
                {editing ? `Edit ${editing.name}` : 'Add Supplier / Buyer'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="font-medium">Name / Label *</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pollachi Coir Mill B"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Role</span>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as ContactRole)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <option value="supplier">Supplier</option>
                    <option value="buyer">Buyer / Importer</option>
                    <option value="agent">CHA / Freight Agent</option>
                    <option value="custom">Other</option>
                  </select>
                </label>
                <input
                  type="text"
                  placeholder="Company name (optional)"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="text"
                  placeholder="Status (e.g. Shortlisted, Contacted)"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="text"
                  placeholder="City / Hub (e.g. Pollachi)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="text"
                  placeholder="Country (e.g. India, Netherlands)"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="text"
                  placeholder="Phone / WhatsApp (optional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </div>

              {!scopedProductId && (
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  <option value="">General / All Products</option>
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}

              <textarea
                rows={3}
                placeholder="Notes, capacity, sample observations..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Pros (optional)"
                  value={pros}
                  onChange={(e) => setPros(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="text"
                  placeholder="Cons / Risks (optional)"
                  value={cons}
                  onChange={(e) => setCons(e.target.value)}
                  className="px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </div>

              {/* Custom fields */}
              <div className="rounded-xl p-3 border space-y-2" style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Custom Fields (MOQ, Price, Terms...)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields([...customFields, { id: createId('cf'), label: '', value: '', type: 'text' }])
                    }
                    className="px-2 py-1 rounded-lg font-medium cursor-pointer"
                    style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                  >
                    + Add Field
                  </button>
                </div>
                {customFields.map((cf) => (
                  <div key={cf.id} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Label"
                      value={cf.label}
                      onChange={(e) =>
                        setCustomFields(customFields.map((x) => (x.id === cf.id ? { ...x, label: e.target.value } : x)))
                      }
                      className="flex-1 px-2.5 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={cf.value}
                      onChange={(e) =>
                        setCustomFields(customFields.map((x) => (x.id === cf.id ? { ...x, value: e.target.value } : x)))
                      }
                      className="flex-1 px-2.5 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                    />
                    <button
                      type="button"
                      onClick={() => setCustomFields(customFields.filter((x) => x.id !== cf.id))}
                      className="p-1.5 text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Contact?"
        message={`Remove "${deleting?.name}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteContact(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
};
