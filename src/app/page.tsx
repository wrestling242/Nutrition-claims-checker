'use client';

import React, { useState } from 'react';
import { ClaimResult } from '@/lib/evaluator';

const NUTRIENT_UNITS: Record<string, string> = {
  calories: 'kcal',
  fat: 'g',
  saturated_fat: 'g',
  sodium: 'mg',
  carbohydrates: 'g',
  sugar: 'g',
  fiber: 'g',
  protein: 'g',
};

import raccData from '@/rules/racc_data.json';

export default function Home() {
  const [product, setProduct] = useState({
    name: '',
    category: 'conventional',
    serving_size_g: 0,
    racc_g: 0,
  });

  const [selectedRaccId, setSelectedRaccId] = useState('');
  const [sodiumUnit, setSodiumUnit] = useState<'mg' | 'g'>('mg');

  // ... existing nutrients state ...
  const [nutrients, setNutrients] = useState<Record<string, { per100g: number; perServing: number }>>({
    calories: { per100g: 0, perServing: 0 },
    fat: { per100g: 0, perServing: 0 },
    saturated_fat: { per100g: 0, perServing: 0 },
    sodium: { per100g: 0, perServing: 0 },
    carbohydrates: { per100g: 0, perServing: 0 },
    sugar: { per100g: 0, perServing: 0 },
    fiber: { per100g: 0, perServing: 0 },
    protein: { per100g: 0, perServing: 0 },
  });

  const [results, setResults] = useState<ClaimResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({});

  const handleProductChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setProduct(prev => ({ ...prev, [name]: name.includes('_g') ? Number(value) : value }));
  };

  const getRaccLabel = (d: typeof raccData[0]) =>
    `${d.category}: ${d.food} (${d.racc}${d.unit})`;

  const handleRaccInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSelectedRaccId(val);
    const item = raccData.find(d => getRaccLabel(d) === val);
    if (item) {
      setProduct(prev => ({ ...prev, racc_g: item.racc }));
    }
  };

  const syncNutrient = (key: string, field: 'per100g' | 'perServing', value: number) => {
    // ... logic remains same ...
    if (product.serving_size_g <= 0) {
      setNutrients(prev => ({ ...prev, [key]: { ...prev[key], [field]: value } }));
      return;
    }

    const gScale = product.serving_size_g / 100;
    if (field === 'per100g') {
      setNutrients(prev => ({
        ...prev,
        [key]: { per100g: value, perServing: Number((value * gScale).toFixed(2)) }
      }));
    } else {
      setNutrients(prev => ({
        ...prev,
        [key]: { per100g: Number((value / gScale).toFixed(2)), perServing: value }
      }));
    }
  };

  const evaluate = async () => {
    if (product.serving_size_g <= 0) {
      setError('Serving size is required to calculate claims.');
      return;
    }
    setLoading(true);
    setError(null);

    const nutrientInputs: Record<string, number> = {};
    Object.keys(nutrients).forEach(k => {
      nutrientInputs[k] = nutrients[k].perServing;
    });

    try {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_context: {
            serving_size_g: product.serving_size_g,
            racc_g: product.racc_g || product.serving_size_g,
          },
          nutrient_inputs: nutrientInputs,
          basis: 'per_serving',
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Server error');
      setResults(data.results);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const eligible = results?.filter(r => r.status === 'eligible') || [];
  const ineligible = results?.filter(r => r.status === 'ineligible' || r.status === 'invalid' || r.status === 'insufficient-data') || [];

  const handleNutrientChange = (key: string, field: 'per100g' | 'perServing', value: string) => {
    const compositeKey = `${key}-${field}`;
    setRawInputs(prev => ({ ...prev, [compositeKey]: value }));

    const isSodium = key === 'sodium';
    let numericValue = Number(value);

    if (value === '' || isNaN(numericValue)) {
      syncNutrient(key, field, 0);
      return;
    }

    if (isSodium && sodiumUnit === 'g') {
      // Small buffer to avoid floating point issues during typing
      numericValue = Number((numericValue * 1000).toFixed(0));
    }

    syncNutrient(key, field, numericValue);
  };

  const getNutrientDisplayValue = (key: string, field: 'per100g' | 'perServing') => {
    const compositeKey = `${key}-${field}`;
    if (rawInputs[compositeKey] !== undefined) return rawInputs[compositeKey];

    const val = nutrients[key][field];
    if (val === 0) return '';

    if (key === 'sodium' && sodiumUnit === 'g') {
      return (val / 1000).toString();
    }
    return val.toString();
  };

  const clearRawInput = (key: string, field: 'per100g' | 'perServing') => {
    const compositeKey = `${key}-${field}`;
    setRawInputs(prev => {
      const next = { ...prev };
      delete next[compositeKey];
      return next;
    });
  };

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh' }}>
      <header>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h1 style={{ margin: 0, fontSize: '1.25rem' }}>FDA Nutrition Claim Checker</h1>
          <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>Professional Decision Support Tool</span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={() => window.location.reload()}>Create New Product</button>
          <button className="btn btn-primary">Export Results</button>
        </div>
      </header>

      <main className="container">
        {/* Product Info */}
        <div className="card">
          <h2 className="section-title">Product Info</h2>
          <div className="grid">
            <div className="form-group">
              <label>Product Name:</label>
              <input name="name" value={product.name} onChange={handleProductChange} placeholder="e.g. Protein Bar" />
            </div>
            <div className="form-group">
              <label>Category:</label>
              <select name="category" value={product.category} onChange={handleProductChange}>
                <option value="conventional">Conventional Food</option>
                <option value="meal">Meal / Main Dish</option>
              </select>
            </div>
            <div className="form-group">
              <label>Serving Size (g):</label>
              <input name="serving_size_g" type="number" value={product.serving_size_g || ''} onChange={handleProductChange} />
            </div>
            <div className="form-group">
              <label>Food type for RACC:</label>
              <input
                type="text"
                list="racc-options"
                value={selectedRaccId}
                onChange={handleRaccInput}
                placeholder="Start typing to search food type..."
                style={{ fontSize: '0.85rem' }}
              />
              <datalist id="racc-options">
                {raccData.map(d => (
                  <option key={d.id} value={getRaccLabel(d)} />
                ))}
              </datalist>
            </div>
          </div>
          {product.racc_g > 0 && (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
              Selected RACC: <strong>{product.racc_g}g</strong> (Will be used to evaluate claims)
            </div>
          )}
        </div>

        {/* Nutrition Input */}
        <div className="card">
          <h2 className="section-title">Nutrition Input (per 100g or per serving)</h2>
          <table>
            <thead>
              <tr>
                <th>Nutrient</th>
                <th>Amount (per 100g)</th>
                <th>Amount (per Serving)</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(nutrients).map(key => {
                const isSodium = key === 'sodium';
                const displayUnit = isSodium ? sodiumUnit : NUTRIENT_UNITS[key];

                return (
                  <tr key={key}>
                    <td style={{ textTransform: 'capitalize' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ minWidth: '100px' }}>{key.replace('_', ' ')} ({displayUnit})</span>
                        {isSodium && (
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', cursor: 'pointer', marginBottom: 0 }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Show in grams</span>
                            <div className="switch">
                              <input
                                type="checkbox"
                                checked={sodiumUnit === 'g'}
                                onChange={e => {
                                  setSodiumUnit(e.target.checked ? 'g' : 'mg');
                                  setRawInputs(prev => {
                                    const next = { ...prev };
                                    delete next['sodium-per100g'];
                                    delete next['sodium-perServing'];
                                    return next;
                                  });
                                }}
                              />
                              <span className="slider"></span>
                            </div>
                          </label>
                        )}
                      </div>
                    </td>
                    <td>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={getNutrientDisplayValue(key, 'per100g')}
                        onChange={e => handleNutrientChange(key, 'per100g', e.target.value)}
                        onBlur={() => clearRawInput(key, 'per100g')}
                        placeholder="0"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={getNutrientDisplayValue(key, 'perServing')}
                        onChange={e => handleNutrientChange(key, 'perServing', e.target.value)}
                        onBlur={() => clearRawInput(key, 'perServing')}
                        placeholder="0"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={evaluate} style={{ padding: '0.75rem 3rem', fontSize: '1rem', background: '#2d5a27' }}>
              {loading ? 'Evaluating...' : 'Analyze Claims'}
            </button>
          </div>
        </div>

        {error && <div className="card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>{error}</div>}

        {/* Results */}
        {results && (
          <div className="results-container">
            <div>
              <h2 className="section-title">Eligible Claims</h2>
              {eligible.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No eligible claims found based on current data.</p>}
              {eligible.map(res => (
                <div key={res.claim_id} className="claim-card claim-eligible">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', color: '#166534' }}>✓ {res.display_name}</h3>
                    <span className="badge" style={{ color: '#166534' }}>ELIGIBLE</span>
                  </div>
                  <div style={{ fontSize: '0.85rem' }}>
                    <p><strong>Your value:</strong> {res.your_value?.toFixed(2)}{res.threshold_type === 'percent_dv' ? '% DV' : (res.unit ? res.unit : '')} {res.basis_used === 'per_racc' ? `per ${product.racc_g}g RACC portion` : res.basis_used === 'per_serving' ? `per ${product.serving_size_g}g serving` : 'per 100g'}</p>
                    {res.threshold !== undefined && (
                      <p style={{ color: '#166534', fontWeight: 500 }}>
                        <strong>Threshold:</strong> {Array.isArray(res.threshold) ? `${res.threshold[0]} – ${res.threshold[1]}` : `${res.comparator === 'between' ? '' : res.comparator || ''} ${res.threshold}`}{res.threshold_type === 'percent_dv' ? '% DV' : (res.unit ? res.unit : '')}
                      </p>
                    )}
                    <p style={{ opacity: 0.7 }}>{res.explanation}</p>
                  </div>
                  {res.disclosure && <p style={{ marginTop: '0.5rem', fontSize: '0.75rem', fontWeight: 600 }}>Note: {res.disclosure}</p>}
                </div>
              ))}
            </div>
            <div>
              <h2 className="section-title">Ineligible / Invalid</h2>
              {ineligible.map(res => (
                <div key={res.claim_id} className={`claim-card ${res.status === 'invalid' ? 'claim-warning' : 'claim-ineligible'}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', color: res.status === 'invalid' ? '#854d0e' : '#991b1b' }}>
                      {res.status === 'invalid' ? '⚠️' : '✗'} {res.display_name}
                    </h3>
                    <span className="badge" style={{ color: res.status === 'invalid' ? '#854d0e' : '#991b1b' }}>{res.status.toUpperCase()}</span>
                  </div>
                  <div style={{ fontSize: '0.85rem' }}>
                    {res.your_value !== undefined && <p><strong>Your value:</strong> {res.your_value?.toFixed(2)}{res.threshold_type === 'percent_dv' ? '% DV' : (res.unit ? res.unit : '')} {res.basis_used === 'per_racc' ? `per ${product.racc_g}g RACC portion` : res.basis_used === 'per_serving' ? `per ${product.serving_size_g}g serving` : 'per 100g'}</p>}
                    {res.threshold !== undefined && (
                      <p style={{ color: res.status === 'invalid' ? '#854d0e' : '#991b1b', fontWeight: 500 }}>
                        <strong>Threshold:</strong> {Array.isArray(res.threshold) ? `${res.threshold[0]} – ${res.threshold[1]}` : `${res.comparator === 'between' ? '' : res.comparator || ''} ${res.threshold}`}{res.threshold_type === 'percent_dv' ? '% DV' : (res.unit ? res.unit : '')}
                      </p>
                    )}
                    <p style={{ opacity: 0.7 }}>{res.explanation}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      <footer style={{ paddingBottom: '4rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
        <p>© 2026 FDA Nutrition Claim Checker. Data based on 2013 Food Labeling Guide.</p>
      </footer>
    </div>
  );
}
