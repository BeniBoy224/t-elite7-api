/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  privacy: typeof routes['privacy']
  support: typeof routes['support']
  download: {
    windows: typeof routes['download.windows']
    android: typeof routes['download.android']
  }
  auth: {
    login: typeof routes['auth.login']
    resume: typeof routes['auth.resume']
    sharedPc: {
      people: typeof routes['auth.sharedPc.people']
      signIn: typeof routes['auth.sharedPc.signIn']
      setPin: typeof routes['auth.sharedPc.setPin']
      remove: typeof routes['auth.sharedPc.remove']
      register: typeof routes['auth.sharedPc.register']
    }
    me: typeof routes['auth.me']
    logout: typeof routes['auth.logout']
    refresh: typeof routes['auth.refresh']
    password: typeof routes['auth.password']
    pin: typeof routes['auth.pin']
    devices: typeof routes['auth.devices']
    remember: typeof routes['auth.remember']
    forgetDevice: typeof routes['auth.forgetDevice']
  }
  health: typeof routes['health']
  push: {
    register: typeof routes['push.register']
    unregister: typeof routes['push.unregister']
    settings: typeof routes['push.settings']
    saveSettings: typeof routes['push.saveSettings']
    test: typeof routes['push.test']
  }
  users: {
    names: typeof routes['users.names']
    index: typeof routes['users.index']
    store: typeof routes['users.store']
    update: typeof routes['users.update']
    destroy: typeof routes['users.destroy']
    permissions: typeof routes['users.permissions']
    devices: typeof routes['users.devices']
    forgetDevices: typeof routes['users.forgetDevices']
    forgetDevice: typeof routes['users.forgetDevice']
  }
  permissions: {
    catalogue: typeof routes['permissions.catalogue']
  }
  sharedPcs: {
    index: typeof routes['sharedPcs.index']
    destroy: typeof routes['sharedPcs.destroy']
  }
  groups: {
    index: typeof routes['groups.index']
    store: typeof routes['groups.store']
    update: typeof routes['groups.update']
    destroy: typeof routes['groups.destroy']
  }
  audit: {
    index: typeof routes['audit.index']
  }
  scan: typeof routes['scan']
  products: {
    index: typeof routes['products.index']
    suppliers: typeof routes['products.suppliers']
    categories: typeof routes['products.categories']
    bulkAdd: typeof routes['products.bulk_add']
    summary: typeof routes['products.summary']
    store: typeof routes['products.store']
    show: typeof routes['products.show']
    update: typeof routes['products.update']
    destroy: typeof routes['products.destroy']
    adjust: typeof routes['products.adjust']
    order: typeof routes['products.order']
    receive: typeof routes['products.receive']
    movements: typeof routes['products.movements']
    image: typeof routes['products.image'] & {
      upload: typeof routes['products.image.upload']
      delete: typeof routes['products.image.delete']
    }
    images: {
      store: typeof routes['products.images.store']
      show: typeof routes['products.images.show']
      destroy: typeof routes['products.images.destroy']
    }
  }
  stock: {
    checkOut: typeof routes['stock.check_out']
    checkIn: typeof routes['stock.check_in']
    toggle: typeof routes['stock.toggle']
    bulk: typeof routes['stock.bulk']
    movements: typeof routes['stock.movements']
    checkedOut: typeof routes['stock.checked_out']
  }
  reminders: {
    lowStock: typeof routes['reminders.low_stock']
  }
  units: {
    index: typeof routes['units.index']
    store: typeof routes['units.store']
    timeline: typeof routes['units.timeline']
    show: typeof routes['units.show']
    status: typeof routes['units.status']
    assign: typeof routes['units.assign']
    notes: typeof routes['units.notes']
    destroy: typeof routes['units.destroy']
  }
  customers: {
    index: typeof routes['customers.index']
    store: typeof routes['customers.store']
    show: typeof routes['customers.show']
    update: typeof routes['customers.update']
    destroy: typeof routes['customers.destroy']
    machines: {
      store: typeof routes['customers.machines.store']
      update: typeof routes['customers.machines.update']
      destroy: typeof routes['customers.machines.destroy']
    }
  }
  jobs: {
    meta: typeof routes['jobs.meta']
    index: typeof routes['jobs.index']
    store: typeof routes['jobs.store']
    show: typeof routes['jobs.show']
    update: typeof routes['jobs.update']
    destroy: typeof routes['jobs.destroy']
    parts: {
      store: typeof routes['jobs.parts.store']
      destroy: typeof routes['jobs.parts.destroy']
    }
    sheet: typeof routes['jobs.sheet']
    signature: typeof routes['jobs.signature']
    complete: typeof routes['jobs.complete']
    reopen: typeof routes['jobs.reopen']
  }
  assets: {
    index: typeof routes['assets.index']
    manufacturers: typeof routes['assets.manufacturers']
    store: typeof routes['assets.store']
    show: typeof routes['assets.show']
    update: typeof routes['assets.update']
    destroy: typeof routes['assets.destroy']
  }
  maintenance: {
    index: typeof routes['maintenance.index']
    store: typeof routes['maintenance.store']
    upcoming: typeof routes['maintenance.upcoming']
    run: typeof routes['maintenance.run']
    show: typeof routes['maintenance.show']
    update: typeof routes['maintenance.update']
    destroy: typeof routes['maintenance.destroy']
    generate: typeof routes['maintenance.generate']
  }
  reports: {
    overview: typeof routes['reports.overview']
  }
  exports: {
    stock: typeof routes['exports.stock']
    lowStock: typeof routes['exports.low_stock']
    movements: typeof routes['exports.movements']
    units: typeof routes['exports.units']
    unitHistory: typeof routes['exports.unit_history']
    customers: typeof routes['exports.customers']
    assets: typeof routes['exports.assets']
    maintenance: typeof routes['exports.maintenance']
    jobs: typeof routes['exports.jobs']
  }
}
