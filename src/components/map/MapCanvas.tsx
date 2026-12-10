'use client'

import 'ol/ol.css'

import { useEffect, useRef } from 'react'
import OlMap from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Cluster from 'ol/source/Cluster'
import XYZ from 'ol/source/XYZ'
import TileGrid from 'ol/tilegrid/TileGrid'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import LineString from 'ol/geom/LineString'
import Projection from 'ol/proj/Projection'
import { addProjection } from 'ol/proj'
import { defaults as defaultControls, ScaleLine } from 'ol/control'
import { defaults as defaultInteractions } from 'ol/interaction'
import { Circle as CircleStyle, Fill, Icon, Stroke, Style, Text } from 'ol/style'
import { boundingExtent } from 'ol/extent'

import {
  MAP_EXTENT,
  MAX_ZOOM,
  MIN_ZOOM,
  RESOLUTIONS,
  TILE_SIZE,
  WATER_COLOR,
  tileUrl,
} from '@/lib/map-config'
import { categoryColor, markerIconSrc, type Place } from '@/lib/places'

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
  measureMode?: boolean
  pickMode?: boolean
  onSelect: (place: Place | null) => void
  onPick?: (coordinate: [number, number]) => void
  onMeasure?: (distance: number | null) => void
  onReady?: (api: {
    zoomBy: (delta: number) => void
    fit: () => void
    resetNorth: () => void
    centerOn: (x: number, y: number) => void
    tileUrlsForView: (maxZoom: number) => string[]
  }) => void
  onRotation?: (radians: number) => void
}

/** Taille à l'écran (px CSS) selon le zoom. */
function sizeFor(resolution: number, isBuilding: boolean): number {
  const base = resolution < 0.6 ? 30 : resolution < 2.7 ? 24 : resolution < 8 ? 18 : 15
  return isBuilding ? Math.round(base * 0.75) : base
}

const styleCache = new Map<string, Style>()
const clusterCache = new Map<string, Style>()

function markerStyle(
  category: string,
  size: number,
  found: boolean,
  selected: boolean,
  above: boolean,
) {
  const key = `${category}|${size}|${found}|${selected}`
  const cached = styleCache.get(key)
  if (cached) return cached

  const style = new Style({
    image: new Icon({
      src: markerIconSrc(category),
      // L'image source fait 96 px de côté (48 px CSS en @2x).
      scale: (selected ? size + 8 : size) / 96,
      anchor: [0.5, 0.5],
      opacity: found ? 0.4 : 1,
    }),
    zIndex: selected ? 30 : above ? 20 : 10,
  })
  styleCache.set(key, style)
  return style
}

function clusterStyle(count: number, color: string) {
  // La clé inclut le nombre exact : le style porte le texte, un cache par
  // tranche réutiliserait le libellé du premier amas créé.
  const bucket = count < 10 ? count : count < 100 ? 10 : 100
  const key = `${count}|${color}`
  const cached = clusterCache.get(key)
  if (cached) return cached

  const radius = bucket < 10 ? 13 : bucket < 100 ? 16 : 19
  const style = new Style({
    image: new CircleStyle({
      radius,
      fill: new Fill({ color: 'rgba(11, 18, 32, 0.88)' }),
      stroke: new Stroke({ color, width: 3 }),
    }),
    text: new Text({
      text: String(count),
      font: '600 12px ui-sans-serif, system-ui, sans-serif',
      fill: new Fill({ color: '#ffffff' }),
    }),
    zIndex: 15,
  })
  clusterCache.set(key, style)
  return style
}

function formatDistance(units: number) {
  // Le moteur de GTA travaille en mètres : 1 unité = 1 m.
  return units < 1000 ? `${Math.round(units)} m` : `${(units / 1000).toFixed(1)} km`
}

export default function MapCanvas({
  places,
  visible,
  found,
  selectedId,
  measureMode = false,
  pickMode = false,
  onSelect,
  onMeasure,
  onPick,
  onReady,
  onRotation,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<OlMap | null>(null)
  const layerRef = useRef<VectorLayer | null>(null)
  const measureLayerRef = useRef<VectorLayer | null>(null)
  const measurePointsRef = useRef<number[][]>([])
  const measureModeRef = useRef(measureMode)
  const pickModeRef = useRef(pickMode)
  const onPickRef = useRef(onPick)

  // Valeurs lues par les fonctions de style et d'événement : refs.
  const placesRef = useRef(places)
  const foundRef = useRef(found)
  const selectedIdRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const onMeasureRef = useRef(onMeasure)
  const onReadyRef = useRef(onReady)
  const onRotationRef = useRef(onRotation)
  // Affectation dans un effet : les règles React interdisent d'écrire une ref
  // pendant le rendu. Les gestionnaires d'événements lisent la valeur du
  // dernier rendu validé, ce qui suffit (ils s'exécutent après la peinture).
  useEffect(() => {
    placesRef.current = places
    foundRef.current = found
    selectedIdRef.current = selectedId
    onSelectRef.current = onSelect
    onMeasureRef.current = onMeasure
    onReadyRef.current = onReady
    onRotationRef.current = onRotation
    measureModeRef.current = measureMode
    pickModeRef.current = pickMode
    onPickRef.current = onPick
  })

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

    const clusters = new Cluster({
      source: new VectorSource(),
      distance: 46,
      minDistance: 0,
    })

    const layer = new VectorLayer({
      source: clusters,
      style: (feature) => {
        const inner = feature.get('features') as Feature[] | undefined
        if (inner && inner.length > 1) {
          const first = inner[0].get('place') as Place
          return clusterStyle(inner.length, categoryColor(first.c))
        }
        const single = inner ? inner[0] : feature
        const place = single.get('place') as Place
        if (!place) return undefined
        const resolution = mapRef.current?.getView().getResolution() ?? RESOLUTIONS[2]
        const isBuilding = place.c === 'building'
        return markerStyle(
          place.c,
          sizeFor(resolution, isBuilding),
          foundRef.current.has(place.i),
          place.i === selectedIdRef.current,
          !isBuilding,
        )
      },
    })
    layerRef.current = layer

    // Couche de mesure
    const measureLayer = new VectorLayer({
      source: new VectorSource(),
      style: (feature) => {
        const geometry = feature.getGeometry()
        if (geometry instanceof LineString) {
          return new Style({
            stroke: new Stroke({ color: '#f97316', width: 3, lineDash: [8, 6] }),
          })
        }
        if (feature.get('label')) {
          return new Style({
            image: new CircleStyle({ radius: 0 }),
            text: new Text({
              text: String(feature.get('label')),
              font: '600 13px ui-sans-serif, system-ui, sans-serif',
              fill: new Fill({ color: '#ffffff' }),
              stroke: new Stroke({ color: 'rgba(11,18,32,0.9)', width: 4 }),
            }),
          })
        }
        return new Style({
          image: new CircleStyle({
            radius: 6,
            fill: new Fill({ color: '#f97316' }),
            stroke: new Stroke({ color: '#ffffff', width: 2 }),
          }),
        })
      },
      zIndex: 40,
    })
    measureLayerRef.current = measureLayer

    const map = new OlMap({
      target: containerRef.current,
      layers: [tiles, layer, measureLayer],
      // Le pincement à deux doigts servait aussi à tourner la carte : c'est la
      // cause des rotations involontaires pendant un zoom. La rotation reste
      // possible au clavier/Alt+Maj, et le bouton boussole la remet à zéro.
      interactions: defaultInteractions({ pinchRotate: false }),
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

    // Le regroupement se relâche quand on zoome : amas larges au niveau de l'État,
    // puis marqueurs individuels dès qu'on arrive au quartier.
    const applyClusterDistance = () => {
      const res = map.getView().getResolution() ?? RESOLUTIONS[2]
      const distance = res > 8 ? 96 : res > 2.7 ? 32 : 0
      clusters.updateDistance(distance, 0)
    }
    applyClusterDistance()
    map.on('moveend', applyClusterDistance)
    map.getView().on('change:rotation', () => {
      onRotationRef.current?.(map.getView().getRotation() ?? 0)
    })

    map.getView().fit(MAP_EXTENT, { padding: [24, 24, 24, 24] })

    onReadyRef.current?.({
      zoomBy: (delta) => {
        const view = map.getView()
        view.animate({ zoom: (view.getZoom() ?? 2) + delta, duration: 200 })
      },
      fit: () => map.getView().fit(MAP_EXTENT, { padding: [24, 24, 24, 24], duration: 300 }),
      resetNorth: () => map.getView().animate({ rotation: 0, duration: 250 }),
      centerOn: (x, y) =>
        map.getView().animate({
          center: [x, y],
          resolution: Math.min(map.getView().getResolution() ?? RESOLUTIONS[4], RESOLUTIONS[4]),
          duration: 400,
        }),
      // Liste des tuiles couvrant la vue courante, pour le préchargement hors ligne.
      tileUrlsForView: (maxZoom: number) => {
        const view = map.getView()
        const extent = view.calculateExtent(map.getSize())
        const urls: string[] = []
        for (let z = MIN_ZOOM; z <= Math.min(maxZoom, MAX_ZOOM); z++) {
          const range = tileGrid.getTileRangeForExtentAndZ(extent, z)
          for (let x = range.minX; x <= range.maxX; x++) {
            for (let y = range.minY; y <= range.maxY; y++) {
              urls.push(tileUrl(z, x, y))
            }
          }
        }
        return urls
      },
    })

    map.on('singleclick', (event) => {
      // Mode « placer un repère ».
      if (pickModeRef.current) {
        onPickRef.current?.(event.coordinate as [number, number])
        return
      }

      // Mode mesure : on pose deux points.
      if (measureModeRef.current) {
        const points = measurePointsRef.current
        if (points.length >= 2) {
          points.length = 0
          measureLayer.getSource()?.clear(true)
        }
        points.push(event.coordinate)
        const source = measureLayer.getSource()
        if (!source) return

        source.clear(true)
        for (const p of points) {
          const dot = new Feature({ geometry: new Point(p) })
          dot.set('label', null)
          source.addFeature(dot)
        }
        if (points.length === 2) {
          const line = new LineString(points)
          source.addFeature(new Feature({ geometry: line }))
          const [ax, ay] = points[0]
          const [bx, by] = points[1]
          const distance = Math.hypot(bx - ax, by - ay)
          const mid = new Feature({ geometry: new Point(line.getCoordinateAt(0.5)) })
          mid.set('label', formatDistance(distance))
          source.addFeature(mid)
          onMeasureRef.current?.(distance)
        } else {
          onMeasureRef.current?.(null)
        }
        return
      }

      const hit = map.forEachFeatureAtPixel(event.pixel, (f) => f, {
        hitTolerance: 8,
        layerFilter: (l) => l === layerRef.current,
      })
      if (!hit) {
        onSelectRef.current(null)
        return
      }
      const inner = hit.get('features') as Feature[] | undefined
      if (inner && inner.length > 1) {
        // Zoom sur l'amas.
        const extent = boundingExtent(
          inner.map((f) => (f.getGeometry() as Point).getCoordinates()),
        )
        map.getView().fit(extent, { duration: 300, maxZoom: MAX_ZOOM, padding: [80, 80, 80, 80] })
        return
      }
      const single = inner ? inner[0] : hit
      onSelectRef.current((single.get('place') as Place) ?? null)
    })

    map.on('pointermove', (event) => {
      if (event.dragging) return
      const hit = map.forEachFeatureAtPixel(event.pixel, (f) => f, {
        hitTolerance: 8,
        layerFilter: (l) => l === layerRef.current,
      })
      if (containerRef.current) {
        containerRef.current.style.cursor =
          measureModeRef.current || pickModeRef.current ? 'crosshair' : hit ? 'pointer' : ''
      }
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

  // Préchargement des icônes : évite un premier rendu sans marqueurs.
  useEffect(() => {
    let cancelled = false
    const categories = [...new Set(places.map((p) => p.c))]
    Promise.all(
      categories.map(
        (c) =>
          new Promise<void>((resolve) => {
            const img = new Image()
            img.onload = () => resolve()
            img.onerror = () => resolve()
            img.src = markerIconSrc(c)
          }),
      ),
    ).then(() => {
      if (!cancelled) layerRef.current?.changed()
    })
    return () => {
      cancelled = true
    }
  }, [places])

  // Reconstruction des entités quand les lieux ou les filtres changent.
  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    const started = performance.now()

    const features = places
      .filter((p) => visible.has(p.c))
      .map((place) => {
        const feature = new Feature({ geometry: new Point([place.x, place.y]) })
        feature.set('place', place)
        feature.setId(place.i)
        return feature
      })

    const clusterSource = layer.getSource() as Cluster
    const inner = clusterSource.getSource()
    if (!inner) return
    inner.clear(true)
    inner.addFeatures(features)

    const ms = Math.round(performance.now() - started)
    console.info(`[carte] ${features.length} marqueurs construits en ${ms} ms`)
    // Exposé pour le test de fumée (scripts/smoke.mjs).
    ;(window as unknown as { __lastMarkerBuild?: number }).__lastMarkerBuild = ms
  }, [places, visible])

  // Rafraîchissement quand les marques « trouvé » ou la sélection changent.
  useEffect(() => {
    layerRef.current?.changed()
  }, [found, selectedId])

  // Sortie du mode mesure : on efface le tracé.
  useEffect(() => {
    if (measureMode) return
    measurePointsRef.current = []
    measureLayerRef.current?.getSource()?.clear(true)
    onMeasureRef.current?.(null)
  }, [measureMode])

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
