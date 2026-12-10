'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * Petit magasin local : tout l'état utilisateur vit dans localStorage.
 * Aucun compte, aucune requête serveur.
 */

const PREFIX = 'gta-map:'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(PREFIX + key, value)
  } catch {
    /* stockage indisponible (navigation privée, quota) */
  }
}

/** Accès brut, pour les valeurs dont la forme ne justifie pas un hook. */
export function readRaw(key: string): string | null {
  return read(key)
}

export function writeRaw(key: string, value: string) {
  write(key, value)
}

/** Recherche tolérante : sans accents, sans casse, tous les mots présents. */
export function matchesQuery(haystack: string, query: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const target = norm(haystack)
  return norm(query)
    .split(' ')
    .filter(Boolean)
    .every((token) => target.includes(token))
}

/** Ensemble d'identifiants persisté (« trouvés », favoris…). */
export function usePersistentSet(key: string) {
  const [value, setValue] = useState<Set<string>>(new Set())
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const raw = read(key)
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setValue(new Set(parsed.filter((v) => typeof v === 'string')))
      } catch {
        /* donnée corrompue : on repart d'un ensemble vide */
      }
    }
    setHydrated(true)
  }, [key])

  const toggle = useCallback(
    (id: string) => {
      setValue((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        write(key, JSON.stringify([...next]))
        return next
      })
    },
    [key],
  )

  const clear = useCallback(() => {
    setValue(new Set())
    write(key, '[]')
  }, [key])

  const replace = useCallback(
    (ids: string[]) => {
      const next = new Set(ids)
      setValue(next)
      write(key, JSON.stringify([...next]))
    },
    [key],
  )

  return { value, toggle, clear, replace, hydrated }
}

/** Dictionnaire persisté (notes par lieu, par exemple). */
export function usePersistentRecord<T>(key: string) {
  const [value, setValue] = useState<Record<string, T>>({})

  useEffect(() => {
    const raw = read(key)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        setValue(parsed as Record<string, T>)
      }
    } catch {
      /* ignore */
    }
  }, [key])

  const set = useCallback(
    (id: string, next: T | null) => {
      setValue((prev) => {
        const copy = { ...prev }
        if (next === null) delete copy[id]
        else copy[id] = next
        write(key, JSON.stringify(copy))
        return copy
      })
    },
    [key],
  )

  const replace = useCallback(
    (next: Record<string, T>) => {
      setValue(next)
      write(key, JSON.stringify(next))
    },
    [key],
  )

  return { value, set, replace }
}

/** Liste d'objets persistée (repères personnels). */
export function usePersistentArray<T extends { i: string }>(key: string) {
  const [value, setValue] = useState<T[]>([])

  useEffect(() => {
    const raw = read(key)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) setValue(parsed as T[])
    } catch {
      /* ignore */
    }
  }, [key])

  const replace = useCallback(
    (next: T[]) => {
      setValue(next)
      write(key, JSON.stringify(next))
    },
    [key],
  )

  return { value, replace }
}

/** Valeur simple persistée (réglages). */
export function usePersistentValue<T>(key: string, fallback: T) {
  const [value, setValueState] = useState<T>(fallback)

  useEffect(() => {
    const raw = read(key)
    if (raw === null) return
    try {
      setValueState(JSON.parse(raw) as T)
    } catch {
      /* ignore */
    }
  }, [key])

  const setValue = useCallback(
    (next: T) => {
      setValueState(next)
      write(key, JSON.stringify(next))
    },
    [key],
  )

  return [value, setValue] as const
}

export const STORAGE_KEYS = {
  found: 'found',
  favorites: 'favorites',
  favoritesOnly: 'favorites-only',
  status: 'status-filter',
  order: 'panel-order',
  visible: 'visible-categories',
  notes: 'notes',
  custom: 'custom-markers',
} as const
