/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| Every route requires a valid bearer token except POST /api/v1/auth/login.
| All routes are rate limited.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
import { authThrottle, apiThrottle, exportThrottle, ipThrottle } from '#start/limiter'

const admin = () => middleware.role({ roles: ['admin'] })

router
  .group(() => {
    // The only unauthenticated route.
    router
      .post('auth/login', [controllers.AccessTokens, 'store'])
      .use(authThrottle)
      .as('auth.login')

    router
      .group(() => {
        router.get('health', () => ({ status: 'ok' })).as('health')

        // Account
        router.get('auth/me', [controllers.AccessTokens, 'show']).as('auth.me')
        router.post('auth/logout', [controllers.AccessTokens, 'destroy']).as('auth.logout')
        router
          .put('auth/password', [controllers.AccessTokens, 'changePassword'])
          .as('auth.password')

        // Names of active users for the "person" drop-downs (any signed-in user)
        router.get('users/names', [controllers.Users, 'names']).as('users.names')

        // Users (admin only)
        router
          .group(() => {
            router.get('users', [controllers.Users, 'index']).as('users.index')
            router.post('users', [controllers.Users, 'store']).as('users.store')
            router
              .put('users/:id', [controllers.Users, 'update'])
              .where('id', router.matchers.number())
              .as('users.update')
            router
              .delete('users/:id', [controllers.Users, 'destroy'])
              .where('id', router.matchers.number())
              .as('users.destroy')
            router.get('audit-logs', [controllers.AuditLogs, 'index']).as('audit.index')
          })
          .use(admin())

        // Stock
        router.get('scan/:code', [controllers.Products, 'scan']).as('scan')
        router.get('products', [controllers.Products, 'index']).as('products.index')
        router.get('products/summary', [controllers.Products, 'summary']).as('products.summary')
        router.post('products', [controllers.Products, 'store']).as('products.store')
        router
          .group(() => {
            router.get('', [controllers.Products, 'show']).as('show')
            router.put('', [controllers.Products, 'update']).as('update')
            router.delete('', [controllers.Products, 'destroy']).use(admin()).as('destroy')
            router.post('adjust', [controllers.Products, 'adjust']).as('adjust')
            router.post('order', [controllers.Products, 'order']).as('order')
            router.post('receive', [controllers.Products, 'receive']).as('receive')
            router.get('movements', [controllers.Products, 'movements']).as('movements')
            router.get('image', [controllers.Products, 'image']).as('image')
            router.post('image', [controllers.Products, 'uploadImage']).as('image.upload')
            router.delete('image', [controllers.Products, 'deleteImage']).as('image.delete')
            router.post('images', [controllers.Products, 'uploadImage']).as('images.store')
            router
              .get('images/:imageId', [controllers.Products, 'showImage'])
              .where('imageId', router.matchers.number())
              .as('images.show')
            router
              .delete('images/:imageId', [controllers.Products, 'deleteImageById'])
              .where('imageId', router.matchers.number())
              .as('images.destroy')
          })
          .prefix('products/:id')
          .where('id', router.matchers.number())
          .as('products')

        router.post('stock/check-out', [controllers.Stock, 'checkOut']).as('stock.check_out')
        router.post('stock/check-in', [controllers.Stock, 'checkIn']).as('stock.check_in')
        router.get('stock/movements', [controllers.Stock, 'movements']).as('stock.movements')
        router.get('stock/checked-out', [controllers.Stock, 'checkedOut']).as('stock.checked_out')
        router
          .get('reminders/low-stock', [controllers.Stock, 'reminders'])
          .as('reminders.low_stock')

        // Tracker
        router.get('units', [controllers.Units, 'index']).as('units.index')
        router.post('units', [controllers.Units, 'store']).as('units.store')
        router
          .get('units/serial/:serial/timeline', [controllers.Units, 'timeline'])
          .as('units.timeline')
        router
          .group(() => {
            router.get('', [controllers.Units, 'show']).as('show')
            router.post('status', [controllers.Units, 'updateStatus']).as('status')
            router.post('assign', [controllers.Units, 'assign']).as('assign')
            router.post('notes', [controllers.Units, 'addNote']).as('notes')
            router.delete('', [controllers.Units, 'destroy']).use(admin()).as('destroy')
          })
          .prefix('units/:id')
          .where('id', router.matchers.number())
          .as('units')

        // Customers and machines
        router.get('customers', [controllers.Customers, 'index']).as('customers.index')
        router.post('customers', [controllers.Customers, 'store']).as('customers.store')
        router
          .group(() => {
            router.get('', [controllers.Customers, 'show']).as('show')
            router.put('', [controllers.Customers, 'update']).as('update')
            router.delete('', [controllers.Customers, 'destroy']).use(admin()).as('destroy')
            router.post('machines', [controllers.Customers, 'storeMachine']).as('machines.store')
            router
              .put('machines/:machineId', [controllers.Customers, 'updateMachine'])
              .where('machineId', router.matchers.number())
              .as('machines.update')
            router
              .delete('machines/:machineId', [controllers.Customers, 'destroyMachine'])
              .where('machineId', router.matchers.number())
              .as('machines.destroy')
          })
          .prefix('customers/:id')
          .where('id', router.matchers.number())
          .as('customers')

        // Jobs
        router.get('jobs/meta', [controllers.Jobs, 'meta']).as('jobs.meta')
        router.get('jobs', [controllers.Jobs, 'index']).as('jobs.index')
        router.post('jobs', [controllers.Jobs, 'store']).as('jobs.store')
        router
          .group(() => {
            router.get('', [controllers.Jobs, 'show']).as('show')
            router.put('', [controllers.Jobs, 'update']).as('update')
            router.delete('', [controllers.Jobs, 'destroy']).use(admin()).as('destroy')
            router.post('parts', [controllers.Jobs, 'addPart']).as('parts.store')
            router
              .delete('parts/:partId', [controllers.Jobs, 'removePart'])
              .where('partId', router.matchers.number())
              .as('parts.destroy')
            router
              .put('parts/:partId', [controllers.Jobs, 'updatePart'])
              .where('partId', router.matchers.number())
              .as('parts.update')
            router.put('sheet', [controllers.Jobs, 'saveSheet']).as('sheet')
            router.get('signature', [controllers.Jobs, 'signature']).as('signature')
            router.post('complete', [controllers.Jobs, 'complete']).as('complete')
            router.post('reopen', [controllers.Jobs, 'reopen']).use(admin()).as('reopen')
          })
          .prefix('jobs/:id')
          .where('id', router.matchers.number())
          .as('jobs')

        // Assets (customer machines) and their service history
        router.get('assets', [controllers.Assets, 'index']).as('assets.index')
        router.post('assets', [controllers.Assets, 'store']).as('assets.store')
        router
          .group(() => {
            router.get('', [controllers.Assets, 'show']).as('show')
            router.put('', [controllers.Assets, 'update']).as('update')
            router.delete('', [controllers.Assets, 'destroy']).use(admin()).as('destroy')
          })
          .prefix('assets/:id')
          .where('id', router.matchers.number())
          .as('assets')

        // Planned preventive maintenance
        router.get('maintenance', [controllers.Maintenance, 'index']).as('maintenance.index')
        router.post('maintenance', [controllers.Maintenance, 'store']).as('maintenance.store')
        router
          .get('maintenance/upcoming', [controllers.Maintenance, 'upcoming'])
          .as('maintenance.upcoming')
        router.post('maintenance/run', [controllers.Maintenance, 'run']).as('maintenance.run')
        router
          .group(() => {
            router.get('', [controllers.Maintenance, 'show']).as('show')
            router.put('', [controllers.Maintenance, 'update']).as('update')
            router.delete('', [controllers.Maintenance, 'destroy']).use(admin()).as('destroy')
            router.post('generate', [controllers.Maintenance, 'generate']).as('generate')
          })
          .prefix('maintenance/:id')
          .where('id', router.matchers.number())
          .as('maintenance')

        // Reporting dashboard
        router.get('reports/overview', [controllers.Reports, 'overview']).as('reports.overview')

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
          .use(exportThrottle)
      })
      .use([ipThrottle, middleware.auth(), apiThrottle])
  })
  .prefix('/api/v1')
