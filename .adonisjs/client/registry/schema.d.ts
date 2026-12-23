/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractRawResponse, ExtractResponse, Method, PathWithRegistry, PatternsByMethod, RouteWithRegistry } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'privacy': {
    methods: ["GET","HEAD"]
    pattern: '/privacy'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_pages_controller').default['privacy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_pages_controller').default['privacy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_pages_controller').default['privacy']>>>
    }
  }
  'support': {
    methods: ["GET","HEAD"]
    pattern: '/support'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_pages_controller').default['support']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_pages_controller').default['support']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_pages_controller').default['support']>>>
    }
  }
  'download.windows': {
    methods: ["GET","HEAD"]
    pattern: '/download/windows'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app_downloads_controller').default['windows']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app_downloads_controller').default['windows']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app_downloads_controller').default['windows']>>>
    }
  }
  'download.android': {
    methods: ["GET","HEAD"]
    pattern: '/download/android'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app_downloads_controller').default['android']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app_downloads_controller').default['android']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app_downloads_controller').default['android']>>>
    }
  }
  'auth.login': {
    methods: ["POST"]
    pattern: '/api/v1/auth/login'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').loginValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').loginValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.resume': {
    methods: ["POST"]
    pattern: '/api/v1/auth/resume'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').resumeValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').resumeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['resume']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['resume']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['resume']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.sharedPc.people': {
    methods: ["POST"]
    pattern: '/api/v1/auth/shared-pc/people'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').sharedPcValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').sharedPcValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['people']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['people']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['people']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.sharedPc.signIn': {
    methods: ["POST"]
    pattern: '/api/v1/auth/shared-pc/sign-in'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').sharedPinSignInValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').sharedPinSignInValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['signIn']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['signIn']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['signIn']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.sharedPc.setPin': {
    methods: ["POST"]
    pattern: '/api/v1/auth/shared-pc/set-pin'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').sharedSetPinValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').sharedSetPinValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['setPin']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['setPin']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['setPin']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.sharedPc.remove': {
    methods: ["POST"]
    pattern: '/api/v1/auth/shared-pc/remove'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').sharedPcValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').sharedPcValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['unregister']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['unregister']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['unregister']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'health': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/health'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'auth.me': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/auth/me'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['show']>>>
    }
  }
  'auth.logout': {
    methods: ["POST"]
    pattern: '/api/v1/auth/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['destroy']>>>
    }
  }
  'auth.refresh': {
    methods: ["POST"]
    pattern: '/api/v1/auth/refresh'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['refresh']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['refresh']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['refresh']>>>
    }
  }
  'auth.password': {
    methods: ["PUT"]
    pattern: '/api/v1/auth/password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').changePasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').changePasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['changePassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['changePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/access_tokens_controller').default['changePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.sharedPc.register': {
    methods: ["POST"]
    pattern: '/api/v1/auth/shared-pc'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').registerSharedPcValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').registerSharedPcValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['register']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['register']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['register']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.pin': {
    methods: ["PUT"]
    pattern: '/api/v1/auth/pin'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').setPinValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').setPinValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['setPin']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['setPin']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['setPin']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.devices': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/auth/devices'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['mine']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['mine']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['mine']>>>
    }
  }
  'auth.remember': {
    methods: ["POST"]
    pattern: '/api/v1/auth/devices'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').rememberDeviceValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').rememberDeviceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['remember']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['remember']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['remember']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.forgetDevice': {
    methods: ["DELETE"]
    pattern: '/api/v1/auth/devices/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetMine']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetMine']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetMine']>>>
    }
  }
  'push.register': {
    methods: ["PUT"]
    pattern: '/api/v1/push/device'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/push').registerPushValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/push').registerPushValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/push_controller').default['register']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/push_controller').default['register']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/push_controller').default['register']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'push.unregister': {
    methods: ["DELETE"]
    pattern: '/api/v1/push/device'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/push_controller').default['unregister']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/push_controller').default['unregister']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/push_controller').default['unregister']>>>
    }
  }
  'push.settings': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/push/settings'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/push_controller').default['settings']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/push_controller').default['settings']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/push_controller').default['settings']>>>
    }
  }
  'push.saveSettings': {
    methods: ["PUT"]
    pattern: '/api/v1/push/settings'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/push').pushSettingsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/push').pushSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/push_controller').default['saveSettings']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/push_controller').default['saveSettings']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/push_controller').default['saveSettings']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'push.test': {
    methods: ["POST"]
    pattern: '/api/v1/push/test'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/push_controller').default['test']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/push_controller').default['test']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/push_controller').default['test']>>>
    }
  }
  'users.names': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/users/names'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['names']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['names']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/users_controller').default['names']>>>
    }
  }
  'permissions.catalogue': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/permissions/catalogue'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['catalogue']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['catalogue']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['catalogue']>>>
    }
  }
  'users.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/users'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/users_controller').default['index']>>>
    }
  }
  'users.store': {
    methods: ["POST"]
    pattern: '/api/v1/users'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').createUserValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').createUserValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/users_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.update': {
    methods: ["PUT"]
    pattern: '/api/v1/users/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').updateUserValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/user').updateUserValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/users_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/users_controller').default['destroy']>>>
    }
  }
  'users.permissions': {
    methods: ["PUT"]
    pattern: '/api/v1/users/:id/permissions'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').setUserPermissionsValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/user').setUserPermissionsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['setPermissions']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['setPermissions']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/users_controller').default['setPermissions']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.devices': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/users/:id/devices'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['ofUser']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['ofUser']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['ofUser']>>>
    }
  }
  'users.forgetDevices': {
    methods: ["DELETE"]
    pattern: '/api/v1/users/:id/devices'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetForUser']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetForUser']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetForUser']>>>
    }
  }
  'users.forgetDevice': {
    methods: ["DELETE"]
    pattern: '/api/v1/users/:id/devices/:deviceLoginId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; deviceLoginId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetForUser']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetForUser']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/device_logins_controller').default['forgetForUser']>>>
    }
  }
  'sharedPcs.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/shared-pcs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['index']>>>
    }
  }
  'sharedPcs.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/shared-pcs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/shared_pcs_controller').default['destroy']>>>
    }
  }
  'groups.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/groups'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['index']>>>
    }
  }
  'groups.store': {
    methods: ["POST"]
    pattern: '/api/v1/groups'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').groupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').groupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'groups.update': {
    methods: ["PUT"]
    pattern: '/api/v1/groups/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').groupValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/user').groupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'groups.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/groups/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/groups_controller').default['destroy']>>>
    }
  }
  'audit.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/audit-logs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/stock').listValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/audit_logs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/audit_logs_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/audit_logs_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'scan': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/scan/:code'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { code: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['scan']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['scan']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['scan']>>>
    }
  }
  'products.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/stock').listValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.suppliers': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/suppliers'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['suppliers']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['suppliers']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['suppliers']>>>
    }
  }
  'products.categories': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/categories'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['categories']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['categories']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['categories']>>>
    }
  }
  'products.bulk_add': {
    methods: ["POST"]
    pattern: '/api/v1/products/bulk-add'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').bulkAddValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').bulkAddValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['bulkAdd']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['bulkAdd']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['bulkAdd']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.summary': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/summary'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['summary']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['summary']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['summary']>>>
    }
  }
  'products.store': {
    methods: ["POST"]
    pattern: '/api/v1/products'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').createProductValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').createProductValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['show']>>>
    }
  }
  'products.update': {
    methods: ["PUT"]
    pattern: '/api/v1/products/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').updateProductValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').updateProductValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/products/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['destroy']>>>
    }
  }
  'products.adjust': {
    methods: ["POST"]
    pattern: '/api/v1/products/:id/adjust'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').adjustValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').adjustValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['adjust']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['adjust']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['adjust']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.order': {
    methods: ["POST"]
    pattern: '/api/v1/products/:id/order'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').orderValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').orderValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['order']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['order']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['order']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.receive': {
    methods: ["POST"]
    pattern: '/api/v1/products/:id/receive'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').receiveValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').receiveValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['receive']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['receive']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['receive']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.movements': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/:id/movements'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/stock').listValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['movements']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['movements']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['movements']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'products.image': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/:id/image'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['image']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['image']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['image']>>>
    }
  }
  'products.image.upload': {
    methods: ["POST"]
    pattern: '/api/v1/products/:id/image'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['uploadImage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['uploadImage']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['uploadImage']>>>
    }
  }
  'products.image.delete': {
    methods: ["DELETE"]
    pattern: '/api/v1/products/:id/image'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['deleteImage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['deleteImage']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['deleteImage']>>>
    }
  }
  'products.images.store': {
    methods: ["POST"]
    pattern: '/api/v1/products/:id/images'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['uploadImage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['uploadImage']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['uploadImage']>>>
    }
  }
  'products.images.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/products/:id/images/:imageId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; imageId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['showImage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['showImage']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['showImage']>>>
    }
  }
  'products.images.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/products/:id/images/:imageId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; imageId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/products_controller').default['deleteImageById']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/products_controller').default['deleteImageById']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/products_controller').default['deleteImageById']>>>
    }
  }
  'stock.check_out': {
    methods: ["POST"]
    pattern: '/api/v1/stock/check-out'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').checkOutValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').checkOutValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkOut']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkOut']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkOut']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'stock.check_in': {
    methods: ["POST"]
    pattern: '/api/v1/stock/check-in'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').checkInValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').checkInValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkIn']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkIn']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkIn']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'stock.toggle': {
    methods: ["POST"]
    pattern: '/api/v1/stock/toggle'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').toggleValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').toggleValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['toggle']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['toggle']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['toggle']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'stock.bulk': {
    methods: ["POST"]
    pattern: '/api/v1/stock/bulk'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').bulkCheckValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').bulkCheckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['bulk']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['bulk']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['bulk']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'stock.movements': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/stock/movements'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/stock').listValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['movements']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['movements']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['movements']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'stock.checked_out': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/stock/checked-out'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkedOut']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkedOut']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['checkedOut']>>>
    }
  }
  'reminders.low_stock': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/reminders/low-stock'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['reminders']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['reminders']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/stock_controller').default['reminders']>>>
    }
  }
  'units.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/units'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/stock').listValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'units.store': {
    methods: ["POST"]
    pattern: '/api/v1/units'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').createUnitValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').createUnitValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'units.timeline': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/units/serial/:serial/timeline'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { serial: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['timeline']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['timeline']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['timeline']>>>
    }
  }
  'units.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/units/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['show']>>>
    }
  }
  'units.status': {
    methods: ["POST"]
    pattern: '/api/v1/units/:id/status'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').unitStatusValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').unitStatusValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['updateStatus']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['updateStatus']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['updateStatus']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'units.assign': {
    methods: ["POST"]
    pattern: '/api/v1/units/:id/assign'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').unitAssignValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').unitAssignValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['assign']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['assign']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['assign']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'units.notes': {
    methods: ["POST"]
    pattern: '/api/v1/units/:id/notes'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').unitNoteValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').unitNoteValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['addNote']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['addNote']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['addNote']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'units.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/units/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/units_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/units_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/units_controller').default['destroy']>>>
    }
  }
  'customers.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/customers'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/stock').listValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.store': {
    methods: ["POST"]
    pattern: '/api/v1/customers'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').customerValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').customerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/customers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['show']>>>
    }
  }
  'customers.update': {
    methods: ["PUT"]
    pattern: '/api/v1/customers/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').customerValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').customerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/customers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroy']>>>
    }
  }
  'customers.machines.store': {
    methods: ["POST"]
    pattern: '/api/v1/customers/:id/machines'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').machineValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').machineValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['storeMachine']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['storeMachine']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['storeMachine']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.machines.update': {
    methods: ["PUT"]
    pattern: '/api/v1/customers/:id/machines/:machineId'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/stock').machineValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; machineId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/stock').machineValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['updateMachine']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['updateMachine']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['updateMachine']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.machines.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/customers/:id/machines/:machineId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; machineId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroyMachine']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroyMachine']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroyMachine']>>>
    }
  }
  'jobs.meta': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs/meta'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['meta']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['meta']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['meta']>>>
    }
  }
  'jobs.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/job').jobListValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.store': {
    methods: ["POST"]
    pattern: '/api/v1/jobs'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/job').createJobValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/job').createJobValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['show']>>>
    }
  }
  'jobs.update': {
    methods: ["PUT"]
    pattern: '/api/v1/jobs/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/job').updateJobValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/job').updateJobValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/jobs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroy']>>>
    }
  }
  'jobs.parts.store': {
    methods: ["POST"]
    pattern: '/api/v1/jobs/:id/parts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/job').jobPartValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/job').jobPartValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['addPart']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['addPart']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['addPart']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.parts.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/jobs/:id/parts/:partId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; partId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['removePart']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['removePart']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['removePart']>>>
    }
  }
  'jobs.sheet': {
    methods: ["PUT"]
    pattern: '/api/v1/jobs/:id/sheet'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/job').jobSheetValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/job').jobSheetValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['saveSheet']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['saveSheet']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['saveSheet']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.signature': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs/:id/signature'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['signature']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['signature']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['signature']>>>
    }
  }
  'jobs.complete': {
    methods: ["POST"]
    pattern: '/api/v1/jobs/:id/complete'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['complete']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['complete']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['complete']>>>
    }
  }
  'jobs.reopen': {
    methods: ["POST"]
    pattern: '/api/v1/jobs/:id/reopen'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['reopen']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['reopen']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['reopen']>>>
    }
  }
  'assets.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/assets'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/asset').assetListValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'assets.manufacturers': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/assets/manufacturers'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['manufacturers']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['manufacturers']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['manufacturers']>>>
    }
  }
  'assets.store': {
    methods: ["POST"]
    pattern: '/api/v1/assets'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/asset').createAssetValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/asset').createAssetValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'assets.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/assets/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['show']>>>
    }
  }
  'assets.update': {
    methods: ["PUT"]
    pattern: '/api/v1/assets/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/asset').updateAssetValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/asset').updateAssetValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'assets.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/assets/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/assets_controller').default['destroy']>>>
    }
  }
  'maintenance.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/maintenance'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/asset').planListValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'maintenance.store': {
    methods: ["POST"]
    pattern: '/api/v1/maintenance'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/asset').createPlanValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/asset').createPlanValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'maintenance.upcoming': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/maintenance/upcoming'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/asset').upcomingValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['upcoming']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['upcoming']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['upcoming']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'maintenance.run': {
    methods: ["POST"]
    pattern: '/api/v1/maintenance/run'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['run']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['run']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['run']>>>
    }
  }
  'maintenance.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/maintenance/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['show']>>>
    }
  }
  'maintenance.update': {
    methods: ["PUT"]
    pattern: '/api/v1/maintenance/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/asset').updatePlanValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/asset').updatePlanValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'maintenance.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/maintenance/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['destroy']>>>
    }
  }
  'maintenance.generate': {
    methods: ["POST"]
    pattern: '/api/v1/maintenance/:id/generate'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['generate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['generate']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/maintenance_controller').default['generate']>>>
    }
  }
  'reports.overview': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/reports/overview'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/asset').reportRangeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/reports_controller').default['overview']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/reports_controller').default['overview']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/reports_controller').default['overview']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'exports.stock': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/stock.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['stock']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['stock']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['stock']>>>
    }
  }
  'exports.low_stock': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/low-stock.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['lowStock']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['lowStock']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['lowStock']>>>
    }
  }
  'exports.movements': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/movements.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['movements']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['movements']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['movements']>>>
    }
  }
  'exports.units': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/units.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['units']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['units']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['units']>>>
    }
  }
  'exports.unit_history': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/units/:serial/history.csv'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { serial: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['unitHistory']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['unitHistory']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['unitHistory']>>>
    }
  }
  'exports.customers': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/customers.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['customers']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['customers']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['customers']>>>
    }
  }
  'exports.assets': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/assets.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['assets']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['assets']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['assets']>>>
    }
  }
  'exports.maintenance': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/maintenance.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['maintenance']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['maintenance']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['maintenance']>>>
    }
  }
  'exports.jobs': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/exports/jobs.csv'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['jobs']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['jobs']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/exports_controller').default['jobs']>>>
    }
  }
}

export namespace Route {
  export type Request<Name extends keyof typeof routes> = RouteWithRegistry.Request<typeof routes, Name>
  export type Response<Name extends keyof typeof routes> = RouteWithRegistry.Response<typeof routes, Name>
  export type Params<Name extends keyof typeof routes> = RouteWithRegistry.Params<typeof routes, Name>
  export type Body<Name extends keyof typeof routes> = RouteWithRegistry.Body<typeof routes, Name>
  export type Query<Name extends keyof typeof routes> = RouteWithRegistry.Query<typeof routes, Name>
  export type Error<Name extends keyof typeof routes> = RouteWithRegistry.Error<typeof routes, Name>
}

export namespace Path {
  export type Request<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Request<typeof routes, M, P>
  export type Response<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Response<typeof routes, M, P>
  export type Params<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Params<typeof routes, M, P>
  export type Body<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Body<typeof routes, M, P>
  export type Query<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Query<typeof routes, M, P>
  export type Error<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Error<typeof routes, M, P>
}
