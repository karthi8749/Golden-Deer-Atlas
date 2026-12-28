import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CostItem, FinancialScenario, Product } from '../../types/workspace';
import { formatCurrency } from '../../utils/format';
import { createId } from '../../utils/id';
import { ConfirmModal } from '../common/ConfirmModal';

const COST_SUGGESTIONS: Array<{ name: string; basis: CostItem['basis'] }> = [
  { name: 'Raw Material / Ex-Mill Purchase', basis: 'per_unit' },
  { name: 'Processing & Packaging', basis: 'per_unit' },
  { name: 'Inland Trucking to Port', basis: 'per_shipment' },
  { name: 'CHA, Customs & Phyto Docs', basis: 'per_shipment' },
  { name: 'Ocean Freight (FCL / LCL)', basis: 'per_shipment' },
  { name: 'SGS / Third-Party Inspection', basis: 'per_shipment' },
  { name: 'Marine Insurance & Contingency', basis: 'per_shipment' },
];

export function computeScenarioMetrics(sc: FinancialScenario) {
  const rawUnits = Number(sc.unitsPerShipment);
  const hasValidUnits = Number.isFinite(rawUnits) && rawUnits > 0;
  const units = hasValidUnits ? rawUnits : 0;

  let perUnitSum = 0;
  let perShipmentSum = 0;
  for (const item of sc.costItems) {
    const amt = Number(item.amount);
    const cleanAmt = Number.isFinite(amt) && amt >= 0 ? amt : 0;
    if (item.basis === 'per_unit') perUnitSum += cleanAmt;
    else perShipmentSum += cleanAmt;
  }

  const totalShipmentCost = perUnitSum * units + perShipmentSum;
  const costPerUnit = hasValidUnits ? totalShipmentCost / units : 0;
  const rawSelling = Number(sc.sellingPricePerUnit);
  const sellingPrice = Number.isFinite(rawSelling) && rawSelling > 0 ? rawSelling : 0;
  const totalRevenue = sellingPrice * units;
  const grossProfit = totalRevenue - totalShipmentCost;
  const hasRevenue = totalRevenue > 0;
  const marginPercent = hasRevenue ? (grossProfit / totalRevenue) * 100 : 0;
  const breakEvenSellingPrice = hasValidUnits ? totalShipmentCost / units : 0;

  return {
    hasValidUnits,
    hasRevenue,
    totalShipmentCost,
    costPerUnit,
    breakEvenSellingPrice,
    totalRevenue,
    grossProfit,
    marginPercent,
  };
}

const NumericDraftInput: React.FC<{
  value: number | undefined;
  optional?: boolean;
  min?: number;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
  onCommit: (next: number | undefined) => void;
}> = ({
  value,
  optional = false,
  min = 0,
  placeholder,
  className,
  style,
  'aria-label': ariaLabel,
  onCommit,
}) => {
  const [draft, setDraft] = useState<string>(() => (value === undefined ? '' : String(value)));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value === undefined ? '' : String(value));
    }
  }, [value]);

  return (
    <input
      type="number"
      step="any"
      min={min}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={draft}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '') {
          onCommit(optional ? undefined : 0);
          return;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onCommit(parsed < min ? min : parsed);
        }
      }}
      onBlur={() => {
        focusedRef.current = false;
        const trimmed = draft.trim();
        if (trimmed === '') {
          if (optional) {
            setDraft('');
            onCommit(undefined);
          } else {
            setDraft('0');
            onCommit(0);
          }
          return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
          setDraft(value === undefined ? '' : String(value));
          return;
        }
        const clamped = parsed < min ? min : parsed;
        setDraft(String(clamped));
        onCommit(clamped);
      }}
      className={className}
      style={style}
    />
  );
};

export const ProductFinancials: React.FC<{ product?: Product }> = ({ product }) => {
  const { data, addFinancialScenario, updateFinancialScenario, deleteFinancialScenario, notify } =
    useWorkspace();

  const scenarios = product
    ? data.financialScenarios.filter((s) => s.productId === product.id)
    : data.financialScenarios;

  const [selectedId, setSelectedId] = useState<string>(scenarios[0]?.id || '');
  const [deletingScenario, setDeletingScenario] = useState<FinancialScenario | null>(null);

  const active = scenarios.find((s) => s.id === selectedId) || scenarios[0];

  const handleNewScenario = () => {
    const created = addFinancialScenario({
      productId: product?.id,
      name: `${product ? product.name : 'Export'} Scenario #${scenarios.length + 1}`,
      currency: data.settings.defaultCurrency || 'USD',
      incoterm: 'FOB',
      unitLabel: 'MT',
      unitsPerShipment: 20,
      sellingPricePerUnit: 0,
      exchangeRateToInr: 84.5,
      costItems: [],
      notes: '',
    });
    setSelectedId(created.id);
    notify('Created blank financial scenario.', 'success');
  };

  if (!active) {
    return (
      <div
        className="rounded-2xl p-8 border border-dashed text-center space-y-3"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <Calculator className="w-8 h-8 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
        <div className="text-sm font-semibold">No cost &amp; margin scenarios yet</div>
        <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--gd-muted)' }}>
          Build your own flexible export cost sheet (per-unit + per-container costs, FOB/CIF price, break-even &amp; profit margin).
        </p>
        <button
          type="button"
          data-tour="fin-new"
          onClick={handleNewScenario}
          className="px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-[0.98]"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          + Create Cost Scenario
        </button>
      </div>
    );
  }

  const metrics = computeScenarioMetrics(active);
  const unitLabel = active.unitLabel.trim() || 'Unit';
  const showNaMargin = metrics.hasValidUnits && !metrics.hasRevenue && metrics.totalShipmentCost > 0;

  const addCostRow = (name = '', basis: CostItem['basis'] = 'per_unit') => {
    updateFinancialScenario(active.id, {
      costItems: [
        ...active.costItems,
        { id: createId('ci'), name, amount: 0, basis },
      ],
    });
  };

  const updateCostRow = (cid: string, patch: Partial<CostItem>) => {
    updateFinancialScenario(active.id, {
      costItems: active.costItems.map((c) => (c.id === cid ? { ...c, ...patch } : c)),
    });
  };

  const removeCostRow = (cid: string) => {
    updateFinancialScenario(active.id, {
      costItems: active.costItems.filter((c) => c.id !== cid),
    });
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Scenario Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {scenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedId(sc.id)}
              className="px-3 py-1.5 min-h-[44px] rounded-xl border font-medium cursor-pointer max-w-full truncate"
              style={{
                backgroundColor: sc.id === active.id ? 'var(--gd-gold-soft)' : 'var(--gd-card)',
                borderColor: sc.id === active.id ? 'var(--gd-gold)' : 'var(--gd-border)',
                color: sc.id === active.id ? 'var(--gd-gold-strong)' : 'var(--gd-text)',
              }}
            >
              {sc.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-tour="fin-new"
          onClick={handleNewScenario}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold cursor-pointer shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Scenario</span>
        </button>
      </div>

      {/* Live Output Summary Cards */}
      <div data-tour="fin-summary" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <div
          className="rounded-2xl p-4 border min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
            Cost / {unitLabel}
          </div>
          <div className="text-base sm:text-lg font-semibold mt-1 break-words">
            {metrics.hasValidUnits ? formatCurrency(metrics.costPerUnit, active.currency) : '—'}
          </div>
        </div>

        <div
          className="rounded-2xl p-4 border min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
            Break-Even Price
          </div>
          <div className="text-base sm:text-lg font-semibold mt-1 break-words">
            {metrics.hasValidUnits
              ? formatCurrency(metrics.breakEvenSellingPrice, active.currency)
              : '—'}
          </div>
          <div className="text-[11px] truncate" style={{ color: 'var(--gd-muted)' }}>
            Min sell / {unitLabel}
          </div>
        </div>

        <div
          className="rounded-2xl p-4 border min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
            Total Shipment Cost
          </div>
          <div className="text-base sm:text-lg font-semibold mt-1 break-words">
            {formatCurrency(metrics.totalShipmentCost, active.currency)}
          </div>
        </div>

        <div
          className="rounded-2xl p-4 border min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
            Total Revenue
          </div>
          <div className="text-base sm:text-lg font-semibold mt-1 break-words">
            {metrics.hasValidUnits ? formatCurrency(metrics.totalRevenue, active.currency) : '—'}
          </div>
        </div>

        <div
          className="rounded-2xl p-4 border min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
            Shipment Gross Profit
          </div>
          <div
            className="text-base sm:text-lg font-semibold mt-1 break-words"
            style={{
              color: !metrics.hasValidUnits
                ? 'var(--gd-muted)'
                : metrics.grossProfit >= 0
                  ? 'var(--gd-success)'
                  : 'var(--gd-danger)',
            }}
          >
            {metrics.hasValidUnits ? formatCurrency(metrics.grossProfit, active.currency) : '—'}
          </div>
          {metrics.hasValidUnits && active.currency !== 'INR' && Number(active.exchangeRateToInr) > 0 && (
            <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
              ≈ {formatCurrency(metrics.grossProfit * Number(active.exchangeRateToInr), 'INR')}
            </div>
          )}
        </div>

        <div
          className="rounded-2xl p-4 border min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
            Gross Margin
          </div>
          <div
            className="text-base sm:text-lg font-semibold mt-1"
            style={{
              color: !metrics.hasValidUnits
                ? 'var(--gd-muted)'
                : showNaMargin || metrics.marginPercent < 0
                  ? 'var(--gd-danger)'
                  : metrics.hasRevenue
                    ? 'var(--gd-gold-strong)'
                    : 'var(--gd-muted)',
            }}
          >
            {!metrics.hasValidUnits
              ? '—'
              : metrics.hasRevenue
                ? `${metrics.marginPercent.toFixed(1)}%`
                : showNaMargin
                  ? 'N/A'
                  : '—'}
          </div>
        </div>
      </div>

      {/* Scenario Setup & Cost Items */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          className="lg:col-span-5 rounded-2xl p-4 border space-y-3 min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">Shipment Parameters</span>
            <button
              type="button"
              onClick={() => setDeletingScenario(active)}
              className="text-red-500 cursor-pointer flex items-center gap-1 shrink-0"
              aria-label={`Delete scenario ${active.name}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>

          <label className="space-y-1 block min-w-0">
            <span style={{ color: 'var(--gd-muted)' }}>Scenario Name</span>
            <input
              type="text"
              value={active.name}
              onChange={(e) => updateFinancialScenario(active.id, { name: e.target.value })}
              className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 block min-w-0">
              <span style={{ color: 'var(--gd-muted)' }}>Incoterm</span>
              <input
                type="text"
                value={active.incoterm}
                onChange={(e) => updateFinancialScenario(active.id, { incoterm: e.target.value })}
                className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span style={{ color: 'var(--gd-muted)' }}>Currency</span>
              <input
                type="text"
                value={active.currency}
                onChange={(e) =>
                  updateFinancialScenario(active.id, { currency: e.target.value.toUpperCase() })
                }
                className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span style={{ color: 'var(--gd-muted)' }}>Unit Label (e.g. MT, Kg, Block)</span>
              <input
                type="text"
                value={active.unitLabel}
                onChange={(e) => updateFinancialScenario(active.id, { unitLabel: e.target.value })}
                className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span style={{ color: 'var(--gd-muted)' }}>Units / Shipment</span>
              <NumericDraftInput
                key={`${active.id}-units`}
                value={active.unitsPerShipment}
                min={0}
                onCommit={(next) =>
                  updateFinancialScenario(active.id, { unitsPerShipment: next ?? 0 })
                }
                className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
              {!metrics.hasValidUnits && (
                <span className="block text-[11px]" style={{ color: 'var(--gd-danger)' }}>
                  Enter units &gt; 0 to calculate per-unit &amp; revenue metrics.
                </span>
              )}
            </label>
            <label className="space-y-1 block min-w-0">
              <span style={{ color: 'var(--gd-muted)' }}>Selling Price / {unitLabel}</span>
              <NumericDraftInput
                key={`${active.id}-sell`}
                value={active.sellingPricePerUnit}
                min={0}
                onCommit={(next) =>
                  updateFinancialScenario(active.id, { sellingPricePerUnit: next ?? 0 })
                }
                className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span style={{ color: 'var(--gd-muted)' }}>INR Rate (optional)</span>
              <NumericDraftInput
                key={`${active.id}-inr`}
                value={active.exchangeRateToInr}
                optional
                min={0}
                placeholder="e.g. 84.5"
                onCommit={(next) =>
                  updateFinancialScenario(active.id, { exchangeRateToInr: next })
                }
                className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>

          <label className="space-y-1 block min-w-0">
            <span style={{ color: 'var(--gd-muted)' }}>Notes &amp; Assumptions</span>
            <textarea
              rows={2}
              value={active.notes}
              onChange={(e) => updateFinancialScenario(active.id, { notes: e.target.value })}
              className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>
        </div>

        {/* Flexible Cost Line Items */}
        <div
          className="lg:col-span-7 rounded-2xl p-4 border space-y-3 min-w-0"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Cost Items (Build your own list)</div>
              <div style={{ color: 'var(--gd-muted)' }}>Add any per-unit or per-shipment cost.</div>
            </div>
            <button
              type="button"
              data-tour="fin-add-cost"
              onClick={() => addCostRow('', 'per_unit')}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold cursor-pointer shrink-0"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Cost Line</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {active.costItems.length === 0 ? (
              <div
                className="p-4 rounded-xl border text-center"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
              >
                No cost items added yet. Click <strong>Add Cost Line</strong> or pick an optional suggestion below.
              </div>
            ) : (
              <>
                <div
                  className="hidden sm:grid sm:grid-cols-12 gap-2 px-1 text-[11px] font-medium"
                  style={{ color: 'var(--gd-muted)' }}
                >
                  <span className="sm:col-span-5">Cost Item Name</span>
                  <span className="sm:col-span-3">Amount ({active.currency})</span>
                  <span className="sm:col-span-3">Basis</span>
                  <span className="sm:col-span-1 text-right">Remove</span>
                </div>

                {active.costItems.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end sm:items-center p-2.5 sm:p-0 rounded-xl sm:rounded-none border sm:border-0"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <label className="sm:col-span-5 min-w-0 block">
                      <span className="sm:hidden block text-[11px] mb-1" style={{ color: 'var(--gd-muted)' }}>
                        Cost Item Name
                      </span>
                      <input
                        type="text"
                        placeholder="Cost name"
                        value={item.name}
                        onChange={(e) => updateCostRow(item.id, { name: e.target.value })}
                        className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)' }}
                      />
                    </label>
                    <label className="sm:col-span-3 min-w-0 block">
                      <span className="sm:hidden block text-[11px] mb-1" style={{ color: 'var(--gd-muted)' }}>
                        Amount ({active.currency})
                      </span>
                      <NumericDraftInput
                        key={item.id}
                        value={item.amount}
                        min={0}
                        placeholder="Amount"
                        aria-label={`Amount for ${item.name || 'cost item'}`}
                        onCommit={(next) => updateCostRow(item.id, { amount: next ?? 0 })}
                        className="w-full min-w-0 px-3 py-2 rounded-xl border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)' }}
                      />
                    </label>
                    <label className="sm:col-span-3 min-w-0 block">
                      <span className="sm:hidden block text-[11px] mb-1" style={{ color: 'var(--gd-muted)' }}>
                        Cost Basis
                      </span>
                      <select
                        value={item.basis}
                        onChange={(e) =>
                          updateCostRow(item.id, { basis: e.target.value as CostItem['basis'] })
                        }
                        className="w-full min-w-0 px-2.5 py-2 rounded-xl border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        <option value="per_unit">Per {unitLabel}</option>
                        <option value="per_shipment">Per Shipment</option>
                      </select>
                    </label>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeCostRow(item.id)}
                        className="p-2 hover:text-red-500 cursor-pointer"
                        title="Remove cost item"
                        aria-label={`Remove ${item.name || 'cost item'}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: 'var(--gd-border)' }}>
            <span style={{ color: 'var(--gd-muted)' }}>Optional cost ideas:</span>
            {COST_SUGGESTIONS.filter(
              (sug) => !active.costItems.some((c) => c.name.toLowerCase() === sug.name.toLowerCase()),
            ).map((sug) => (
              <button
                key={sug.name}
                type="button"
                onClick={() => addCostRow(sug.name, sug.basis)}
                className="px-2 py-0.5 rounded-full border cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                + {sug.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deletingScenario)}
        title="Delete Financial Scenario?"
        message={`Delete "${deletingScenario?.name}" permanently?`}
        confirmLabel="Delete"
        onCancel={() => setDeletingScenario(null)}
        onConfirm={() => {
          if (deletingScenario) {
            deleteFinancialScenario(deletingScenario.id);
            notify('Scenario deleted.', 'info');
          }
          setDeletingScenario(null);
        }}
      />
    </div>
  );
};
