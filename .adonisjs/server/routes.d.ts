import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'privacy': { paramsTuple?: []; params?: {} }
    'support': { paramsTuple?: []; params?: {} }
    'download.windows': { paramsTuple?: []; params?: {} }
    'download.android': { paramsTuple?: []; params?: {} }
    'auth.login': { paramsTuple?: []; params?: {} }
    'auth.resume': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.people': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.signIn': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.setPin': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.remove': { paramsTuple?: []; params?: {} }
    'health': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.refresh': { paramsTuple?: []; params?: {} }
    'auth.password': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.register': { paramsTuple?: []; params?: {} }
    'auth.pin': { paramsTuple?: []; params?: {} }
    'auth.devices': { paramsTuple?: []; params?: {} }
    'auth.remember': { paramsTuple?: []; params?: {} }
    'auth.forgetDevice': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'push.register': { paramsTuple?: []; params?: {} }
    'push.unregister': { paramsTuple?: []; params?: {} }
    'push.settings': { paramsTuple?: []; params?: {} }
    'push.saveSettings': { paramsTuple?: []; params?: {} }
    'push.test': { paramsTuple?: []; params?: {} }
    'users.names': { paramsTuple?: []; params?: {} }
    'permissions.catalogue': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'users.store': { paramsTuple?: []; params?: {} }
    'users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.permissions': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.devices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.forgetDevices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.forgetDevice': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'deviceLoginId': ParamValue} }
    'sharedPcs.index': { paramsTuple?: []; params?: {} }
    'sharedPcs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'groups.index': { paramsTuple?: []; params?: {} }
    'groups.store': { paramsTuple?: []; params?: {} }
    'groups.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'groups.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'audit.index': { paramsTuple?: []; params?: {} }
    'scan': { paramsTuple: [ParamValue]; params: {'code': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.suppliers': { paramsTuple?: []; params?: {} }
    'products.categories': { paramsTuple?: []; params?: {} }
    'products.bulk_add': { paramsTuple?: []; params?: {} }
    'products.summary': { paramsTuple?: []; params?: {} }
    'products.store': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.adjust': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.order': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.receive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.movements': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image.upload': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image.delete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.show': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'imageId': ParamValue} }
    'products.images.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'imageId': ParamValue} }
    'stock.check_out': { paramsTuple?: []; params?: {} }
    'stock.check_in': { paramsTuple?: []; params?: {} }
    'stock.toggle': { paramsTuple?: []; params?: {} }
    'stock.bulk': { paramsTuple?: []; params?: {} }
    'stock.movements': { paramsTuple?: []; params?: {} }
    'stock.checked_out': { paramsTuple?: []; params?: {} }
    'reminders.low_stock': { paramsTuple?: []; params?: {} }
    'units.index': { paramsTuple?: []; params?: {} }
    'units.store': { paramsTuple?: []; params?: {} }
    'units.timeline': { paramsTuple: [ParamValue]; params: {'serial': ParamValue} }
    'units.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'units.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'units.assign': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'units.notes': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'units.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.store': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.machines.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.machines.update': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'machineId': ParamValue} }
    'customers.machines.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'machineId': ParamValue} }
    'jobs.meta': { paramsTuple?: []; params?: {} }
    'jobs.index': { paramsTuple?: []; params?: {} }
    'jobs.store': { paramsTuple?: []; params?: {} }
    'jobs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.parts.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.parts.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'partId': ParamValue} }
    'jobs.sheet': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.signature': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.complete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.reopen': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.index': { paramsTuple?: []; params?: {} }
    'assets.manufacturers': { paramsTuple?: []; params?: {} }
    'assets.store': { paramsTuple?: []; params?: {} }
    'assets.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.index': { paramsTuple?: []; params?: {} }
    'maintenance.store': { paramsTuple?: []; params?: {} }
    'maintenance.upcoming': { paramsTuple?: []; params?: {} }
    'maintenance.run': { paramsTuple?: []; params?: {} }
    'maintenance.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.generate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'reports.overview': { paramsTuple?: []; params?: {} }
    'exports.stock': { paramsTuple?: []; params?: {} }
    'exports.low_stock': { paramsTuple?: []; params?: {} }
    'exports.movements': { paramsTuple?: []; params?: {} }
    'exports.units': { paramsTuple?: []; params?: {} }
    'exports.unit_history': { paramsTuple: [ParamValue]; params: {'serial': ParamValue} }
    'exports.customers': { paramsTuple?: []; params?: {} }
    'exports.assets': { paramsTuple?: []; params?: {} }
    'exports.maintenance': { paramsTuple?: []; params?: {} }
    'exports.jobs': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'privacy': { paramsTuple?: []; params?: {} }
    'support': { paramsTuple?: []; params?: {} }
    'download.windows': { paramsTuple?: []; params?: {} }
    'download.android': { paramsTuple?: []; params?: {} }
    'health': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'auth.devices': { paramsTuple?: []; params?: {} }
    'push.settings': { paramsTuple?: []; params?: {} }
    'users.names': { paramsTuple?: []; params?: {} }
    'permissions.catalogue': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'users.devices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sharedPcs.index': { paramsTuple?: []; params?: {} }
    'groups.index': { paramsTuple?: []; params?: {} }
    'audit.index': { paramsTuple?: []; params?: {} }
    'scan': { paramsTuple: [ParamValue]; params: {'code': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.suppliers': { paramsTuple?: []; params?: {} }
    'products.categories': { paramsTuple?: []; params?: {} }
    'products.summary': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.movements': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.show': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'imageId': ParamValue} }
    'stock.movements': { paramsTuple?: []; params?: {} }
    'stock.checked_out': { paramsTuple?: []; params?: {} }
    'reminders.low_stock': { paramsTuple?: []; params?: {} }
    'units.index': { paramsTuple?: []; params?: {} }
    'units.timeline': { paramsTuple: [ParamValue]; params: {'serial': ParamValue} }
    'units.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.meta': { paramsTuple?: []; params?: {} }
    'jobs.index': { paramsTuple?: []; params?: {} }
    'jobs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.signature': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.index': { paramsTuple?: []; params?: {} }
    'assets.manufacturers': { paramsTuple?: []; params?: {} }
    'assets.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.index': { paramsTuple?: []; params?: {} }
    'maintenance.upcoming': { paramsTuple?: []; params?: {} }
    'maintenance.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'reports.overview': { paramsTuple?: []; params?: {} }
    'exports.stock': { paramsTuple?: []; params?: {} }
    'exports.low_stock': { paramsTuple?: []; params?: {} }
    'exports.movements': { paramsTuple?: []; params?: {} }
    'exports.units': { paramsTuple?: []; params?: {} }
    'exports.unit_history': { paramsTuple: [ParamValue]; params: {'serial': ParamValue} }
    'exports.customers': { paramsTuple?: []; params?: {} }
    'exports.assets': { paramsTuple?: []; params?: {} }
    'exports.maintenance': { paramsTuple?: []; params?: {} }
    'exports.jobs': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'privacy': { paramsTuple?: []; params?: {} }
    'support': { paramsTuple?: []; params?: {} }
    'download.windows': { paramsTuple?: []; params?: {} }
    'download.android': { paramsTuple?: []; params?: {} }
    'health': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'auth.devices': { paramsTuple?: []; params?: {} }
    'push.settings': { paramsTuple?: []; params?: {} }
    'users.names': { paramsTuple?: []; params?: {} }
    'permissions.catalogue': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'users.devices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sharedPcs.index': { paramsTuple?: []; params?: {} }
    'groups.index': { paramsTuple?: []; params?: {} }
    'audit.index': { paramsTuple?: []; params?: {} }
    'scan': { paramsTuple: [ParamValue]; params: {'code': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.suppliers': { paramsTuple?: []; params?: {} }
    'products.categories': { paramsTuple?: []; params?: {} }
    'products.summary': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.movements': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.show': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'imageId': ParamValue} }
    'stock.movements': { paramsTuple?: []; params?: {} }
    'stock.checked_out': { paramsTuple?: []; params?: {} }
    'reminders.low_stock': { paramsTuple?: []; params?: {} }
    'units.index': { paramsTuple?: []; params?: {} }
    'units.timeline': { paramsTuple: [ParamValue]; params: {'serial': ParamValue} }
    'units.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.meta': { paramsTuple?: []; params?: {} }
    'jobs.index': { paramsTuple?: []; params?: {} }
    'jobs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.signature': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.index': { paramsTuple?: []; params?: {} }
    'assets.manufacturers': { paramsTuple?: []; params?: {} }
    'assets.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.index': { paramsTuple?: []; params?: {} }
    'maintenance.upcoming': { paramsTuple?: []; params?: {} }
    'maintenance.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'reports.overview': { paramsTuple?: []; params?: {} }
    'exports.stock': { paramsTuple?: []; params?: {} }
    'exports.low_stock': { paramsTuple?: []; params?: {} }
    'exports.movements': { paramsTuple?: []; params?: {} }
    'exports.units': { paramsTuple?: []; params?: {} }
    'exports.unit_history': { paramsTuple: [ParamValue]; params: {'serial': ParamValue} }
    'exports.customers': { paramsTuple?: []; params?: {} }
    'exports.assets': { paramsTuple?: []; params?: {} }
    'exports.maintenance': { paramsTuple?: []; params?: {} }
    'exports.jobs': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'auth.login': { paramsTuple?: []; params?: {} }
    'auth.resume': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.people': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.signIn': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.setPin': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.remove': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.refresh': { paramsTuple?: []; params?: {} }
    'auth.sharedPc.register': { paramsTuple?: []; params?: {} }
    'auth.remember': { paramsTuple?: []; params?: {} }
    'push.test': { paramsTuple?: []; params?: {} }
    'users.store': { paramsTuple?: []; params?: {} }
    'groups.store': { paramsTuple?: []; params?: {} }
    'products.bulk_add': { paramsTuple?: []; params?: {} }
    'products.store': { paramsTuple?: []; params?: {} }
    'products.adjust': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.order': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.receive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image.upload': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stock.check_out': { paramsTuple?: []; params?: {} }
    'stock.check_in': { paramsTuple?: []; params?: {} }
    'stock.toggle': { paramsTuple?: []; params?: {} }
    'stock.bulk': { paramsTuple?: []; params?: {} }
    'units.store': { paramsTuple?: []; params?: {} }
    'units.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'units.assign': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'units.notes': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.store': { paramsTuple?: []; params?: {} }
    'customers.machines.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.store': { paramsTuple?: []; params?: {} }
    'jobs.parts.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.complete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.reopen': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.store': { paramsTuple?: []; params?: {} }
    'maintenance.store': { paramsTuple?: []; params?: {} }
    'maintenance.run': { paramsTuple?: []; params?: {} }
    'maintenance.generate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PUT: {
    'auth.password': { paramsTuple?: []; params?: {} }
    'auth.pin': { paramsTuple?: []; params?: {} }
    'push.register': { paramsTuple?: []; params?: {} }
    'push.saveSettings': { paramsTuple?: []; params?: {} }
    'users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.permissions': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'groups.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.machines.update': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'machineId': ParamValue} }
    'jobs.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.sheet': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'assets.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'auth.forgetDevice': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'push.unregister': { paramsTuple?: []; params?: {} }
    'users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.forgetDevices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.forgetDevice': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'deviceLoginId': ParamValue} }
    'sharedPcs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'groups.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.image.delete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'imageId': ParamValue} }
    'units.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.machines.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'machineId': ParamValue} }
    'jobs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.parts.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'partId': ParamValue} }
    'assets.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'maintenance.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}