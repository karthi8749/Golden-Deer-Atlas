import React from 'react';
import { Calculator } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatCurrency } from '../../utils/format';
import { computeScenarioMetrics, ProductFinancials } from '../product/ProductFinancials';

export const FinancialsView: React.FC = () => {
  const { data, openProduct } = useWorkspace();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base sm:text-lg font-semibold">Financial Analysis &amp; Cost Scenarios</h2>
        <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
          Compare margins across products and build flexible FOB / CIF cost sheets.
        </p>
      </div>

      {/* Cross-Product Comparison Table */}
      {data.financialScenarios.length > 0 && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="px-4 py-3 border-b text-sm font-semibold flex items-center gap-2" style={{ borderColor: 'var(--gd-border)' }}>
            <Calculator className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
            <span>Saved Scenarios Comparison</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}>
                  <th className="px-4 py-2.5">Scenario</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Incoterm</th>
                  <th className="px-4 py-2.5">Cost / Unit</th>
                  <th className="px-4 py-2.5">Sell Price</th>
                  <th className="px-4 py-2.5">Shipment Profit</th>
                  <th className="px-4 py-2.5">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--gd-border)' }}>
                {data.financialScenarios.map((sc) => {
                  const prod = data.products.find((p) => p.id === sc.productId);
                  const m = computeScenarioMetrics(sc);
                  return (
                    <tr key={sc.id}>
                      <td className="px-4 py-2.5 font-semibold">{sc.name}</td>
                      <td className="px-4 py-2.5">
                        {prod ? (
                          <button
                            type="button"
                            onClick={() => openProduct(prod.id, 'financials')}
                            className="hover:underline cursor-pointer"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            {prod.name}
                          </button>
                        ) : (
                          'General'
                        )}
                      </td>
                      <td className="px-4 py-2.5">{sc.incoterm}</td>
                      <td className="px-4 py-2.5">{formatCurrency(m.costPerUnit, sc.currency)}</td>
                      <td className="px-4 py-2.5">{formatCurrency(sc.sellingPricePerUnit, sc.currency)}</td>
                      <td
                        className="px-4 py-2.5 font-semibold"
                        style={{ color: m.grossProfit >= 0 ? 'var(--gd-success)' : 'var(--gd-danger)' }}
                      >
                        {formatCurrency(m.grossProfit, sc.currency)}
                      </td>
                      <td className="px-4 py-2.5 font-semibold">{m.marginPercent.toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Embedded Flexible Calculator */}
      <ProductFinancials />
    </div>
  );
};
