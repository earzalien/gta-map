'use client'

import 'ol/ol.css'

import { useEffect, useRef } from 'react'
import OlMap from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import XYZ from 'ol/source/XYZ'
import TileGrid from 'ol/tilegrid/TileGrid'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import Projection from 'ol/proj/Projection'
import { addProjection } from 'ol/proj'
import { defaults as defaultControls, ScaleLine } from 'ol/control'
import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style'

import {
  MAP_EXTENT,
  MAX_ZOOM,
  MIN_ZOOM,
  RESOLUTIONS,
  TILE_SIZE,
  WATER_COLOR,
  tileUrl,
} from '@/lib/map-config'
import { categoryColor, type Place } from '@/lib/places'

const PROJECTION = new Projection({
  code: 'GTA:WORLD',
  units: 'm',
  extent: MAP_EXTENT,
  global: false,
})
addProjection(PROJECTION)

type Props = {
  places: Place[]
  visible: Set<string>
  found: Set<string>
  selectedId: string | null
  onSelect: (place: Place | null) => void
  onReady?: (api: { zoomBy: (delta: number) => void; fit: () => void }) => void
}

const styleCache = new Map<string, Style>()

function markerStyle(color: string, size: number, dim: boolean, selected: boolean) {
  const key = `${color}|${size}|${dim}|${selected}`
  const cached = styleCache.get(key)
  if (cached) return cached

  const style = new Style({
    image: new CircleStyle({
      radius: selected ? size + 3 : size,
      fill: new Fill({ color: dim ? `${color}55` : color }),
      stroke: new Stroke({
        color: selected ? '#ffffff' : 'rgba(0,0,0,0.55)',
        width: selected ? 3 : 1.25,
      }),
    }),
    zIndex: selected ? 3 : 1,
  })
  styleCache.set(key, style)
  return style
}

export default function MapCanvas({
  places,
  visible,
  found,
  selectedId,
  onSelect,
  onReady,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<OlMap | null>(null)
  const layerRef = useRef<VectorLayer | null>(null)

  // Valeurs lues par la fonction de style : on passe par des refs pour ne pas
  // recréer la carte à chaque changement.
  const placesRef = useRef(places)
  const foundRef = useRef(found)
  const selectedIdRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const onReadyRef = useRef(onReady)
  placesRef.current = places
  foundRef.current = found
  selectedIdRef.current = selectedId
  onSelectRef.current = onSelect
  onReadyRef.current = onReady

  // Initialisation de la carte (une seule fois).
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const tileGrid = new TileGrid({
      extent: MAP_EXTENT,
      origin: [MAP_EXTENT[0], MAP_EXTENT[3]],
      resolutions: RESOLUTIONS,
      tileSize: TILE_SIZE,
    })

    const tiles = new TileLayer({
      source: new XYZ({
        tileGrid,
        projection: PROJECTION,
        crossOrigin: 'anonymous',
        tileUrlFunction: (coord) => tileUrl(coord[0], coord[1], coord[2]),
        transition: 120,
      }),
      background: WATER_COLOR,
    })

    const layer = new VectorLayer({
      source: new VectorSource(),
      style: (feature) => {
        const place = feature.get('place') as Place
        const resolution = mapRef.current?.getView().getResolution() ?? RESOLUTIONS[2]
        const base = resolution < 0.6 ? 8 : resolution < 2.7 ? 6.5 : 5
        // Les bâtiments sans type (75 % des lieux) restent une texture de fond.
        const size = place.c === 'building' ? base * 0.55 : base
        return markerStyle(
          categoryColor(place.c),
          size,
          foundRef.current.has(place.i),
          place.i === selectedIdRef.current,
        )
      },
    })
    layerRef.current = layer

    const map = new OlMap({
      target: containerRef.current,
      layers: [tiles, layer],
      controls: defaultControls({ zoom: false, rotate: false }).extend([
        new ScaleLine({ bar: false }),
      ]),
      view: new View({
        projection: PROJECTION,
        center: [0, 0],
        extent: MAP_EXTENT,
        resolutions: RESOLUTIONS,
        resolution: RESOLUTIONS[2],
        minResolution: RESOLUTIONS[MAX_ZOOM],
        maxResolution: RESOLUTIONS[MIN_ZOOM],
        smoothExtentConstraint: true,
      }),
    })
    mapRef.current = map

    map.getView().fit(MAP_EXTENT, { padding: [24, 24, 24, 24] })

    onReadyRef.current?.({
      zoomBy: (delta) => {
        const view = map.getView()
        view.animate({ zoom: (view.getZoom() ?? 2) + delta, duration: 200 })
      },
      fit: () => map.getView().fit(MAP_EXTENT, { padding: [24, 24, 24, 24], duration: 300 }),
    })

    map.on('singleclick', (event) => {
      const hit = map.forEachFeatureAtPixel(event.pixel, (f) => f, {
        hitTolerance: 7,
        layerFilter: (l) => l === layerRef.current,
      })
      onSelectRef.current(hit ? ((hit.get('place') as Place) ?? null) : null)
    })

    map.on('pointermove', (event) => {
      if (event.dragging) return
      const hit = map.forEachFeatureAtPixel(event.pixel, (f) => f, {
        hitTolerance: 7,
        layerFilter: (l) => l === layerRef.current,
      })
      if (containerRef.current) containerRef.current.style.cursor = hit ? 'pointer' : ''
    })

    const observer = new ResizeObserver(() => map.updateSize())
    observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      map.setTarget(undefined)
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  // Reconstruction des entités quand les lieux ou les filtres changent.
  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    const features = places
      .filter((p) => visible.has(p.c))
      .map((place) => {
        const feature = new Feature({ geometry: new Point([place.x, place.y]) })
        feature.set('place', place)
        feature.setId(place.i)
        return feature
      })
    const source = layer.getSource()
    if (!source) return
    source.clear(true)
    source.addFeatures(features)
  }, [places, visible])

  // Rafraîchissement du rendu quand les marques « trouvé » ou la sélection changent.
  useEffect(() => {
    layerRef.current?.changed()
  }, [found, selectedId])

  // Recentrage sur le lieu sélectionné.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedId) return
    const place = placesRef.current.find((p) => p.i === selectedId)
    if (!place) return
    const view = map.getView()
    view.animate({
      center: [place.x, place.y],
      resolution: Math.min(view.getResolution() ?? 1, RESOLUTIONS[4]),
      duration: 350,
    })
  }, [selectedId])

  return <div ref={containerRef} className="h-full w-full" aria-label="Carte interactive" />
}
