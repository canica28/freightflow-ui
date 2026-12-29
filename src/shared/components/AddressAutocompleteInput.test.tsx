import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddressAutocompleteInput } from './AddressAutocompleteInput'
import * as googleMaps from '../utils/googleMaps'

vi.mock('../utils/googleMaps')

describe('AddressAutocompleteInput', () => {
  it('works as a standard input when Google Maps API key is not configured', async () => {
    vi.mocked(googleMaps.loadGooglePlacesLibrary).mockResolvedValueOnce(null)
    const onChange = vi.fn()

    render(
      <AddressAutocompleteInput
        label="Pickup address / city"
        value=""
        onChange={onChange}
      />,
    )

    fireEvent.change(screen.getByLabelText('Pickup address / city'), {
      target: { value: 'Brampton, ON' },
    })
    expect(onChange).toHaveBeenCalledWith('Brampton, ON')
  })

  it('populates formatted_address when a Google Places suggestion is selected', async () => {
    let placeChangedHandler: (() => void) | undefined
    const MockAutocomplete = vi.fn(function (this: unknown) {
      return {
        addListener: (_event: string, handler: () => void) => {
          placeChangedHandler = handler
          return { remove: vi.fn() }
        },
        getPlace: () => ({ formatted_address: '100 Queen St W, Toronto, ON M5H 2N2, Canada' }),
      }
    })
    vi.mocked(googleMaps.loadGooglePlacesLibrary).mockResolvedValueOnce({
      Autocomplete: MockAutocomplete as unknown as NonNullable<
        Awaited<ReturnType<typeof googleMaps.loadGooglePlacesLibrary>>
      >['Autocomplete'],
    })

    const onChange = vi.fn()
    render(
      <AddressAutocompleteInput
        label="Delivery address / city"
        value=""
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(MockAutocomplete).toHaveBeenCalled()
    })
    placeChangedHandler?.()

    expect(onChange).toHaveBeenCalledWith('100 Queen St W, Toronto, ON M5H 2N2, Canada')
  })
})
