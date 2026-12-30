import React, { useCallback, useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { LayeredDiagram, UserProfile } from '../../types';
import { Button } from '../ui/Button';

interface SvgLayerItem {
  index: number;
  id: string;
  label: string;
  visible: boolean;
  fillColor: string;
}

interface SvgTextItem {
  index: number;
  text: string;
}

interface LayeredDiagramsViewProps {
  profile: UserProfile;
  savedDiagrams: LayeredDiagram[];
  onSaveDiagram: (diagram: {
    id?: string;
    title: string;
    prompt: string;
    subjectId: string;
    svgMarkup: string;
  }) => Promise<void>;
  onDeleteDiagram: (diagramId: string) => Promise<void>;
}

const STARTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">
  <g id="layer-background" data-layer-name="Canvas Grid">
    <rect width="640" height="420" rx="16" fill="#FFFFFF" />
    <path d="M40 210 H600" stroke="#E7E9EF" stroke-width="2" stroke-dasharray="6 6" />
  </g>
  <g id="layer-mirror" data-layer-name="Concave Mirror">
    <path d="M480 90 Q530 210 480 330" fill="none" stroke="#4F46E5" stroke-width="6" stroke-linecap="round" />
    <circle cx="400" cy="210" r="5" fill="#4F46E5" />
    <circle cx="310" cy="210" r="5" fill="#4F46E5" />
  </g>
  <g id="layer-rays" data-layer-name="Incident & Reflected Rays">
    <path d="M160 130 L495 130 L280 285" fill="none" stroke="#F28B82" stroke-width="3.5" stroke-linecap="round" />
    <path d="M160 130 L400 210 L260 285" fill="none" stroke="#16865B" stroke-width="3" stroke-dasharray="5 4" />
  </g>
  <g id="layer-object" data-layer-name="Object Arrow">
    <line x1="160" y1="210" x2="160" y2="132" stroke="#171923" stroke-width="4" stroke-linecap="round" />
    <polygon points="160,122 152,138 168,138" fill="#171923" />
  </g>
  <g id="layer-labels" data-layer-name="Text Labels">
    <text x="128" y="114" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#171923">Object (AB)</text>
    <text x="302" y="238" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#4F46E5">C</text>
    <text x="394" y="238" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#4F46E5">F</text>
    <text x="515" y="215" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#4F46E5">P</text>
  </g>
</svg>`;

function parseAndSanitize(raw: string): string {
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { svg: true },
  });
}

export const LayeredDiagramsView: React.FC<LayeredDiagramsViewProps> = ({
  profile,
  savedDiagrams,
  onSaveDiagram,
  onDeleteDiagram,
}) => {
  const [title, setTitle] = useState('Concave Mirror Ray Diagram');
  const [prompt, setPrompt] = useState(
    'Labeled ray diagram of a concave mirror showing Principal Axis, Centre of Curvature C, Focus F, Pole P, Object arrow, and Reflected ray'
  );
  const [subjectId, setSubjectId] = useState('science');
  const [svgMarkup, setSvgMarkup] = useState<string>(() => parseAndSanitize(STARTER_SVG));
  const [layers, setLayers] = useState<SvgLayerItem[]>([]);
  const [texts, setTexts] = useState<SvgTextItem[]>([]);
  const [activeDiagramId, setActiveDiagramId] = useState<string | undefined>(undefined);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const inspectSvg = useCallback((markup: string) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(markup, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    if (!svg) return;

    const gNodes = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
    const extractedLayers: SvgLayerItem[] = gNodes.map((g, idx) => {
      const styleDisplay = g.getAttribute('display');
      const sampleShape = g.querySelector('path, circle, rect, line, polygon');
      const sampleColor =
        sampleShape?.getAttribute('stroke') ||
        sampleShape?.getAttribute('fill') ||
        '#4F46E5';
      return {
        index: idx,
        id: g.getAttribute('id') || `layer_${idx}`,
        label: g.getAttribute('data-layer-name') || g.getAttribute('id') || `Layer ${idx + 1}`,
        visible: styleDisplay !== 'none',
        fillColor: sampleColor.startsWith('#') ? sampleColor : '#4F46E5',
      };
    });
    setLayers(extractedLayers);

    const textNodes = Array.from(svg.querySelectorAll('text'));
    setTexts(
      textNodes.slice(0, 12).map((t, idx) => ({
        index: idx,
        text: t.textContent || '',
      }))
    );
  }, []);

  useEffect(() => {
    inspectSvg(svgMarkup);
  }, [svgMarkup, inspectSvg]);

  const mutateSvg = (mutator: (svg: SVGSVGElement) => void) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    if (!svg) return;
    mutator(svg as unknown as SVGSVGElement);
    const serialized = new XMLSerializer().serializeToString(svg);
    setSvgMarkup(parseAndSanitize(serialized));
  };

  const toggleLayerVisibility = (layerIdx: number) => {
    mutateSvg((svg) => {
      const gNodes = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const target = gNodes[layerIdx];
      if (!target) return;
      if (target.getAttribute('display') === 'none') {
        target.removeAttribute('display');
      } else {
        target.setAttribute('display', 'none');
      }
    });
  };

  const moveLayer = (layerIdx: number, direction: -1 | 1) => {
    mutateSvg((svg) => {
      const gNodes = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const targetIdx = layerIdx + direction;
      if (targetIdx < 0 || targetIdx >= gNodes.length) return;
      const a = gNodes[layerIdx];
      const b = gNodes[targetIdx];
      if (direction === -1) {
        svg.insertBefore(a, b);
      } else {
        svg.insertBefore(b, a);
      }
    });
  };

  const recolorLayer = (layerIdx: number, color: string) => {
    mutateSvg((svg) => {
      const gNodes = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const target = gNodes[layerIdx];
      if (!target) return;
      target.querySelectorAll('path, circle, rect, line, polygon, text').forEach((node) => {
        if (node.getAttribute('stroke') && node.getAttribute('stroke') !== 'none') {
          node.setAttribute('stroke', color);
        }
        if (node.getAttribute('fill') && node.getAttribute('fill') !== 'none' && node.getAttribute('fill') !== '#FFFFFF') {
          node.setAttribute('fill', color);
        }
      });
    });
  };

  const updateTextNode = (textIdx: number, nextValue: string) => {
    mutateSvg((svg) => {
      const textNodes = Array.from(svg.querySelectorAll('text'));
      if (textNodes[textIdx]) {
        textNodes[textIdx].textContent = nextValue;
      }
    });
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch('/api/ai/layered-svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          subjectId,
          aspectRatio: '4:3',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate layered SVG.');
      }
      const clean = parseAndSanitize(String(data.svgMarkup || ''));
      setSvgMarkup(clean);
      setActiveDiagramId(undefined);
      setTitle(prompt.trim().slice(0, 48));
      setNotice('Editable layered SVG generated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Diagram generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleExportSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onSaveDiagram({
        id: activeDiagramId,
        title: title.trim() || 'Study Diagram',
        prompt: prompt.trim() || 'Custom layered diagram',
        subjectId,
        svgMarkup,
      });
      setNotice('Diagram saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save diagram.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
            Editable layered diagrams · Class {profile.studentClass}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
            Diagram Studio
          </h1>
          <p className="text-sm text-[#737987] dark:text-slate-400 mt-1">
            Generate layered SVG study diagrams, toggle or reorder layers, edit labels live, and export clean SVG files.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<Download className="w-4 h-4" strokeWidth={1.75} />}
            onClick={handleExportSvg}
          >
            Export SVG
          </Button>
          <Button
            size="sm"
            loading={saving}
            icon={<Save className="w-4 h-4" strokeWidth={1.75} />}
            onClick={handleSave}
          >
            Save diagram
          </Button>
        </div>
      </div>

      {/* Generator Bar */}
      <div className="p-4 rounded-2xl bg-[#F7F8FC] dark:bg-[#131620] border border-[#E7E9EF] dark:border-[#262B3A] grid grid-cols-1 lg:grid-cols-12 gap-3">
        <select
          aria-label="Diagram subject"
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="lg:col-span-2 h-11 px-3 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
        >
          <option value="science">Science</option>
          <option value="math">Mathematics</option>
          <option value="sst">Social Science</option>
          <option value="it">IT (402)</option>
        </select>
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe a labeled CBSE diagram (e.g., Human heart chambers, Plant cell, Prism refraction)..."
          className="lg:col-span-7 h-11 px-4 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
        />
        <Button
          onClick={handleGenerate}
          loading={generating}
          icon={<Sparkles className="w-4 h-4" strokeWidth={1.75} />}
          className="lg:col-span-3 h-11"
        >
          Generate Layered SVG
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-[#D94848]/30 bg-red-50/70 dark:bg-red-950/30 text-sm text-[#D94848]" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl border border-[#16865B]/30 bg-emerald-50/70 dark:bg-emerald-950/30 text-sm text-[#16865B]">
          {notice}
        </div>
      )}

      {/* Two-zone editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live SVG Stage */}
        <div className="lg:col-span-7 space-y-3">
          <input
            type="text"
            aria-label="Diagram title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] text-sm font-medium text-[#171923] dark:text-white"
          />
          <div
            className="w-full aspect-[4/3] rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white p-4 flex items-center justify-center overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-full"
            // Sanitized via DOMPurify with { USE_PROFILES: { svg: true } }
            dangerouslySetInnerHTML={{ __html: parseAndSanitize(svgMarkup) }}
          />
        </div>

        {/* Layers & Text Inspector */}
        <div className="lg:col-span-5 space-y-6">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[#171923] dark:text-white">
              Layers ({layers.length})
            </h2>
            {layers.length === 0 ? (
              <p className="text-xs text-[#737987] dark:text-slate-400">
                No top-level &lt;g&gt; layer groups detected in this SVG.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-xl bg-white dark:bg-[#171A24]">
                {layers.map((layer, idx) => (
                  <div
                    key={`${layer.id}-${idx}`}
                    className="p-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                        onClick={() => toggleLayerVisibility(idx)}
                        className="p-1.5 rounded-lg text-[#737987] hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] cursor-pointer"
                      >
                        {layer.visible ? (
                          <Eye className="w-4 h-4 text-[#4F46E5]" strokeWidth={1.75} />
                        ) : (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>
                      <span className="text-xs font-medium text-[#171923] dark:text-slate-100 truncate">
                        {layer.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="color"
                        aria-label={`Color for ${layer.label}`}
                        value={layer.fillColor}
                        onChange={(e) => recolorLayer(idx, e.target.value)}
                        className="w-6 h-6 rounded border border-[#E7E9EF] cursor-pointer bg-transparent"
                      />
                      <button
                        type="button"
                        aria-label="Move layer up"
                        disabled={idx === 0}
                        onClick={() => moveLayer(idx, -1)}
                        className="p-1 rounded text-[#737987] disabled:opacity-30 hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        aria-label="Move layer down"
                        disabled={idx === layers.length - 1}
                        onClick={() => moveLayer(idx, 1)}
                        className="p-1 rounded text-[#737987] disabled:opacity-30 hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[#171923] dark:text-white">
              Editable labels ({texts.length})
            </h2>
            {texts.length === 0 ? (
              <p className="text-xs text-[#737987] dark:text-slate-400">
                No &lt;text&gt; nodes found in this SVG.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {texts.map((t) => (
                  <input
                    key={t.index}
                    type="text"
                    value={t.text}
                    aria-label={`Label ${t.index + 1}`}
                    onChange={(e) => updateTextNode(t.index, e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Saved Diagrams Library */}
      {savedDiagrams.length > 0 && (
        <section className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736] space-y-4">
          <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
            Saved diagrams ({savedDiagrams.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedDiagrams.map((dg) => (
              <div
                key={dg.id}
                className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-3"
              >
                <div
                  className="aspect-[4/3] w-full rounded-lg bg-white border border-[#E7E9EF] overflow-hidden p-2 [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: parseAndSanitize(dg.svgMarkup) }}
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDiagramId(dg.id);
                      setTitle(dg.title);
                      setPrompt(dg.prompt);
                      setSubjectId(dg.subjectId);
                      setSvgMarkup(parseAndSanitize(dg.svgMarkup));
                    }}
                    className="text-sm font-medium text-[#171923] dark:text-white hover:text-[#4F46E5] truncate text-left cursor-pointer"
                  >
                    {dg.title}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete diagram"
                    onClick={() => onDeleteDiagram(dg.id)}
                    className="p-1.5 rounded-lg text-[#737987] hover:text-[#D94848] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
