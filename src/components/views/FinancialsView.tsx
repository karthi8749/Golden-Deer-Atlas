import React from 'react';
import { Calculator } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatCurrency } from '../../utils/format';
import { computeScenarioMetrics, ProductFinancials } from '../product/ProductFinancials';

export const FinancialsView: React.FC = () => {
  const { data, openProduct } = useWorkspace();

  return (
    <div className="space-y-6">
      <h2 className="text-base sm:text-lg font-semibold tracking-tight">Financial Analysis</h2>

      {/* Cross-Product Comparison Table */}
      {data.financialScenarios.length > 0 && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div
            className="px-4 py-3 border-b text-sm font-semibold flex items-center gap-2"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            <Calculator className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
            <span id="fin-scenarios-caption">Saved Scenarios Comparison</span>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="fin-scenarios-caption"
            className="gd-table-wrapper gd-scroll-contain"
          >
            <table className="gd-data-table w-full text-xs text-left">
              <thead>
                <tr
                  className="border-b"
                  style={{
                    borderColor: 'var(--gd-border)',
                    backgroundColor: 'var(--gd-subtle)',
                    color: 'var(--gd-muted)',
                  }}
                >
                  <th scope="col" className="px-4 py-2.5">Scenario</th>
                  <th scope="col" className="px-4 py-2.5">Product</th>
                  <th scope="col" className="px-4 py-2.5">Incoterm</th>
                  <th scope="col" className="px-4 py-2.5">Cost / Unit</th>
                  <th scope="col" className="px-4 py-2.5">Sell Price</th>
                  <th scope="col" className="px-4 py-2.5">Shipment Profit</th>
                  <th scope="col" className="px-4 py-2.5">Margin</th>
                </tr>
              </thead>
              <tbody>
                {data.financialScenarios.map((sc) => {
                  const prod = data.products.find((p) => p.id === sc.productId);
                  const m = computeScenarioMetrics(sc);
                  const hasValidUnits = Number(sc.unitsPerShipment) > 0 && Number.isFinite(m.costPerUnit);
                  const marginValue =
                    m.marginPercent !== null &&
                    m.marginPercent !== undefined &&
                    Number.isFinite(m.marginPercent)
                      ? `${m.marginPercent.toFixed(1)}%`
                      : 'N/A';

                  return (
                    <tr
                      key={sc.id}
                      tabIndex={prod ? 0 : undefined}
                      role={prod ? 'button' : undefined}
                      aria-label={prod ? `Open ${prod.name} financials for ${sc.name}` : undefined}
                      onClick={prod ? () => openProduct(prod.id, 'financials') : undefined}
                      onKeyDown={
                        prod
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openProduct(prod.id, 'financials');
                              }
                            }
                          : undefined
                      }
                      className={`border-b last:border-b-0 ${
                        prod ? 'cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors' : ''
                      }`}
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <th scope="row" className="px-4 py-3 font-semibold text-left">
                        {sc.name}
                      </th>
                      <td className="px-4 py-3">
                        {prod ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openProduct(prod.id, 'financials');
                            }}
                            className="font-medium hover:underline cursor-pointer"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            {prod.name}
                          </button>
                        ) : (
                          <span style={{ color: 'var(--gd-muted)' }}>General</span>
                        )}
                      </td>
                      <td className="px-4 py-3">{sc.incoterm}</td>
                      <td className="px-4 py-3 gd-tabular">
                        {hasValidUnits ? formatCurrency(m.costPerUnit, sc.currency) : '—'}
                      </td>
                      <td className="px-4 py-3 gd-tabular">
                        {formatCurrency(sc.sellingPricePerUnit, sc.currency)}
                      </td>
                      <td
                        className="px-4 py-3 font-semibold gd-tabular"
                        style={{ color: m.grossProfit >= 0 ? 'var(--gd-success)' : 'var(--gd-danger)' }}
                      >
                        {formatCurrency(m.grossProfit, sc.currency)}
                      </td>
                      <td className="px-4 py-3 font-semibold gd-tabular">{marginValue}</td>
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
