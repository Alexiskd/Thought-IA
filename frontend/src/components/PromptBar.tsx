import type { ChangeEvent } from 'react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows: number;
  examples: string[];
  onExample: (text: string) => void;
  typing: boolean;
}

export function PromptBar({ value, onChange, placeholder, rows, examples, onExample, typing }: Props) {
  return (
    <div className="prompt">
      <textarea
        autoFocus
        rows={rows}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
      />
      <div className="prompt-foot">
        <div className="examples">
          {examples.map((ex) => (
            <button key={ex} type="button" onClick={() => onExample(ex)} disabled={typing}>
              {ex.length > 46 ? ex.slice(0, 44) + '…' : ex}
            </button>
          ))}
        </div>
        <span className="hint">Chaque mot relance le rendu · aucune touche Entrée</span>
      </div>
    </div>
  );
}
