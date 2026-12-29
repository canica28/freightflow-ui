export interface GooglePlaceResult {
  formatted_address?: string
  name?: string
}

export interface GoogleAutocompleteInstance {
  addListener: (eventName: string, handler: () => void) => { remove?: () => void }
  getPlace: () => GooglePlaceResult
}

interface GoogleMapsPlacesLibrary {
  Autocomplete: new (
    input: HTMLInputElement,
    options?: { types?: string[]; fields?: string[] },
  ) => GoogleAutocompleteInstance
}

interface GoogleWindow extends Window {
  google?: {
    maps?: {
      importLibrary?: (name: string) => Promise<unknown>
      places?: GoogleMapsPlacesLibrary
    }
  }
}

let loadPromise: Promise<GoogleMapsPlacesLibrary | null> | null = null

export function loadGooglePlacesLibrary(
  apiKey?: string,
): Promise<GoogleMapsPlacesLibrary | null> {
  const key = (apiKey ?? import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim()
  if (!key) {
    return Promise.resolve(null)
  }

  const win = window as GoogleWindow
  if (win.google?.maps?.places?.Autocomplete) {
    return Promise.resolve(win.google.maps.places)
  }

  if (loadPromise) {
    return loadPromise
  }

  loadPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-google-maps-places="true"]',
    )
    const onReady = async () => {
      try {
        if (win.google?.maps?.places?.Autocomplete) {
          resolve(win.google.maps.places)
          return
        }
        if (win.google?.maps?.importLibrary) {
          const lib = (await win.google.maps.importLibrary('places')) as
            | GoogleMapsPlacesLibrary
            | undefined
          if (lib?.Autocomplete) {
            resolve(lib)
            return
          }
        }
      } catch {
        // fall back gracefully if Google Maps fails to initialize
      }
      resolve(null)
    }

    if (existing) {
      existing.addEventListener('load', () => void onReady(), { once: true })
      existing.addEventListener('error', () => resolve(null), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places`
    script.async = true
    script.defer = true
    script.dataset.googleMapsPlaces = 'true'
    script.onload = () => void onReady()
    script.onerror = () => resolve(null)
    document.head.appendChild(script)
  })

  return loadPromise
}
