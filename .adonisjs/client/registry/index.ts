/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'auth.login': {
    methods: ["POST"],
    pattern: '/api/v1/auth/login',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"login"]],
    types: placeholder as Registry['auth.login']['types'],
  },
  'health': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/health',
    tokens: [[0,"api"],[0,"v1"],[0,"health"]],
    types: placeholder as Registry['health']['types'],
  },
  'auth.me': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/auth/me',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"me"]],
    types: placeholder as Registry['auth.me']['types'],
  },
  'auth.logout': {
    methods: ["POST"],
    pattern: '/api/v1/auth/logout',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"logout"]],
    types: placeholder as Registry['auth.logout']['types'],
  },
  'auth.refresh': {
    methods: ["POST"],
    pattern: '/api/v1/auth/refresh',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"refresh"]],
    types: placeholder as Registry['auth.refresh']['types'],
  },
  'auth.password': {
    methods: ["PUT"],
    pattern: '/api/v1/auth/password',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"password"]],
    types: placeholder as Registry['auth.password']['types'],
  },
  'users.names': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/users/names',
    tokens: [[0,"api"],[0,"v1"],[0,"users"],[0,"names"]],
    types: placeholder as Registry['users.names']['types'],
  },
  'permissions.catalogue': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/permissions/catalogue',
    tokens: [[0,"api"],[0,"v1"],[0,"permissions"],[0,"catalogue"]],
    types: placeholder as Registry['permissions.catalogue']['types'],
  },
  'users.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/users',
    tokens: [[0,"api"],[0,"v1"],[0,"users"]],
    types: placeholder as Registry['users.index']['types'],
  },
  'users.store': {
    methods: ["POST"],
    pattern: '/api/v1/users',
    tokens: [[0,"api"],[0,"v1"],[0,"users"]],
    types: placeholder as Registry['users.store']['types'],
  },
  'users.update': {
    methods: ["PUT"],
    pattern: '/api/v1/users/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['users.update']['types'],
  },
  'users.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/users/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['users.destroy']['types'],
  },
  'users.permissions': {
    methods: ["PUT"],
    pattern: '/api/v1/users/:id/permissions',
    tokens: [[0,"api"],[0,"v1"],[0,"users"],[1,"id"],[0,"permissions"]],
    types: placeholder as Registry['users.permissions']['types'],
  },
  'groups.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/groups',
    tokens: [[0,"api"],[0,"v1"],[0,"groups"]],
    types: placeholder as Registry['groups.index']['types'],
  },
  'groups.store': {
    methods: ["POST"],
    pattern: '/api/v1/groups',
    tokens: [[0,"api"],[0,"v1"],[0,"groups"]],
    types: placeholder as Registry['groups.store']['types'],
  },
  'groups.update': {
    methods: ["PUT"],
    pattern: '/api/v1/groups/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"groups"],[1,"id"]],
    types: placeholder as Registry['groups.update']['types'],
  },
  'groups.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/groups/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"groups"],[1,"id"]],
    types: placeholder as Registry['groups.destroy']['types'],
  },
  'audit.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/audit-logs',
    tokens: [[0,"api"],[0,"v1"],[0,"audit-logs"]],
    types: placeholder as Registry['audit.index']['types'],
  },
  'scan': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/scan/:code',
    tokens: [[0,"api"],[0,"v1"],[0,"scan"],[1,"code"]],
    types: placeholder as Registry['scan']['types'],
  },
  'products.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products',
    tokens: [[0,"api"],[0,"v1"],[0,"products"]],
    types: placeholder as Registry['products.index']['types'],
  },
  'products.suppliers': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products/suppliers',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[0,"suppliers"]],
    types: placeholder as Registry['products.suppliers']['types'],
  },
  'products.summary': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products/summary',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[0,"summary"]],
    types: placeholder as Registry['products.summary']['types'],
  },
  'products.store': {
    methods: ["POST"],
    pattern: '/api/v1/products',
    tokens: [[0,"api"],[0,"v1"],[0,"products"]],
    types: placeholder as Registry['products.store']['types'],
  },
  'products.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"]],
    types: placeholder as Registry['products.show']['types'],
  },
  'products.update': {
    methods: ["PUT"],
    pattern: '/api/v1/products/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"]],
    types: placeholder as Registry['products.update']['types'],
  },
  'products.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/products/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"]],
    types: placeholder as Registry['products.destroy']['types'],
  },
  'products.adjust': {
    methods: ["POST"],
    pattern: '/api/v1/products/:id/adjust',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"adjust"]],
    types: placeholder as Registry['products.adjust']['types'],
  },
  'products.order': {
    methods: ["POST"],
    pattern: '/api/v1/products/:id/order',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"order"]],
    types: placeholder as Registry['products.order']['types'],
  },
  'products.receive': {
    methods: ["POST"],
    pattern: '/api/v1/products/:id/receive',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"receive"]],
    types: placeholder as Registry['products.receive']['types'],
  },
  'products.movements': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products/:id/movements',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"movements"]],
    types: placeholder as Registry['products.movements']['types'],
  },
  'products.image': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products/:id/image',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"image"]],
    types: placeholder as Registry['products.image']['types'],
  },
  'products.image.upload': {
    methods: ["POST"],
    pattern: '/api/v1/products/:id/image',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"image"]],
    types: placeholder as Registry['products.image.upload']['types'],
  },
  'products.image.delete': {
    methods: ["DELETE"],
    pattern: '/api/v1/products/:id/image',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"image"]],
    types: placeholder as Registry['products.image.delete']['types'],
  },
  'products.images.store': {
    methods: ["POST"],
    pattern: '/api/v1/products/:id/images',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"images"]],
    types: placeholder as Registry['products.images.store']['types'],
  },
  'products.images.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/products/:id/images/:imageId',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"images"],[1,"imageId"]],
    types: placeholder as Registry['products.images.show']['types'],
  },
  'products.images.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/products/:id/images/:imageId',
    tokens: [[0,"api"],[0,"v1"],[0,"products"],[1,"id"],[0,"images"],[1,"imageId"]],
    types: placeholder as Registry['products.images.destroy']['types'],
  },
  'stock.check_out': {
    methods: ["POST"],
    pattern: '/api/v1/stock/check-out',
    tokens: [[0,"api"],[0,"v1"],[0,"stock"],[0,"check-out"]],
    types: placeholder as Registry['stock.check_out']['types'],
  },
  'stock.check_in': {
    methods: ["POST"],
    pattern: '/api/v1/stock/check-in',
    tokens: [[0,"api"],[0,"v1"],[0,"stock"],[0,"check-in"]],
    types: placeholder as Registry['stock.check_in']['types'],
  },
  'stock.movements': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/stock/movements',
    tokens: [[0,"api"],[0,"v1"],[0,"stock"],[0,"movements"]],
    types: placeholder as Registry['stock.movements']['types'],
  },
  'stock.checked_out': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/stock/checked-out',
    tokens: [[0,"api"],[0,"v1"],[0,"stock"],[0,"checked-out"]],
    types: placeholder as Registry['stock.checked_out']['types'],
  },
  'reminders.low_stock': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/reminders/low-stock',
    tokens: [[0,"api"],[0,"v1"],[0,"reminders"],[0,"low-stock"]],
    types: placeholder as Registry['reminders.low_stock']['types'],
  },
  'units.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/units',
    tokens: [[0,"api"],[0,"v1"],[0,"units"]],
    types: placeholder as Registry['units.index']['types'],
  },
  'units.store': {
    methods: ["POST"],
    pattern: '/api/v1/units',
    tokens: [[0,"api"],[0,"v1"],[0,"units"]],
    types: placeholder as Registry['units.store']['types'],
  },
  'units.timeline': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/units/serial/:serial/timeline',
    tokens: [[0,"api"],[0,"v1"],[0,"units"],[0,"serial"],[1,"serial"],[0,"timeline"]],
    types: placeholder as Registry['units.timeline']['types'],
  },
  'units.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/units/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"units"],[1,"id"]],
    types: placeholder as Registry['units.show']['types'],
  },
  'units.status': {
    methods: ["POST"],
    pattern: '/api/v1/units/:id/status',
    tokens: [[0,"api"],[0,"v1"],[0,"units"],[1,"id"],[0,"status"]],
    types: placeholder as Registry['units.status']['types'],
  },
  'units.assign': {
    methods: ["POST"],
    pattern: '/api/v1/units/:id/assign',
    tokens: [[0,"api"],[0,"v1"],[0,"units"],[1,"id"],[0,"assign"]],
    types: placeholder as Registry['units.assign']['types'],
  },
  'units.notes': {
    methods: ["POST"],
    pattern: '/api/v1/units/:id/notes',
    tokens: [[0,"api"],[0,"v1"],[0,"units"],[1,"id"],[0,"notes"]],
    types: placeholder as Registry['units.notes']['types'],
  },
  'units.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/units/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"units"],[1,"id"]],
    types: placeholder as Registry['units.destroy']['types'],
  },
  'customers.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/customers',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"]],
    types: placeholder as Registry['customers.index']['types'],
  },
  'customers.store': {
    methods: ["POST"],
    pattern: '/api/v1/customers',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"]],
    types: placeholder as Registry['customers.store']['types'],
  },
  'customers.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/customers/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"],[1,"id"]],
    types: placeholder as Registry['customers.show']['types'],
  },
  'customers.update': {
    methods: ["PUT"],
    pattern: '/api/v1/customers/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"],[1,"id"]],
    types: placeholder as Registry['customers.update']['types'],
  },
  'customers.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/customers/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"],[1,"id"]],
    types: placeholder as Registry['customers.destroy']['types'],
  },
  'customers.machines.store': {
    methods: ["POST"],
    pattern: '/api/v1/customers/:id/machines',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"],[1,"id"],[0,"machines"]],
    types: placeholder as Registry['customers.machines.store']['types'],
  },
  'customers.machines.update': {
    methods: ["PUT"],
    pattern: '/api/v1/customers/:id/machines/:machineId',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"],[1,"id"],[0,"machines"],[1,"machineId"]],
    types: placeholder as Registry['customers.machines.update']['types'],
  },
  'customers.machines.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/customers/:id/machines/:machineId',
    tokens: [[0,"api"],[0,"v1"],[0,"customers"],[1,"id"],[0,"machines"],[1,"machineId"]],
    types: placeholder as Registry['customers.machines.destroy']['types'],
  },
  'jobs.meta': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs/meta',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[0,"meta"]],
    types: placeholder as Registry['jobs.meta']['types'],
  },
  'jobs.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"]],
    types: placeholder as Registry['jobs.index']['types'],
  },
  'jobs.store': {
    methods: ["POST"],
    pattern: '/api/v1/jobs',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"]],
    types: placeholder as Registry['jobs.store']['types'],
  },
  'jobs.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"]],
    types: placeholder as Registry['jobs.show']['types'],
  },
  'jobs.update': {
    methods: ["PUT"],
    pattern: '/api/v1/jobs/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"]],
    types: placeholder as Registry['jobs.update']['types'],
  },
  'jobs.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/jobs/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"]],
    types: placeholder as Registry['jobs.destroy']['types'],
  },
  'jobs.parts.store': {
    methods: ["POST"],
    pattern: '/api/v1/jobs/:id/parts',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"],[0,"parts"]],
    types: placeholder as Registry['jobs.parts.store']['types'],
  },
  'jobs.parts.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/jobs/:id/parts/:partId',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"],[0,"parts"],[1,"partId"]],
    types: placeholder as Registry['jobs.parts.destroy']['types'],
  },
  'jobs.sheet': {
    methods: ["PUT"],
    pattern: '/api/v1/jobs/:id/sheet',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"],[0,"sheet"]],
    types: placeholder as Registry['jobs.sheet']['types'],
  },
  'jobs.signature': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs/:id/signature',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"],[0,"signature"]],
    types: placeholder as Registry['jobs.signature']['types'],
  },
  'jobs.complete': {
    methods: ["POST"],
    pattern: '/api/v1/jobs/:id/complete',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"],[0,"complete"]],
    types: placeholder as Registry['jobs.complete']['types'],
  },
  'jobs.reopen': {
    methods: ["POST"],
    pattern: '/api/v1/jobs/:id/reopen',
    tokens: [[0,"api"],[0,"v1"],[0,"jobs"],[1,"id"],[0,"reopen"]],
    types: placeholder as Registry['jobs.reopen']['types'],
  },
  'assets.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/assets',
    tokens: [[0,"api"],[0,"v1"],[0,"assets"]],
    types: placeholder as Registry['assets.index']['types'],
  },
  'assets.manufacturers': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/assets/manufacturers',
    tokens: [[0,"api"],[0,"v1"],[0,"assets"],[0,"manufacturers"]],
    types: placeholder as Registry['assets.manufacturers']['types'],
  },
  'assets.store': {
    methods: ["POST"],
    pattern: '/api/v1/assets',
    tokens: [[0,"api"],[0,"v1"],[0,"assets"]],
    types: placeholder as Registry['assets.store']['types'],
  },
  'assets.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/assets/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"assets"],[1,"id"]],
    types: placeholder as Registry['assets.show']['types'],
  },
  'assets.update': {
    methods: ["PUT"],
    pattern: '/api/v1/assets/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"assets"],[1,"id"]],
    types: placeholder as Registry['assets.update']['types'],
  },
  'assets.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/assets/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"assets"],[1,"id"]],
    types: placeholder as Registry['assets.destroy']['types'],
  },
  'maintenance.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/maintenance',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"]],
    types: placeholder as Registry['maintenance.index']['types'],
  },
  'maintenance.store': {
    methods: ["POST"],
    pattern: '/api/v1/maintenance',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"]],
    types: placeholder as Registry['maintenance.store']['types'],
  },
  'maintenance.upcoming': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/maintenance/upcoming',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"],[0,"upcoming"]],
    types: placeholder as Registry['maintenance.upcoming']['types'],
  },
  'maintenance.run': {
    methods: ["POST"],
    pattern: '/api/v1/maintenance/run',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"],[0,"run"]],
    types: placeholder as Registry['maintenance.run']['types'],
  },
  'maintenance.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/maintenance/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"],[1,"id"]],
    types: placeholder as Registry['maintenance.show']['types'],
  },
  'maintenance.update': {
    methods: ["PUT"],
    pattern: '/api/v1/maintenance/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"],[1,"id"]],
    types: placeholder as Registry['maintenance.update']['types'],
  },
  'maintenance.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/maintenance/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"],[1,"id"]],
    types: placeholder as Registry['maintenance.destroy']['types'],
  },
  'maintenance.generate': {
    methods: ["POST"],
    pattern: '/api/v1/maintenance/:id/generate',
    tokens: [[0,"api"],[0,"v1"],[0,"maintenance"],[1,"id"],[0,"generate"]],
    types: placeholder as Registry['maintenance.generate']['types'],
  },
  'reports.overview': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/reports/overview',
    tokens: [[0,"api"],[0,"v1"],[0,"reports"],[0,"overview"]],
    types: placeholder as Registry['reports.overview']['types'],
  },
  'exports.stock': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/stock.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"stock.csv"]],
    types: placeholder as Registry['exports.stock']['types'],
  },
  'exports.low_stock': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/low-stock.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"low-stock.csv"]],
    types: placeholder as Registry['exports.low_stock']['types'],
  },
  'exports.movements': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/movements.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"movements.csv"]],
    types: placeholder as Registry['exports.movements']['types'],
  },
  'exports.units': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/units.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"units.csv"]],
    types: placeholder as Registry['exports.units']['types'],
  },
  'exports.unit_history': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/units/:serial/history.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"units"],[1,"serial"],[0,"history.csv"]],
    types: placeholder as Registry['exports.unit_history']['types'],
  },
  'exports.customers': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/customers.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"customers.csv"]],
    types: placeholder as Registry['exports.customers']['types'],
  },
  'exports.assets': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/assets.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"assets.csv"]],
    types: placeholder as Registry['exports.assets']['types'],
  },
  'exports.maintenance': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/maintenance.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"maintenance.csv"]],
    types: placeholder as Registry['exports.maintenance']['types'],
  },
  'exports.jobs': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/exports/jobs.csv',
    tokens: [[0,"api"],[0,"v1"],[0,"exports"],[0,"jobs.csv"]],
    types: placeholder as Registry['exports.jobs']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
