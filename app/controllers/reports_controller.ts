import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Job from '#models/job'
import MaintenancePlan from '#models/maintenance_plan'
import { reportRangeValidator } from '#validators/asset'
import { loadPlanExtras, presentPlan } from '#controllers/maintenance_controller'
import { today } from '#services/maintenance_service'
import { hiddenJobIds } from '#services/job_visibility'

const nameOf = (user: { full_name: string | null; email: string }) =>
  user.full_name?.trim() || user.email

const pounds = (pence: unknown) => Math.round(Number(pence ?? 0)) / 100

/** Monday of the week the date is in. */
const weekOf = (d: DateTime) => d.startOf('week').toISODate()!

export default class ReportsController {
  /**
   * Everything the reporting dashboard shows, for one date range (default:
   * the last 90 days). "In range" figures count jobs completed / created /
   * parts used between `from` and `to` (both days included). Live figures
   * (open jobs, stock, plans) are as of now.
   */
  async overview(ctx: HttpContext) {
    const { request } = ctx
    const input = await request.validateUsing(reportRangeValidator, { data: request.qs() })
    const now = today()
    const to = input.to ? DateTime.fromISO(input.to.toISODate()!, { zone: 'utc' }) : now
    const from = input.from
      ? DateTime.fromISO(input.from.toISODate()!, { zone: 'utc' })
      : to.minus({ days: 89 })
    if (from > to)
      throw new Exception('The start date must be before the end date', { status: 422 })
    if (to.diff(from, 'days').days > 3 * 366) {
      throw new Exception('Choose a range of 3 years or less', { status: 422 })
    }
    const start = from.toSQL()!
    const end = to.plus({ days: 1 }).toSQL()!
    const todayIso = now.toISODate()!

    // ---------- Jobs ----------
    const [jobCounts] = await db
      .from('jobs')
      .select(db.raw("COUNT(*) FILTER (WHERE status = 'open') as open"))
      .select(db.raw("COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress"))
      .select(
        // A job running over several days is only overdue after its last day.
        db.raw(
          "COUNT(*) FILTER (WHERE status <> 'completed' AND COALESCE(scheduled_until, scheduled_for) < ?) as overdue",
          [todayIso]
        )
      )
      .select(
        db.raw('COUNT(*) FILTER (WHERE completed_at >= ? AND completed_at < ?) as completed', [
          start,
          end,
        ])
      )
      .select(
        db.raw('COUNT(*) FILTER (WHERE created_at >= ? AND created_at < ?) as created', [
          start,
          end,
        ])
      )
      .select(
        db.raw(
          'AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 86400) FILTER (WHERE completed_at >= ? AND completed_at < ?) as avg_days',
          [start, end]
        )
      )

    const byType = await db
      .from('jobs')
      .where('completed_at', '>=', start)
      .where('completed_at', '<', end)
      .groupBy('job_type')
      .select('job_type')
      .count('* as count')

    // Created / completed per week across the range.
    const weekly = new Map<string, { week: string; created: number; completed: number }>()
    for (let w = from.startOf('week'); w <= to; w = w.plus({ weeks: 1 })) {
      weekly.set(w.toISODate()!, { week: w.toISODate()!, created: 0, completed: 0 })
    }
    const createdRows = await db
      .from('jobs')
      .where('created_at', '>=', start)
      .where('created_at', '<', end)
      .select('created_at')
    for (const r of createdRows) {
      const k = weekOf(DateTime.fromJSDate(new Date(r.created_at), { zone: 'utc' }))
      const b = weekly.get(k)
      if (b) b.created++
    }
    const completedJobs = await Job.query()
      .where('completed_at', '>=', start)
      .where('completed_at', '<', end)
      .preload('people')
      .select(
        'id',
        'completed_at',
        'sheet_answers',
        'plan_id',
        'scheduled_for',
        'scheduled_until',
        'customer_id',
        'customer_name'
      )
    for (const j of completedJobs) {
      const b = weekly.get(weekOf(j.completedAt!.setZone('utc')))
      if (b) b.completed++
    }

    // ---------- Engineer workload ----------
    // Admins (anyone in a full-access group) and shared PC sign-ins are left out.
    const users = await db
      .from('users')
      .where('is_active', true)
      .where('account_type', 'person')
      .whereNotIn(
        'id',
        db
          .from('user_groups')
          .join('groups', 'groups.id', 'user_groups.group_id')
          .where('groups.all_access', true)
          .select('user_groups.user_id')
      )
      .select('id', 'full_name', 'email')
    const openByUser = await db
      .from('job_users')
      .join('jobs', 'jobs.id', 'job_users.job_id')
      .whereNot('jobs.status', 'completed')
      .groupBy('job_users.user_id')
      .select('job_users.user_id')
      .count('* as open')
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE COALESCE(jobs.scheduled_until, jobs.scheduled_for) >= ? AND jobs.scheduled_for < ?) as next_week',
          [todayIso, now.plus({ days: 7 }).toISODate()!]
        )
      )
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE COALESCE(jobs.scheduled_until, jobs.scheduled_for) < ?) as overdue',
          [todayIso]
        )
      )
    // Parts count once used, i.e. when their job was completed.
    const partsByUser = await db
      .from('job_parts')
      .where('used_at', '>=', start)
      .where('used_at', '<', end)
      .whereNotNull('added_by')
      .groupBy('added_by')
      .select('added_by')
      .sum('quantity as qty')

    const work = new Map<
      number,
      {
        userId: number
        name: string
        openJobs: number
        dueNext7Days: number
        overdueJobs: number
        completedJobs: number
        hoursOnSite: number
        partsFitted: number
      }
    >()
    for (const u of users) {
      work.set(u.id, {
        userId: u.id,
        name: nameOf(u),
        openJobs: 0,
        dueNext7Days: 0,
        overdueJobs: 0,
        completedJobs: 0,
        hoursOnSite: 0,
        partsFitted: 0,
      })
    }
    for (const r of openByUser) {
      const w = work.get(r.user_id)
      if (!w) continue
      w.openJobs = Number(r.open)
      w.dueNext7Days = Number(r.next_week)
      w.overdueJobs = Number(r.overdue)
    }
    for (const j of completedJobs) {
      const hours = Number((j.sheetAnswers ?? {}).hours_on_site)
      for (const p of j.people) {
        const w = work.get(p.id)
        if (!w) continue
        w.completedJobs++
        if (Number.isFinite(hours) && hours > 0) w.hoursOnSite += hours
      }
    }
    for (const r of partsByUser) {
      const w = work.get(r.added_by)
      if (w) w.partsFitted = Number(r.qty)
    }
    const engineers = [...work.values()]
      .map((w) => ({ ...w, hoursOnSite: Math.round(w.hoursOnSite * 10) / 10 }))
      .sort(
        (a, b) =>
          b.openJobs + b.completedJobs - (a.openJobs + a.completedJobs) ||
          a.name.localeCompare(b.name)
      )

    // ---------- Parts used ----------
    const partRows = await db
      .from('job_parts')
      .leftJoin('products', 'products.id', 'job_parts.product_id')
      .where('job_parts.used_at', '>=', start)
      .where('job_parts.used_at', '<', end)
      .groupBy('job_parts.product_id', 'job_parts.product_name')
      .select('job_parts.product_id', 'job_parts.product_name')
      .sum('job_parts.quantity as qty')
      .select(db.raw('SUM(job_parts.quantity * COALESCE(products.cost_price, 0)) as cost'))
      .select(db.raw('SUM(job_parts.quantity * COALESCE(products.customer_price, 0)) as value'))
      .count('* as lines')
      .orderBy('qty', 'desc')
    const parts = {
      totalItems: partRows.reduce((s, r) => s + Number(r.qty), 0),
      totalCost: pounds(partRows.reduce((s, r) => s + Number(r.cost), 0)),
      totalValue: pounds(partRows.reduce((s, r) => s + Number(r.value), 0)),
      top: partRows.slice(0, 15).map((r) => ({
        productId: r.product_id,
        name: r.product_name,
        quantity: Number(r.qty),
        cost: pounds(r.cost),
        value: pounds(r.value),
      })),
    }

    // ---------- Stock ----------
    const [stock] = await db
      .from('products')
      .count('* as products')
      .sum('quantity as units')
      .sum('checked_out_quantity as checked_out')
      .select(db.raw('COALESCE(SUM(quantity * cost_price), 0) as stock_cost'))
      .select(db.raw('COALESCE(SUM(quantity * customer_price), 0) as stock_value'))
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE quantity + checked_out_quantity <= reorder_level) as low_stock'
        )
      )
      .select(db.raw('COUNT(*) FILTER (WHERE quantity + checked_out_quantity = 0) as out_of_stock'))
      .select(db.raw('COALESCE(SUM(on_order_quantity * cost_price), 0) as on_order_cost'))
    const unitStatus = await db.from('units').groupBy('status').select('status').count('* as count')
    const topStockValue = await db
      .from('products')
      .where('quantity', '>', 0)
      .select('id', 'name', 'quantity')
      .select(db.raw('quantity * cost_price as cost'))
      .orderBy('cost', 'desc')
      .limit(10)

    // ---------- Customers ----------
    const customerRows = await db
      .from('jobs')
      .where('completed_at', '>=', start)
      .where('completed_at', '<', end)
      .groupBy('customer_id', 'customer_name')
      .select('customer_id', 'customer_name')
      .count('* as jobs')
      .orderBy('jobs', 'desc')
      .limit(10)

    // ---------- Assets ----------
    const [assets] = await db
      .from('machines')
      .count('* as total')
      .select(db.raw("COUNT(*) FILTER (WHERE status = 'active') as active"))
      .select(db.raw("COUNT(*) FILTER (WHERE status = 'out_of_service') as out_of_service"))
      .select(db.raw("COUNT(*) FILTER (WHERE status = 'retired') as retired"))
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE warranty_expires >= ? AND warranty_expires < ?) as warranty_ending',
          [todayIso, now.plus({ days: 90 }).toISODate()!]
        )
      )
    const [{ count: noPlan }] = await db
      .from('machines')
      .where('status', 'active')
      .whereNotExists((q) =>
        q
          .from('maintenance_plans')
          .whereRaw('maintenance_plans.machine_id = machines.id')
          .where('is_active', true)
      )
      .count('* as count')

    // ---------- Planned maintenance ----------
    const plans = await MaintenancePlan.query().where('is_active', true)
    const extras = await loadPlanExtras(plans, await hiddenJobIds(ctx))
    const presented = plans.map((p) => presentPlan(p, extras))
    const in30 = now.plus({ days: 30 }).toISODate()!
    const ppmDone = completedJobs.filter((j) => j.planId)
    const onTime = ppmDone.filter(
      (j) =>
        !j.scheduledFor ||
        j.completedAt!.setZone('utc').startOf('day') <= (j.scheduledUntil ?? j.scheduledFor)
    ).length
    const maintenance = {
      activePlans: plans.length,
      overdue: presented.filter((p) => p.state === 'overdue').length,
      dueNext30Days: presented.filter((p) => p.state !== 'overdue' && p.nextVisit <= in30).length,
      completedInRange: ppmDone.length,
      completedOnTime: onTime,
      onTimePercent: ppmDone.length ? Math.round((onTime / ppmDone.length) * 100) : null,
      upcoming: presented
        .sort((a, b) => (a.nextVisit < b.nextVisit ? -1 : 1))
        .slice(0, 12)
        .map((p) => ({
          planId: p.id,
          title: p.title,
          machineId: p.machineId,
          machineName: p.machineName,
          customerName: p.customerName,
          date: p.nextVisit,
          state: p.state,
          openJob: p.openJob,
        })),
    }

    return {
      data: {
        range: { from: from.toISODate(), to: to.toISODate() },
        jobs: {
          open: Number(jobCounts.open),
          inProgress: Number(jobCounts.in_progress),
          overdue: Number(jobCounts.overdue),
          completed: Number(jobCounts.completed),
          created: Number(jobCounts.created),
          avgDaysToComplete:
            jobCounts.avg_days === null ? null : Math.round(Number(jobCounts.avg_days) * 10) / 10,
          completedByType: byType.map((r) => ({ jobType: r.job_type, count: Number(r.count) })),
          weekly: [...weekly.values()],
        },
        engineers,
        parts,
        stock: {
          products: Number(stock.products),
          unitsOnHand: Number(stock.units ?? 0),
          checkedOut: Number(stock.checked_out ?? 0),
          stockCost: pounds(stock.stock_cost),
          stockValue: pounds(stock.stock_value),
          onOrderCost: pounds(stock.on_order_cost),
          lowStock: Number(stock.low_stock),
          outOfStock: Number(stock.out_of_stock),
          unitsByStatus: unitStatus.map((r) => ({ status: r.status, count: Number(r.count) })),
          topByValue: topStockValue.map((r) => ({
            productId: r.id,
            name: r.name,
            quantity: Number(r.quantity),
            cost: pounds(r.cost),
          })),
        },
        customers: customerRows.map((r) => ({
          customerId: r.customer_id,
          name: r.customer_name,
          jobs: Number(r.jobs),
        })),
        assets: {
          total: Number(assets.total),
          active: Number(assets.active),
          outOfService: Number(assets.out_of_service),
          retired: Number(assets.retired),
          warrantyEndingIn90Days: Number(assets.warranty_ending),
          activeWithoutPlan: Number(noPlan),
        },
        maintenance,
      },
    }
  }
}
