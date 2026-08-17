import { useId, useRef, type RefObject } from 'react'

export interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  label?: string
  hint?: string
  placeholder?: string
  /** Exposed so a keyboard shortcut elsewhere can move focus here. */
  inputRef?: RefObject<HTMLInputElement | null>
}

/**
 * A labelled search input with a clear button.
 *
 * Clearing returns focus to the input rather than leaving it on a button that
 * has just disappeared, which would otherwise drop the keyboard user back to
 * the top of the document.
 */
export function SearchField({
  value,
  onChange,
  label = 'Search shipments',
  hint = 'Reference, customer, carrier or city. Terms are combined.',
  placeholder = 'e.g. atlas rotterdam',
  inputRef,
}: SearchFieldProps) {
  const inputId = useId()
  const hintId = useId()
  const fallbackRef = useRef<HTMLInputElement>(null)
  const resolvedRef = inputRef ?? fallbackRef

  return (
    <div className="search-field">
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      <div className="search-field__control">
        <span className="search-field__icon" aria-hidden="true">
          ⌕
        </span>
        <input
          id={inputId}
          ref={resolvedRef}
          type="search"
          className="search-field__input"
          value={value}
          placeholder={placeholder}
          aria-describedby={hintId}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
        {value.length > 0 ? (
          <button
            type="button"
            className="search-field__clear"
            aria-label="Clear search"
            onClick={() => {
              onChange('')
              resolvedRef.current?.focus()
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        ) : null}
      </div>
      <p className="field-hint" id={hintId}>
        {hint}
      </p>
    </div>
  )
}
