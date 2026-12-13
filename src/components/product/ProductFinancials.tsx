import React, { useState } from 'react';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CostItem, FinancialScenario, Product } from '../../types/workspace';
import { formatCurrency } from '../../utils/format';
import { createId } from '../../utils/id';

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
  const units = Math.max(0.0001, Number(sc.unitsPerShipment) || 1);
  let perUnitSum = 0;
  let perShipmentSum = 0;
  for (const item of sc.costItems) {
    const amt = Number(item.amount) || 0;
    if (item.basis === 'per_unit') perUnitSum += amt;
    else perShipmentSum += amt;
  }
  const totalShipmentCost = perUnitSum * units + perShipmentSum;
  const costPerUnit = totalShipmentCost / units;
  const totalRevenue = (Number(sc.sellingPricePerUnit) || 0) * units;
  const grossProfit = totalRevenue - totalShipmentCost;
  const marginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  return {
    totalShipmentCost,
    costPerUnit,
    totalRevenue,
    grossProfit,
    marginPercent,
  };
}

export const ProductFinancials: React.FC<{ product?: Product }> = ({ product }) => {
  const { data, addFinancialScenario, updateFinancialScenario, deleteFinancialScenario, notify } =
    useWorkspace();

  const scenarios = product
    ? data.financialScenarios.filter((s) => s.productId === product.id)
    : data.financialScenarios;

  const [selectedId, setSelectedId] = useState<string>(scenarios[0]?.id || '');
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
          className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          + Create Cost Scenario
        </button>
      </div>
    );
  }

  const metrics = computeScenarioMetrics(active);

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
        <div className="flex flex-wrap items-center gap-1.5">
          {scenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedId(sc.id)}
              className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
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
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Scenario</span>
        </button>
      </div>

      {/* Live Output Summary Cards */}
      <div data-tour="fin-summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}>
          <div style={{ color: 'var(--gd-muted)' }}>Cost / {active.unitLabel}</div>
          <div className="text-lg font-semibold mt-1">{formatCurrency(metrics.costPerUnit, active.currency)}</div>
        </div>
        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}>
          <div style={{ color: 'var(--gd-muted)' }}>Total Shipment Cost</div>
          <div className="text-lg font-semibold mt-1">{formatCurrency(metrics.totalShipmentCost, active.currency)}</div>
        </div>
        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}>
          <div style={{ color: 'var(--gd-muted)' }}>Shipment Gross Profit</div>
          <div
            className="text-lg font-semibold mt-1"
            style={{ color: metrics.grossProfit >= 0 ? 'var(--gd-success)' : 'var(--gd-danger)' }}
          >
            {formatCurrency(metrics.grossProfit, active.currency)}
          </div>
          {active.currency !== 'INR' && Number(active.exchangeRateToInr) > 0 && (
            <div style={{ color: 'var(--gd-muted)' }}>
              ≈ {formatCurrency(metrics.grossProfit * Number(active.exchangeRateToInr), 'INR')}
            </div>
          )}
        </div>
        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}>
          <div style={{ color: 'var(--gd-muted)' }}>Gross Margin</div>
          <div
            className="text-lg font-semibold mt-1"
            style={{ color: metrics.marginPercent >= 0 ? 'var(--gd-gold-strong)' : 'var(--gd-danger)' }}
          >
            {metrics.marginPercent.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Scenario Setup & Cost Items */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          className="lg:col-span-5 rounded-2xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Shipment Parameters</span>
            <button
              type="button"
              onClick={() => deleteFinancialScenario(active.id)}
              className="text-red-500 cursor-pointer flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Scenario Name</span>
            <input
              type="text"
              value={active.name}
              onChange={(e) => updateFinancialScenario(active.id, { name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Incoterm</span>
              <input
                type="text"
                value={active.incoterm}
                onChange={(e) => updateFinancialScenario(active.id, { incoterm: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Currency</span>
              <input
                type="text"
                value={active.currency}
                onChange={(e) => updateFinancialScenario(active.id, { currency: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Unit Label (e.g. MT, Kg, Block)</span>
              <input
                type="text"
                value={active.unitLabel}
                onChange={(e) => updateFinancialScenario(active.id, { unitLabel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Units / Shipment</span>
              <input
                type="number"
                step="any"
                value={active.unitsPerShipment}
                onChange={(e) => updateFinancialScenario(active.id, { unitsPerShipment: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Selling Price / {active.unitLabel}</span>
              <input
                type="number"
                step="any"
                value={active.sellingPricePerUnit}
                onChange={(e) =>
                  updateFinancialScenario(active.id, { sellingPricePerUnit: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>INR Rate (optional)</span>
              <input
                type="number"
                step="any"
                value={active.exchangeRateToInr ?? ''}
                onChange={(e) =>
                  updateFinancialScenario(active.id, {
                    exchangeRateToInr: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Notes &amp; Assumptions</span>
            <textarea
              rows={2}
              value={active.notes}
              onChange={(e) => updateFinancialScenario(active.id, { notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>
        </div>

        {/* Flexible Cost Line Items */}
        <div
          className="lg:col-span-7 rounded-2xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold">Cost Items (Build your own list)</div>
              <div style={{ color: 'var(--gd-muted)' }}>Add any per-unit or per-shipment cost.</div>
            </div>
            <button
              type="button"
              data-tour="fin-add-cost"
              onClick={() => addCostRow('', 'per_unit')}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Cost Line</span>
            </button>
          </div>

          <div className="space-y-2">
            {active.costItems.length === 0 && (
              <div
                className="p-4 rounded-xl border text-center"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
              >
                No cost items added yet. Click <strong>Add Cost Line</strong> or pick an optional suggestion below.
              </div>
            )}

            {active.costItems.map((item) => (
              <div key={item.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Cost name"
                  value={item.name}
                  onChange={(e) => updateCostRow(item.id, { name: e.target.value })}
                  className="sm:col-span-5 px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <input
                  type="number"
                  step="any"
                  placeholder="Amount"
                  value={item.amount}
                  onChange={(e) => updateCostRow(item.id, { amount: Number(e.target.value) })}
                  className="sm:col-span-3 px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <select
                  value={item.basis}
                  onChange={(e) => updateCostRow(item.id, { basis: e.target.value as CostItem['basis'] })}
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  <option value="per_unit">Per {active.unitLabel}</option>
                  <option value="per_shipment">Per Shipment</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeCostRow(item.id)}
                  className="sm:col-span-1 p-1.5 hover:text-red-500 cursor-pointer justify-self-end"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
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
    </div>
  );
};
