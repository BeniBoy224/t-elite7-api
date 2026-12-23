/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| Every route requires a valid bearer token except the sign-in routes:
| auth/login, auth/resume (laptop that keeps someone signed in) and the
| shared PC routes (the PC proves itself with its secret, people with a PIN).
| The /privacy and /support web pages and the /download/... app files are public.
| All routes are rate limited.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
import {
  authThrottle,
  apiThrottle,
  downloadThrottle,
  exportThrottle,
  ipThrottle,
} from '#start/limiter'

/**
 * Only lets users through who have at least one of these permissions. The
 * list of permissions is in app/services/permission_service.ts; users get
 * them from their groups and individual settings.
 */
const can = (...permissions: string[]) => middleware.can(permissions)

// Screens that look things up in another section (e.g. picking a part on a
// job, or a customer when adding a machine) can read those lists.
const PRODUCT_LOOKUP = ['stock.view', 'checkinout.use', 'jobs.edit']
const CUSTOMER_LOOKUP = [
  'customers.view',
  'assets.view',
  'jobs.view',
  'maintenance.view',
  'tracker.view',
  'checkinout.use',
]
const ASSET_LOOKUP = ['assets.view', 'jobs.view', 'maintenance.view']

// Public web pages: Apple needs their addresses for TestFlight and the App Store.
router.get('/privacy', [controllers.PublicPages, 'privacy']).use(ipThrottle).as('privacy')
router.get('/support', [controllers.PublicPages, 'support']).use(ipThrottle).as('support')

// The Windows app (.exe) and Android app (.apk), for setting up a new PC or phone.
router
  .get('/download/windows', [controllers.AppDownloads, 'windows'])
  .use(downloadThrottle)
  .as('download.windows')
router
  .get('/download/android', [controllers.AppDownloads, 'android'])
  .use(downloadThrottle)
  .as('download.android')

router
  .group(() => {
    // The only unauthenticated API routes.
    router
      .post('auth/login', [controllers.AccessTokens, 'store'])
      .use(authThrottle)
      .as('auth.login')
    router
      .post('auth/resume', [controllers.DeviceLogins, 'resume'])
      .use(authThrottle)
      .as('auth.resume')
    router
      .group(() => {
        router.post('people', [controllers.SharedPcs, 'people']).as('people')
        router.post('sign-in', [controllers.SharedPcs, 'signIn']).as('signIn')
        router.post('set-pin', [controllers.SharedPcs, 'setPin']).as('setPin')
        router.post('remove', [controllers.SharedPcs, 'unregister']).as('remove')
      })
      .prefix('auth/shared-pc')
      .as('auth.sharedPc')
      .use(authThrottle)

    router
      .group(() => {
        router.get('health', () => ({ status: 'ok' })).as('health')

        // Account
        router.get('auth/me', [controllers.AccessTokens, 'show']).as('auth.me')
        router.post('auth/logout', [controllers.AccessTokens, 'destroy']).as('auth.logout')
        router.post('auth/refresh', [controllers.AccessTokens, 'refresh']).as('auth.refresh')
        router
          .put('auth/password', [controllers.AccessTokens, 'changePassword'])
          .as('auth.password')

        // Set up this PC as a shared PC (Shared PC accounts only)
        router
          .post('auth/shared-pc', [controllers.SharedPcs, 'register'])
          .as('auth.sharedPc.register')

        // Windows app: my PIN for shared PCs, and laptops that keep me signed in
        router.put('auth/pin', [controllers.DeviceLogins, 'setPin']).as('auth.pin')
        router.get('auth/devices', [controllers.DeviceLogins, 'mine']).as('auth.devices')
        router.post('auth/devices', [controllers.DeviceLogins, 'remember']).as('auth.remember')
        router
          .delete('auth/devices/:id', [controllers.DeviceLogins, 'forgetMine'])
          .where('id', router.matchers.number())
          .as('auth.forgetDevice')

        // Phone app: push notifications to the signed-in person
        router.put('push/device', [controllers.Push, 'register']).as('push.register')
        router.delete('push/device', [controllers.Push, 'unregister']).as('push.unregister')
        router.get('push/settings', [controllers.Push, 'settings']).as('push.settings')
        router.put('push/settings', [controllers.Push, 'saveSettings']).as('push.saveSettings')
        router.post('push/test', [controllers.Push, 'test']).as('push.test')

        // Names of active users for the "person" drop-downs (any signed-in user)
        router.get('users/names', [controllers.Users, 'names']).as('users.names')

        // What permissions exist (to draw the tick boxes), any signed-in user
        router
          .get('permissions/catalogue', [controllers.Groups, 'catalogue'])
          .as('permissions.catalogue')

        // Users
        router.get('users', [controllers.Users, 'index']).use(can('users.view')).as('users.index')
        router
          .post('users', [controllers.Users, 'store'])
          .use(can('users.create'))
          .as('users.store')
        router
          .group(() => {
            router.put('', [controllers.Users, 'update']).use(can('users.edit')).as('update')
            router.delete('', [controllers.Users, 'destroy']).use(can('users.delete')).as('destroy')
            router
              .put('permissions', [controllers.Users, 'setPermissions'])
              .use(can('users.permissions'))
              .as('permissions')
            // Laptops that keep the user signed in
            router
              .get('devices', [controllers.DeviceLogins, 'ofUser'])
              .use(can('users.view'))
              .as('devices')
            router
              .delete('devices', [controllers.DeviceLogins, 'forgetForUser'])
              .use(can('users.edit'))
              .as('forgetDevices')
            router
              .delete('devices/:deviceLoginId', [controllers.DeviceLogins, 'forgetForUser'])
              .where('deviceLoginId', router.matchers.number())
              .use(can('users.edit'))
              .as('forgetDevice')
          })
          .prefix('users/:id')
          .where('id', router.matchers.number())
          .as('users')

        // Shared PCs
        router
          .get('shared-pcs', [controllers.SharedPcs, 'index'])
          .use(can('users.view'))
          .as('sharedPcs.index')
        router
          .delete('shared-pcs/:id', [controllers.SharedPcs, 'destroy'])
          .where('id', router.matchers.number())
          .use(can('users.edit'))
          .as('sharedPcs.destroy')

        // Permission groups (users who can set a user's groups can list them)
        router
          .get('groups', [controllers.Groups, 'index'])
          .use(can('groups.view', 'users.permissions'))
          .as('groups.index')
        router
          .post('groups', [controllers.Groups, 'store'])
          .use(can('groups.create'))
          .as('groups.store')
        router
          .group(() => {
            router.put('', [controllers.Groups, 'update']).use(can('groups.edit')).as('update')
            router
              .delete('', [controllers.Groups, 'destroy'])
              .use(can('groups.delete'))
              .as('destroy')
          })
          .prefix('groups/:id')
          .where('id', router.matchers.number())
          .as('groups')

        router
          .get('audit-logs', [controllers.AuditLogs, 'index'])
          .use(can('audit.view'))
          .as('audit.index')

        // Stock
        router
          .get('scan/:code', [controllers.Products, 'scan'])
          .use(can('stock.view', 'tracker.view', 'checkinout.use', 'jobs.edit'))
          .as('scan')
        router
          .get('products', [controllers.Products, 'index'])
          .use(can(...PRODUCT_LOOKUP))
          .as('products.index')
        router
          .get('products/suppliers', [controllers.Products, 'suppliers'])
          .use(can(...PRODUCT_LOOKUP))
          .as('products.suppliers')
        router
          .get('products/categories', [controllers.Products, 'categories'])
          .use(can(...PRODUCT_LOOKUP))
          .as('products.categories')
        router
          .post('products/bulk-add', [controllers.Products, 'bulkAdd'])
          .use(can('stock.create', 'stock.adjust'))
          .as('products.bulk_add')
        router
          .get('products/summary', [controllers.Products, 'summary'])
          .use(can('stock.view'))
          .as('products.summary')
        router
          .post('products', [controllers.Products, 'store'])
          .use(can('stock.create'))
          .as('products.store')
        router
          .group(() => {
            router
              .get('', [controllers.Products, 'show'])
              .use(can(...PRODUCT_LOOKUP))
              .as('show')
            router.put('', [controllers.Products, 'update']).use(can('stock.edit')).as('update')
            router
              .delete('', [controllers.Products, 'destroy'])
              .use(can('stock.delete'))
              .as('destroy')
            router
              .post('adjust', [controllers.Products, 'adjust'])
              .use(can('stock.adjust'))
              .as('adjust')
            router
              .post('order', [controllers.Products, 'order'])
              .use(can('stock.adjust'))
              .as('order')
            router
              .post('receive', [controllers.Products, 'receive'])
              .use(can('stock.adjust'))
              .as('receive')
            router
              .get('movements', [controllers.Products, 'movements'])
              .use(can('stock.view'))
              .as('movements')
            router
              .get('image', [controllers.Products, 'image'])
              .use(can(...PRODUCT_LOOKUP))
              .as('image')
            router
              .post('image', [controllers.Products, 'uploadImage'])
              .use(can('stock.edit'))
              .as('image.upload')
            router
              .delete('image', [controllers.Products, 'deleteImage'])
              .use(can('stock.edit'))
              .as('image.delete')
            router
              .post('images', [controllers.Products, 'uploadImage'])
              .use(can('stock.edit'))
              .as('images.store')
            router
              .get('images/:imageId', [controllers.Products, 'showImage'])
              .where('imageId', router.matchers.number())
              .use(can(...PRODUCT_LOOKUP))
              .as('images.show')
            router
              .delete('images/:imageId', [controllers.Products, 'deleteImageById'])
              .where('imageId', router.matchers.number())
              .use(can('stock.edit'))
              .as('images.destroy')
          })
          .prefix('products/:id')
          .where('id', router.matchers.number())
          .as('products')

        router
          .post('stock/check-out', [controllers.Stock, 'checkOut'])
          .use(can('checkinout.use'))
          .as('stock.check_out')
        router
          .post('stock/check-in', [controllers.Stock, 'checkIn'])
          .use(can('checkinout.use'))
          .as('stock.check_in')
        router
          .post('stock/toggle', [controllers.Stock, 'toggle'])
          .use(can('checkinout.use'))
          .as('stock.toggle')
        router
          .post('stock/bulk', [controllers.Stock, 'bulk'])
          .use(can('checkinout.use'))
          .as('stock.bulk')
        router
          .get('stock/movements', [controllers.Stock, 'movements'])
          .use(can('stock.view', 'checkinout.use'))
          .as('stock.movements')
        router
          .get('stock/checked-out', [controllers.Stock, 'checkedOut'])
          .use(can('stock.view', 'checkinout.use'))
          .as('stock.checked_out')
        router
          .get('reminders/low-stock', [controllers.Stock, 'reminders'])
          .use(can('reminders.view'))
          .as('reminders.low_stock')

        // Tracker
        router.get('units', [controllers.Units, 'index']).use(can('tracker.view')).as('units.index')
        router
          .post('units', [controllers.Units, 'store'])
          .use(can('tracker.create'))
          .as('units.store')
        router
          .get('units/serial/:serial/timeline', [controllers.Units, 'timeline'])
          .use(can('tracker.view'))
          .as('units.timeline')
        router
          .group(() => {
            router.get('', [controllers.Units, 'show']).use(can('tracker.view')).as('show')
            router
              .post('status', [controllers.Units, 'updateStatus'])
              .use(can('tracker.edit'))
              .as('status')
            router
              .post('assign', [controllers.Units, 'assign'])
              .use(can('tracker.edit'))
              .as('assign')
            router
              .post('notes', [controllers.Units, 'addNote'])
              .use(can('tracker.edit'))
              .as('notes')
            router
              .delete('', [controllers.Units, 'destroy'])
              .use(can('tracker.delete'))
              .as('destroy')
          })
          .prefix('units/:id')
          .where('id', router.matchers.number())
          .as('units')

        // Customers and machines
        router
          .get('customers', [controllers.Customers, 'index'])
          .use(can(...CUSTOMER_LOOKUP))
          .as('customers.index')
        router
          .post('customers', [controllers.Customers, 'store'])
          .use(can('customers.create'))
          .as('customers.store')
        router
          .group(() => {
            router
              .get('', [controllers.Customers, 'show'])
              .use(can(...CUSTOMER_LOOKUP))
              .as('show')
            router
              .put('', [controllers.Customers, 'update'])
              .use(can('customers.edit'))
              .as('update')
            router
              .delete('', [controllers.Customers, 'destroy'])
              .use(can('customers.delete'))
              .as('destroy')
            router
              .post('machines', [controllers.Customers, 'storeMachine'])
              .use(can('assets.create'))
              .as('machines.store')
            router
              .put('machines/:machineId', [controllers.Customers, 'updateMachine'])
              .where('machineId', router.matchers.number())
              .use(can('assets.edit'))
              .as('machines.update')
            router
              .delete('machines/:machineId', [controllers.Customers, 'destroyMachine'])
              .where('machineId', router.matchers.number())
              .use(can('assets.delete'))
              .as('machines.destroy')
          })
          .prefix('customers/:id')
          .where('id', router.matchers.number())
          .as('customers')

        // Jobs
        router.get('jobs/meta', [controllers.Jobs, 'meta']).use(can('jobs.view')).as('jobs.meta')
        router.get('jobs', [controllers.Jobs, 'index']).use(can('jobs.view')).as('jobs.index')
        router.post('jobs', [controllers.Jobs, 'store']).use(can('jobs.create')).as('jobs.store')
        router
          .group(() => {
            router.get('', [controllers.Jobs, 'show']).use(can('jobs.view')).as('show')
            router.put('', [controllers.Jobs, 'update']).use(can('jobs.edit')).as('update')
            router.delete('', [controllers.Jobs, 'destroy']).use(can('jobs.delete')).as('destroy')
            router
              .post('parts', [controllers.Jobs, 'addPart'])
              .use(can('jobs.edit'))
              .as('parts.store')
            router
              .delete('parts/:partId', [controllers.Jobs, 'removePart'])
              .where('partId', router.matchers.number())
              .use(can('jobs.edit'))
              .as('parts.destroy')
            router.put('sheet', [controllers.Jobs, 'saveSheet']).use(can('jobs.edit')).as('sheet')
            router
              .get('signature', [controllers.Jobs, 'signature'])
              .use(can('jobs.view'))
              .as('signature')
            router
              .post('complete', [controllers.Jobs, 'complete'])
              .use(can('jobs.edit'))
              .as('complete')
            router.post('reopen', [controllers.Jobs, 'reopen']).use(can('jobs.reopen')).as('reopen')
          })
          .prefix('jobs/:id')
          .where('id', router.matchers.number())
          .as('jobs')

        // Assets (customer machines) and their service history
        router
          .get('assets', [controllers.Assets, 'index'])
          .use(can(...ASSET_LOOKUP))
          .as('assets.index')
        router
          .get('assets/manufacturers', [controllers.Assets, 'manufacturers'])
          .use(can(...ASSET_LOOKUP))
          .as('assets.manufacturers')
        router
          .post('assets', [controllers.Assets, 'store'])
          .use(can('assets.create'))
          .as('assets.store')
        router
          .group(() => {
            router.get('', [controllers.Assets, 'show']).use(can('assets.view')).as('show')
            router.put('', [controllers.Assets, 'update']).use(can('assets.edit')).as('update')
            router
              .delete('', [controllers.Assets, 'destroy'])
              .use(can('assets.delete'))
              .as('destroy')
          })
          .prefix('assets/:id')
          .where('id', router.matchers.number())
          .as('assets')

        // Planned preventive maintenance
        router
          .get('maintenance', [controllers.Maintenance, 'index'])
          .use(can('maintenance.view'))
          .as('maintenance.index')
        router
          .post('maintenance', [controllers.Maintenance, 'store'])
          .use(can('maintenance.create'))
          .as('maintenance.store')
        router
          .get('maintenance/upcoming', [controllers.Maintenance, 'upcoming'])
          .use(can('maintenance.view'))
          .as('maintenance.upcoming')
        router
          .post('maintenance/run', [controllers.Maintenance, 'run'])
          .use(can('maintenance.edit'))
          .as('maintenance.run')
        router
          .group(() => {
            router
              .get('', [controllers.Maintenance, 'show'])
              .use(can('maintenance.view'))
              .as('show')
            router
              .put('', [controllers.Maintenance, 'update'])
              .use(can('maintenance.edit'))
              .as('update')
            router
              .delete('', [controllers.Maintenance, 'destroy'])
              .use(can('maintenance.delete'))
              .as('destroy')
            router
              .post('generate', [controllers.Maintenance, 'generate'])
              .use(can('maintenance.edit'))
              .as('generate')
          })
          .prefix('maintenance/:id')
          .where('id', router.matchers.number())
          .as('maintenance')

        // Reporting dashboard
        router
          .get('reports/overview', [controllers.Reports, 'overview'])
          .use(can('reports.view'))
          .as('reports.overview')

        // CSV exports
        router
          .group(() => {
            router.get('stock.csv', [controllers.Exports, 'stock']).as('stock')
            router.get('low-stock.csv', [controllers.Exports, 'lowStock']).as('low_stock')
            router.get('movements.csv', [controllers.Exports, 'movements']).as('movements')
            router.get('units.csv', [controllers.Exports, 'units']).as('units')
            router
              .get('units/:serial/history.csv', [controllers.Exports, 'unitHistory'])
              .as('unit_history')
            router.get('customers.csv', [controllers.Exports, 'customers']).as('customers')
            router.get('assets.csv', [controllers.Exports, 'assets']).as('assets')
            router.get('maintenance.csv', [controllers.Exports, 'maintenance']).as('maintenance')
            router.get('jobs.csv', [controllers.Exports, 'jobs']).as('jobs')
          })
          .prefix('exports')
          .as('exports')
          .use([can('exports.use'), exportThrottle])
      })
      .use([ipThrottle, middleware.auth(), apiThrottle])
  })
  .prefix('/api/v1')
