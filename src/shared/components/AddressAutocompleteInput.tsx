import { useEffect, useRef } from 'react'
import { FormField } from './FormComponents'
import { loadGooglePlacesLibrary } from '../utils/googleMaps'

export interface AddressAutocompleteInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  error?: string
  id?: string
}

export function AddressAutocompleteInput({
  label,
  value,
  onChange,
  placeholder = 'Start typing an address or city',
  required,
  error,
  id,
}: AddressAutocompleteInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    let active = true
    let listener: { remove?: () => void } | null = null

    void loadGooglePlacesLibrary().then((places) => {
      if (!active || !places || !inputRef.current) return
      const autocomplete = new places.Autocomplete(inputRef.current, {
        types: ['geocode'],
        fields: ['formatted_address', 'name'],
      })
      listener = autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace()
        const resolved = place.formatted_address || place.name
        if (resolved) {
          onChangeRef.current(resolved)
        }
      })
    })

    return () => {
      active = false
      listener?.remove?.()
    }
  }, [])

  return (
    <FormField label={label} htmlFor={id} error={error}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        autoComplete="off"
        className={error ? 'ff-input ff-input-error' : 'ff-input'}
        placeholder={placeholder}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </FormField>
  )
}
