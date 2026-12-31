'use client'
import { useEffect, useState } from 'react'
import { BUY_QUERY, LANDING_RELEASE_ID } from './site'

// Er man sendt til login eller oprettelse af konto fra en købsknap? Så skal man tilbage til købet bagefter.
export function useBuyIntent() {
  const [buying, setBuying] = useState(false)
  useEffect(() => {
    setBuying(Boolean(LANDING_RELEASE_ID) && window.location.search === BUY_QUERY)
  }, [])
  return { buying, query: buying ? BUY_QUERY : '', next: buying ? '/#buy' : '/' }
}
