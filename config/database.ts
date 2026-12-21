import { readFileSync } from 'node:fs'
import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

const dbConfig = defineConfig({
  connection: 'pg',

  connections: {
    pg: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD')?.release(),
        database: env.get('DB_DATABASE'),
        ssl: env.get('DB_SSL')
          ? {
              rejectUnauthorized: true,
              // Managed databases (e.g. DigitalOcean) sign with their own CA certificate
              ca: env.get('DB_SSL_CA') ? readFileSync(env.get('DB_SSL_CA')!, 'utf8') : undefined,
            }
          : false,
      },
      pool: { min: 1, max: 10 },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      schemaGeneration: {
        enabled: true,
        rulesPaths: ['./database/schema_rules.js'],
      },
      debug: false,
    },
  },
})

export default dbConfig
