import React, { useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';

interface Props {
  plate: PlateMeta;
}

const STAGES = [
  {
    title: '01 · Gather parallel walks',
    eq: '16 walks × 8 steps = 128 step-slots',
    copy: 'Samples 16 parallel episodes. Each room receives one discrete cue ID from 45 possibilities; new episodes shuffle cue assignments.',
  },
  {
    title: '02 · Predict next cue (pre-reveal)',
    eq: 'g_{t-1} + a_t → g_hat → M_t → p_gen → x_logits[2]',
    copy: 'From prior structural state and movement action, TEM queries Hebbian memory M_t to score all 45 cues before seeing arrival.',
  },
  {
    title: '03 · Measure revisit loss',
    eq: 'loss = weighted sum of 8 terms (revisits only)',
    copy: 'Compares x_logits[2] against revealed cue and aligns generative/inferred codes. First room encounters are masked out of loss.',
  },
  {
    title: '04 · Backprop & Adam weight update',
    eq: 'zero_grad() → backward() → Adam.step()',
    copy: 'Gradients flow through 8-step chunks (or full 48-step episodes in Study 1 Phase 2) to update 304,022 slow parameters.',
  },
  {
    title: '05 · Hebbian fast memory write',
    eq: 'M_t ← clamp(λ M_{t-1} + η ΔM_t, −1, 1)',
    copy: 'Writes conjunctive place-cue bindings into two 400×400 matrices inside the forward pass; resets when the walk ends.',
  },
];

const BANDS_G = [30, 30, 24, 18, 18];
const BANDS_P = [100, 100, 80, 60, 60];

const WARM_VS_SCRATCH = [
  { size: '4 × 4 (Retention)', eligible: 128, warm: 54, scratch: 25 },
  { size: '5 × 5 (Training)', eligible: 86, warm: 68, scratch: 78 },
  { size: '6 × 6 (Held-Out)', eligible: 69, warm: 34, scratch: 36 },
];

export default function TemNetworkPlate({ plate }: Props) {
  const [view, setView] = useState<'pathway' | 'bands' | 'stages' | 'compare'>('pathway');
  const [stageIdx, setStageIdx] = useState(0);

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div className="stage-panel" style={{ width: '100%' }}>
          <div className="stage-panel__head">
            <span>TEM Computational Schematic · Mode B</span>
            <span>304,022 Params · 36 MLPs · 72 Linear Layers</span>
          </div>

          {view === 'pathway' && (
            <svg className="stage-svg" viewBox="0 0 860 360" role="img" aria-label="TEM pre-arrival prediction pathway">
              <text x="20" y="28" fill="var(--accent-observed)" fontSize="11">PRE-ARRIVAL PREDICTION PATHWAY (SCORED HEAD: x_logits[2])</text>
              {[
                { x: 20, label: 'g_{t-1} + a_t', sub: 'State + N/E/S/W' },
                { x: 185, label: 'Transition MLPs', sub: '5 parallel bands' },
                { x: 350, label: 'Predicted g_hat', sub: '120 abstract units' },
                { x: 515, label: 'M_t → p_gen', sub: '400-u attractor' },
                { x: 680, label: 'x_logits[2]', sub: '10 → 200 → 45' },
              ].map((b, i) => (
                <g key={b.label}>
                  <rect
                    x={b.x}
                    y={50}
                    width={142}
                    height={76}
                    fill="var(--bg)"
                    stroke={i === 4 ? 'var(--accent-prearrival)' : 'var(--accent-observed)'}
                    strokeWidth={1.2}
                  />
                  <text x={b.x + 12} y={82} fill="var(--ink)" fontSize={12}>{b.label}</text>
                  <text x={b.x + 12} y={104} fill="var(--ink-muted)" fontSize={10}>{b.sub}</text>
                  {i < 4 && (
                    <line x1={b.x + 142} y1={88} x2={b.x + 165} y2={88} stroke="var(--ink)" strokeWidth={1.2} />
                  )}
                </g>
              ))}

              <line x1="20" y1="168" x2="840" y2="168" stroke="var(--rule)" />
              <text x="20" y="196" fill="var(--ink-muted)" fontSize="11">TWO DISTINCT CHANGE MECHANISMS (SLOW WEIGHTS ≠ FAST EPISODE MEMORY)</text>

              <rect x="20" y="216" width="398" height="120" fill="var(--bg)" stroke="var(--rule-strong)" />
              <text x="36" y="242" fill="var(--accent-observed)" fontSize="11">SLOW / TRAINABLE WEIGHTS</text>
              <text x="36" y="266" fill="var(--ink)" fontSize={11}>304,022 params across 8 MLP families (36 × 2 = 72 linear)</text>
              <text x="36" y="288" fill="var(--ink-muted)" fontSize={10}>Updated via Adam; saved in checkpoint.pt; reused across walks</text>
              <text x="36" y="312" fill="var(--ink-muted)" fontSize={10}>No LSTM instantiated; shiny-object branches dormant</text>

              <rect x="442" y="216" width="398" height="120" fill="var(--bg)" stroke="var(--rule-strong)" />
              <text x="458" y="242" fill="var(--accent-prearrival)" fontSize="11">FAST / EPISODIC HEBBIAN MATRICES</text>
              <text x="458" y="266" fill="var(--ink)" fontSize={11}>Two 400 × 400 matrices (generative &amp; inference)</text>
              <text x="458" y="288" fill="var(--ink-muted)" fontSize={10}>5 attractor retrieval iterations; Hebbian write rule</text>
              <text x="458" y="312" fill="var(--ink-muted)" fontSize={10}>Cleared when episode resets at exterior origin</text>
            </svg>
          )}

          {view === 'bands' && (
            <svg className="stage-svg" viewBox="0 0 860 360" role="img" aria-label="TEM five frequency bands g and p dimensions">
              <text x="20" y="28" fill="var(--accent-observed)" fontSize="11">ABSTRACT STRUCTURAL CODE g (120 UNITS)</text>
              {BANDS_G.map((val, i) => {
                const y = 48 + i * 24;
                const w = (val / 30) * 280;
                return (
                  <g key={`g-${i}`}>
                    <text x="20" y={y + 13} fill="var(--ink-muted)" fontSize="11">F{i}</text>
                    <rect x="64" y={y} width="280" height="16" fill="var(--bg)" stroke="var(--rule)" />
                    <rect x="64" y={y} width={w} height="16" fill="var(--accent-observed)" />
                    <text x="356" y={y + 13} fill="var(--ink)" fontSize="11">{val}u</text>
                  </g>
                );
              })}

              <text x="440" y="28" fill="var(--ink)" fontSize="11">GROUNDED PLACE–CUE p (400 UNITS)</text>
              {BANDS_P.map((val, i) => {
                const y = 48 + i * 24;
                const w = (val / 100) * 280;
                return (
                  <g key={`p-${i}`}>
                    <text x="440" y={y + 13} fill="var(--ink-muted)" fontSize="11">F{i}</text>
                    <rect x="484" y={y} width="280" height="16" fill="var(--bg)" stroke="var(--rule)" />
                    <rect x="484" y={y} width={w} height="16" fill="var(--ink)" />
                    <text x="776" y={y + 13} fill="var(--ink)" fontSize="11">{val}u</text>
                  </g>
                );
              })}

              <line x1="20" y1="190" x2="840" y2="190" stroke="var(--rule)" />
              <text x="20" y="216" fill="var(--ink-muted)" fontSize="11">EIGHT MLP FAMILIES (7 × 5 BANDS × 2 + 1 DECODER × 2 = 72 LINEAR LAYERS)</text>
              {[
                'MLP_D_a (10) · Action transition',
                'MLP_sigma_g_path (10) · Path uncertainty',
                'MLP_sigma_p (10) · Retrieved p uncertainty',
                'MLP_mu_g_mem (10) · Memory → g',
                'MLP_sigma_g_mem (10) · Memory uncertainty',
                'MLP_mu_g_shiny (10) · Dormant',
                'MLP_sigma_g_shiny (10) · Dormant',
                'MLP_c_star (2) · Cue decoder 10→200→45',
              ].map((row, idx) => {
                const col = idx < 4 ? 20 : 440;
                const ry = 242 + (idx % 4) * 26;
                return (
                  <text key={row} x={col} y={ry} fill={idx === 5 || idx === 6 ? 'var(--ink-muted)' : 'var(--ink)'} fontSize="11">
                    {row}
                  </text>
                );
              })}
            </svg>
          )}

          {view === 'stages' && (
            <div style={{ padding: '12px 4px' }}>
              <div className="plate-category" style={{ marginBottom: '8px' }}>
                STEP 0{stageIdx + 1} / 05
              </div>
              <h4 style={{ margin: '0 0 10px', fontSize: '1.1rem', fontWeight: 500 }}>
                {STAGES[stageIdx].title}
              </h4>
              <p style={{ margin: '0 0 14px', color: 'var(--ink-muted)', fontSize: '0.875rem', lineHeight: 1.6 }}>
                {STAGES[stageIdx].copy}
              </p>
              <div
                style={{
                  border: '1px solid var(--rule-strong)',
                  padding: '14px',
                  fontSize: '0.875rem',
                  color: 'var(--accent-observed)',
                }}
              >
                {STAGES[stageIdx].eq}
              </div>
            </div>
          )}

          {view === 'compare' && (
            <svg className="stage-svg" viewBox="0 0 860 320" role="img" aria-label="Warm start vs scratch 5000-step House 3 comparison">
              <text x="20" y="28" fill="var(--ink)" fontSize="11">HOUSE 3 PAIRED AUDIT (5,000 UPDATES · pair-audit.json)</text>
              <text x="20" y="48" fill="var(--ink-muted)" fontSize="10">CYAN = WARM START FROM 4×4 WEIGHTS · MUTED = SCRATCH INITIALIZATION</text>
              {WARM_VS_SCRATCH.map((row, idx) => {
                const y = 84 + idx * 72;
                const wWarm = (row.warm / row.eligible) * 520;
                const wScr = (row.scratch / row.eligible) * 520;
                return (
                  <g key={row.size}>
                    <text x="20" y={y + 14} fill="var(--ink)" fontSize="11">{row.size}</text>
                    <rect x="200" y={y} width="520" height="12" fill="var(--bg)" stroke="var(--rule)" />
                    <rect x="200" y={y} width={wWarm} height="12" fill="var(--accent-observed)" />
                    <text x="732" y={y + 10} fill="var(--accent-observed)" fontSize="11">
                      {row.warm}/{row.eligible} ({Math.round((100 * row.warm) / row.eligible)}%)
                    </text>

                    <rect x="200" y={y + 18} width="520" height="12" fill="var(--bg)" stroke="var(--rule)" />
                    <rect x="200" y={y + 18} width={wScr} height="12" fill="var(--ink-muted)" />
                    <text x="732" y={y + 28} fill="var(--ink-muted)" fontSize="11">
                      {row.scratch}/{row.eligible} ({Math.round((100 * row.scratch) / row.eligible)}%)
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Schematic Layer</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={view === 'pathway'} onClick={() => setView('pathway')}>PATHWAY</button>
            <button type="button" className="ledger-btn" aria-pressed={view === 'bands'} onClick={() => setView('bands')}>BANDS</button>
            <button type="button" className="ledger-btn" aria-pressed={view === 'stages'} onClick={() => setView('stages')}>5 STAGES</button>
            <button type="button" className="ledger-btn" aria-pressed={view === 'compare'} onClick={() => setView('compare')}>5K PAIR</button>
          </div>

          {view === 'stages' && (
            <div className="ledger-btn-row">
              <button type="button" className="ledger-btn" onClick={() => setStageIdx((s) => (s + 4) % 5)}>← PREV</button>
              <button type="button" className="ledger-btn" onClick={() => setStageIdx((s) => (s + 1) % 5)}>NEXT →</button>
            </div>
          )}
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>Parameters</dt>
            <dd>304,022</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>g / p / M</dt>
            <dd>120 / 400 / 400×400</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Action Policy</dt>
            <dd>External Controller</dd>
          </div>
        </>
      }
    />
  );
}
