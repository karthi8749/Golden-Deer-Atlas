import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ContactRole, CustomField, TradeContact } from '../../types/workspace';
import { createId } from '../../utils/id';
import { ConfirmModal } from '../common/ConfirmModal';

function safeHttpUrl(url?: string): string | null {
  const trimmed = (url || '').trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function safeTelHref(phone?: string): string | null {
  const cleaned = (phone || '').trim().replace(/[^\d+]/g, '');
  return cleaned.length >= 3 ? `tel:${cleaned}` : null;
}

function safeMailHref(email?: string): string | null {
  const trimmed = (email || '').trim();
  return trimmed && trimmed.includes('@') && !/[\s<>"]/g.test(trimmed)
    ? `mailto:${trimmed}`
    : null;
}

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

  const isDark = data.settings.theme === 'dark';
  const effectiveRoleFilter = fixedRole || roleFilter;

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.contacts.filter((c) => {
      if (scopedProductId && c.productId !== scopedProductId) return false;
      if (effectiveRoleFilter !== 'all' && c.role !== effectiveRoleFilter) return false;
      if (!q) return true;
      const cf = c.customFields.map((f) => `${f.label} ${f.value}`).join(' ');
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q) ||
        (c.country || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.website || '').toLowerCase().includes(q) ||
        (c.status || '').toLowerCase().includes(q) ||
        (c.pros || '').toLowerCase().includes(q) ||
        (c.cons || '').toLowerCase().includes(q) ||
        cf.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    });
  }, [data.contacts, effectiveRoleFilter, scopedProductId, search]);

  const openEditor = (contact?: TradeContact) => {
    if (contact) {
      setEditing(contact);
      setRole(fixedRole || contact.role);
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
      setProductId(scopedProductId || contact.productId || '');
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

    const rawWeb = website.trim();
    let cleanWebsite: string | undefined;
    if (rawWeb) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(rawWeb) && !/^https?:\/\//i.test(rawWeb)) {
        notify('Website URL must start with http:// or https://.', 'error');
        return;
      }
      cleanWebsite = /^https?:\/\//i.test(rawWeb) ? rawWeb : `https://${rawWeb}`;
    }

    const payload = {
      role: fixedRole || role,
      name: name.trim(),
      company: company.trim() || undefined,
      country: country.trim() || undefined,
      location: location.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      website: cleanWebsite,
      status: status.trim() || undefined,
      notes: notes.trim(),
      pros: pros.trim() || undefined,
      cons: cons.trim() || undefined,
      productId: (scopedProductId || productId) || undefined,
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

  const addButtonLabel =
    fixedRole === 'supplier'
      ? 'Add Supplier'
      : fixedRole === 'buyer'
        ? 'Add Buyer'
        : 'Add Contact';

  const modalCreateHeading =
    fixedRole === 'supplier'
      ? 'Add Supplier'
      : fixedRole === 'buyer'
        ? 'Add Buyer'
        : 'Add Supplier / Buyer';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">{heading}</h2>
        <button
          type="button"
          data-tour="cnt-add"
          onClick={() => openEditor()}
          className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{addButtonLabel}</span>
        </button>
      </div>

      {/* Filters */}
      <div data-tour="cnt-search" className="flex flex-wrap items-center gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            aria-label="Search contacts by name, company, phone, email, website, location, or notes"
            placeholder="Search name, company, phone, email, website..."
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
              className="px-3 py-2 min-h-[40px] rounded-xl border capitalize cursor-pointer"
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
            const telHref = safeTelHref(c.phone);
            const mailHref = safeMailHref(c.email);
            const safeWebUrl = safeHttpUrl(c.website);

            return (
              <div
                key={c.id}
                className="rounded-2xl p-4 sm:p-5 border space-y-3 text-xs"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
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
                    <h3 className="text-sm sm:text-base font-semibold mt-1 break-words">{c.name}</h3>
                    {(c.company || c.location || c.country) && (
                      <div style={{ color: 'var(--gd-muted)' }}>
                        {[c.company, c.location, c.country].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditor(c)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                      title="Edit contact"
                      aria-label={`Edit ${c.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(c)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer hover:text-red-500"
                      style={{ borderColor: 'var(--gd-border)' }}
                      title="Delete contact"
                      aria-label={`Delete ${c.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {(c.phone || c.email || c.website) && (
                  <div className="flex flex-wrap gap-1.5">
                    {c.phone &&
                      (telHref ? (
                        <a
                          href={telHref}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border hover:underline"
                          style={{
                            backgroundColor: 'var(--gd-subtle)',
                            borderColor: 'var(--gd-border)',
                            color: 'var(--gd-text)',
                          }}
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span>{c.phone}</span>
                        </a>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
                          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span>{c.phone}</span>
                        </span>
                      ))}
                    {c.email &&
                      (mailHref ? (
                        <a
                          href={mailHref}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border hover:underline max-w-full"
                          style={{
                            backgroundColor: 'var(--gd-subtle)',
                            borderColor: 'var(--gd-border)',
                            color: 'var(--gd-text)',
                          }}
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span className="truncate">{c.email}</span>
                        </a>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border max-w-full"
                          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span className="truncate">{c.email}</span>
                        </span>
                      ))}
                    {c.website &&
                      (safeWebUrl ? (
                        <a
                          href={safeWebUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border hover:underline max-w-full"
                          style={{
                            backgroundColor: 'var(--gd-subtle)',
                            borderColor: 'var(--gd-border)',
                            color: 'var(--gd-gold-strong)',
                          }}
                        >
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {safeWebUrl.replace(/^https?:\/\/(www\.)?/i, '')}
                          </span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                        </a>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border max-w-full"
                          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                        >
                          <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span className="truncate">{c.website}</span>
                        </span>
                      ))}
                  </div>
                )}

                {c.notes && <p className="leading-relaxed whitespace-pre-line">{c.notes}</p>}

                {(c.pros || c.cons) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {c.pros && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                        <strong style={{ color: isDark ? '#34D399' : '#047857' }}>Pros:</strong>{' '}
                        {c.pros}
                      </div>
                    )}
                    {c.cons && (
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
                        <strong style={{ color: isDark ? '#F87171' : '#BE123C' }}>Cons:</strong>{' '}
                        {c.cons}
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
                      <div key={cf.id} className="px-3 py-1.5 flex justify-between gap-2 min-w-0">
                        <span className="min-w-0 break-words" style={{ color: 'var(--gd-muted)' }}>
                          {cf.label}
                        </span>
                        <span className="font-semibold min-w-0 break-words text-right">{cf.value}</span>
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Edit ${editing.name}` : modalCreateHeading}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <h3 className="text-sm sm:text-base font-semibold truncate">
                {editing ? `Edit ${editing.name}` : modalCreateHeading}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close contact dialog"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
              >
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
                    autoFocus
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
                    value={fixedRole || role}
                    disabled={Boolean(fixedRole)}
                    onChange={(e) => setRole(e.target.value as ContactRole)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent disabled:opacity-70"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <option value="supplier">Supplier</option>
                    <option value="buyer">Buyer / Importer</option>
                    <option value="agent">CHA / Freight Agent</option>
                    <option value="custom">Other</option>
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Company</span>
                  <input
                    type="text"
                    placeholder="Company name (optional)"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Status</span>
                  <input
                    type="text"
                    placeholder="e.g. Shortlisted, Contacted"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>City / Hub</span>
                  <input
                    type="text"
                    placeholder="e.g. Pollachi"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Country</span>
                  <input
                    type="text"
                    placeholder="e.g. India, Netherlands"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Phone / WhatsApp</span>
                  <input
                    type="tel"
                    placeholder="Phone / WhatsApp (optional)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Email</span>
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block sm:col-span-2">
                  <span style={{ color: 'var(--gd-muted)' }}>Website</span>
                  <input
                    type="text"
                    inputMode="url"
                    placeholder="https://company.com (optional)"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
              </div>

              {!scopedProductId && (
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Product</span>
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
                </label>
              )}

              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Notes &amp; Observations</span>
                <textarea
                  rows={3}
                  placeholder="Notes, capacity, sample observations..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Pros</span>
                  <input
                    type="text"
                    placeholder="Pros (optional)"
                    value={pros}
                    onChange={(e) => setPros(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Cons / Risks</span>
                  <input
                    type="text"
                    placeholder="Cons / Risks (optional)"
                    value={cons}
                    onChange={(e) => setCons(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
              </div>

              {/* Custom fields */}
              <div
                className="rounded-xl p-3 border space-y-2"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">Custom Fields (MOQ, Price, Terms...)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields([
                        ...customFields,
                        { id: createId('cf'), label: '', value: '', type: 'text' },
                      ])
                    }
                    className="px-2.5 py-1.5 min-h-[36px] rounded-lg font-medium cursor-pointer shrink-0"
                    style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                  >
                    + Add Field
                  </button>
                </div>
                {customFields.map((cf, idx) => (
                  <div key={cf.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Custom field ${idx + 1} label`}
                      placeholder="Label"
                      value={cf.label}
                      onChange={(e) =>
                        setCustomFields(
                          customFields.map((x) => (x.id === cf.id ? { ...x, label: e.target.value } : x)),
                        )
                      }
                      className="min-w-0 flex-1 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                    />
                    <input
                      type="text"
                      aria-label={`Custom field ${idx + 1} value`}
                      placeholder="Value"
                      value={cf.value}
                      onChange={(e) =>
                        setCustomFields(
                          customFields.map((x) => (x.id === cf.id ? { ...x, value: e.target.value } : x)),
                        )
                      }
                      className="min-w-0 flex-1 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                    />
                    <button
                      type="button"
                      onClick={() => setCustomFields(customFields.filter((x) => x.id !== cf.id))}
                      aria-label={`Remove custom field ${cf.label || idx + 1}`}
                      className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
                      style={{ color: isDark ? '#F87171' : '#B91C1C' }}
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
