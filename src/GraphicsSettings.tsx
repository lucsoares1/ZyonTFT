import { Check, Gauge, Layers, Mouse, Sparkles } from "lucide-react";
import type { GraphicsMode } from "./graphics-preferences";

const presets = [
  { id: "performance", title: "Desempenho", Icon: Gauge, details: ["Fundo liso e sem desfoque", "Menus e tabuleiros sem animações", "Cursor personalizado estático"] },
  { id: "balanced", title: "Médio", Icon: Layers, details: ["Grade, molduras e gradientes estáticos", "Transições de menus e das peças", "Cursor personalizado estático"] },
  { id: "quality", title: "Qualidade", Icon: Sparkles, details: ["Grade e gradientes animados", "Glitch, brilhos e transições completas", "Cursor personalizado animado"] },
] as const;

export function GraphicsSettings({ mode, customCursor, onMode, onCursor }: {
  mode: GraphicsMode;
  customCursor: boolean;
  onMode: (value: GraphicsMode) => void;
  onCursor: (value: boolean) => void;
}) {
  return <section className="graphics-settings">
    <header className="settings-section-heading">
      <span className="settings-emblem"><Gauge size={23} aria-hidden="true" /></span>
      <div><h2>Qualidade gráfica</h2><p>Ajuste os efeitos visuais do app e do overlay. As mudanças entram em vigor na hora.</p></div>
    </header>
    <fieldset className="graphics-presets">
      <legend>Modo gráfico</legend>
      {presets.map(({id, title, Icon, details}) => <label key={id} className="graphics-preset">
        <input type="radio" name="graphics-mode" checked={mode === id} onChange={() => onMode(id)} />
        <span className="graphics-preset-heading"><Icon size={19} aria-hidden="true" /><strong>{title}</strong><Check className="graphics-preset-check" size={16} aria-hidden="true" /></span>
        <span className="graphics-preset-details">{details.map(detail => <span key={detail}>{detail}</span>)}</span>
      </label>)}
    </fieldset>
    <label className="graphics-cursor-option">
      <Mouse size={19} aria-hidden="true" />
      <span><strong>Cursor personalizado</strong><small>Usar os ponteiros do Zyon na janela principal.</small></span>
      <input type="checkbox" role="switch" checked={customCursor} onChange={event => onCursor(event.target.checked)} />
    </label>
  </section>;
}
