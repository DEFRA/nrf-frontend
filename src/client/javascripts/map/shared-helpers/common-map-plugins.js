import createMapStylesPlugin from '@defra/interactive-map/plugins/map-styles'
import createScaleBarPlugin from '@defra/interactive-map/plugins/scale-bar'
import createMapKeyPlugin from '@defra/interactive-map/plugins/map-key'
import { getMapStyles } from './styles.js'
import { createMapDatasetsPlugin } from './datasets.js'

/** @typedef {[number, number, number, number]} MapBounds - [west, south, east, north] */

/** @typedef {[number, number]} MapCenter - [longitude, latitude] */

/**
 * What a page's createInteractiveMap needs to build its boundary map.
 * @typedef {object} BoundaryMapParams
 * @property {ReturnType<typeof getMapStyles>} mapStyles
 * @property {NonNullable<ConstructorParameters<typeof import('@defra/interactive-map').InteractiveMap>[1]>['plugins']} plugins
 * @property {MapBounds|null} bounds
 * @property {MapCenter|null} center
 */

export function createCommonMapPlugins() {
  const mapStyles = getMapStyles()
  const datasetsPlugin = createMapDatasetsPlugin()

  const mapKeyPlugin = createMapKeyPlugin()
  const mapStylesPlugin = createMapStylesPlugin({ mapStyles })
  const scaleBarPlugin = createScaleBarPlugin({ units: 'metric' })

  return {
    mapStyles,
    datasetsPlugin,
    mapKeyPlugin,
    mapStylesPlugin,
    scaleBarPlugin
  }
}
