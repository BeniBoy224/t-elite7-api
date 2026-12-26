import config from '@adonisjs/core/services/config'
import type features from '#config/features'

export type Features = typeof features

/** Which features are switched on (see config/features.ts). */
export const allFeatures = (): Features => config.get<Features>('features')

export const featureOn = (name: keyof Features) => allFeatures()[name]
