import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export interface MenuOption {
  id: string;
  name: string;
  hint?: string;
}

interface Props {
  label: string;
  value: string;
  options: MenuOption[];
  className?: string;
  onChoose: (id: string) => void;
}

/** A dropdown in the style of the machine. It follows the same keys as the one of the system. */
export function Menu({ label, value, options, className = "", onChoose }: Props) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const chosen = options.findIndex((option) => option.id === value);
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(chosen);
  const typed = useRef({ text: "", at: 0 });

  useEffect(() => {
    if (isOpen) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [isOpen, active]);

  const show = () => {
    setActive(chosen);
    setOpen(true);
  };
  const choose = (index: number) => {
    setOpen(false);
    const option = options[index];
    if (option) onChoose(option.id);
  };
  const find = (letter: string, now: number) => {
    const text = now - typed.current.at < 700 ? typed.current.text + letter : letter;
    typed.current = { text, at: now };
    const found = options.findIndex(({ name }) => name.toLowerCase().startsWith(text.toLowerCase()));
    if (found >= 0) setActive(found);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (!isOpen) {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) return;
      show();
    } else if (key === "ArrowDown") setActive(Math.min(options.length - 1, active + 1));
    else if (key === "ArrowUp") setActive(Math.max(0, active - 1));
    else if (key === "Home") setActive(0);
    else if (key === "End") setActive(options.length - 1);
    else if (key === "Enter" || key === " ") choose(active);
    else if (key === "Escape") setOpen(false);
    else if (key.length === 1) find(key, event.timeStamp);
    else return;
    event.preventDefault();
  };

  return (
    <div className={`menu ${className}`}>
      <span id={`${id}-label`} className="menu-label">
        {label}
      </span>
      <button
        type="button"
        role="combobox"
        aria-labelledby={`${id}-label`}
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-activedescendant={isOpen ? `${id}-${active}` : undefined}
        className="menu-button"
        onClick={(event) => {
          // Safari does not focus a pressed button, and without the focus the list would never close.
          event.currentTarget.focus();
          if (isOpen) setOpen(false);
          else show();
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        {options[chosen]?.name}
      </button>
      <div
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-labelledby={`${id}-label`}
        className="menu-list"
        hidden={!isOpen}
      >
        {options.map((option, index) => (
          <div
            key={option.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === active}
            className="menu-option"
            onPointerMove={() => setActive(index)}
            // Choosing on press would lose the focus of the button, and with it the list.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => choose(index)}
          >
            {option.name}
            {option.hint && <span>{option.hint}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
