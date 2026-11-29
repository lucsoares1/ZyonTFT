import { Children, useId, useState, type ReactNode } from "react";
import { ChevronRight, Download, Gauge, Monitor, ScanLine } from "lucide-react";

const categories = [
  [2, "Leitura da loja", ScanLine],
  [1, "Overlay e monitor", Monitor],
  [3, "Qualidade gráfica", Gauge],
  [0, "Atualizações", Download],
] as const;

export function SettingsLayout({ children }: { children: ReactNode }) {
  const [page, setPage] = useState(2);
  const id = useId();
  return (
    <main className="settings-panel settings-layout">
      <nav aria-label="Categorias de preferências">
        {categories.map(([index, label, Icon]) => (
          <button key={index} type="button" id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel-${index}`} aria-pressed={page === index}
            onClick={() => setPage(index)}>
            <Icon size={17} aria-hidden="true" />
            <span>{label}</span>
            <ChevronRight className="settings-nav-arrow" size={15} aria-hidden="true" />
          </button>
        ))}
      </nav>
      {Children.toArray(children).map((panel, index) => (
        <div className="settings-category" key={index} hidden={page !== index}
          id={`${id}-panel-${index}`} role="region" aria-labelledby={`${id}-tab-${index}`}>
          {panel}
        </div>
      ))}
    </main>
  );
}
