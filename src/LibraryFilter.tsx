import {useId, useRef} from "react";
import {ChevronDown, Check, Layers3} from "lucide-react";

export function LibraryFilter({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: { value: string; label: string; icon?: string }[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = options.find(option => option.value === value) || options[0];
  const showIcons = options.some(option => option.icon);
  return (
    <>
      <button type="button" className="library-filter-trigger" aria-label={label}
        data-filtered={value !== "Todas"} ref={trigger} popoverTarget={id}>
        <span className="library-filter-option-label">{selected.icon && <img src={selected.icon} alt="" />}{selected.label}</span>
        <ChevronDown size={14} />
      </button>
      <div id={id} className="library-filter-menu" popover="auto" role="group" aria-label={label}
        onKeyDown={event => {
          const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
          const index = buttons.findIndex(button => button === event.target);
          const next = { ArrowDown: (index + 1) % buttons.length, ArrowUp: (index - 1 + buttons.length) % buttons.length, Home: 0, End: buttons.length - 1 }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          buttons[next]?.focus();
        }}>
        <div className="library-filter-options">
          {options.map(option => (
            <button type="button" key={option.value} aria-pressed={option.value === value} onClick={event => {
              event.currentTarget.closest<HTMLElement>(".library-filter-menu")?.hidePopover();
              onChange(option.value);
              trigger.current?.focus();
            }}>
              <span className="library-filter-option-label">
                {showIcons && (option.icon ? <img src={option.icon} alt="" /> : <Layers3 size={15} aria-hidden="true" />)}
                {option.label}
              </span>
              {option.value === value && <Check size={14} />}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
