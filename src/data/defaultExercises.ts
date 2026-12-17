import catalog from './exercises_unificado-v2.json' with { type: 'json' };
import { CatalogAppConfig, Exercise } from '../types';

export const CATALOG_SCHEMA_VERSION: number = catalog.schemaVersion;
export const CATALOG_VERSION: string = catalog.catalogVersion;
export const APP_CONFIG: CatalogAppConfig = catalog.appConfig as CatalogAppConfig;

export const DEFAULT_EXERCISES: Exercise[] = catalog.exercises as Exercise[];
