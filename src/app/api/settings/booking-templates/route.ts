import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { z } from 'zod'
import { validateBody } from '@/lib/api/validate'
import { getErrorMessage as getUserErrorMessage } from '@/lib/errors/get-error-message'
import { linesWithoutDimensions } from '@/lib/bookkeeping/template-library'
import { listCompanyBookingTemplates } from '@/lib/bookkeeping/template-lists'
import {
  BookingTemplateAmountModeSchema,
  BookingTemplateCategorySchema,
  BookingTemplateEntityTypeSchema,
  BookingTemplateLineSchema,
} from '@/lib/bookkeeping/booking-template-schemas'

// The GET's read (lib/bookkeeping/template-lists.ts) builds a PostgREST .or()
// filter by string interpolation and guards every interpolated id against a
// strict UUID shape (UUID_RE), as defense-in-depth.

const CreateBookingTemplateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).default(''),
  category: BookingTemplateCategorySchema.default('other'),
  entity_type: BookingTemplateEntityTypeSchema.default('all'),
  lines: z.array(BookingTemplateLineSchema).min(2),
  amount_mode: BookingTemplateAmountModeSchema.default('ratio'),
  team_id: z.string().uuid().optional(),
})

/**
 * GET /api/settings/booking-templates
 * Returns all templates visible to the current user:
 * system + company + team templates.
 *
 * Ordering: most recently used (per current company) first, then by category
 * and name for never-used templates. Usage is tracked in
 * booking_template_usage via POST /[id]/touch.
 */
export const GET = withRouteContext(
  'booking_template.list',
  async (_request, ctx) => {
    const { supabase, companyId } = ctx
    // One read for this route and the settings page's first picture (lib/bookkeeping/template-lists.ts).
    const listed = await listCompanyBookingTemplates(supabase, companyId)
    if (listed.kind === 'invalid_company') {
      return NextResponse.json({ error: 'Invalid company context' }, { status: 400 })
    }
    if (listed.kind === 'failed') {
      return NextResponse.json({ error: getUserErrorMessage(listed.error) }, { status: 500 })
    }
    return NextResponse.json({ data: listed.templates })
  },
)

/**
 * POST /api/settings/booking-templates
 * Create a company-scoped or team-scoped template. A team-scoped template is
 * stored without the dimensions on its lines: the codes are one company's
 * own, and every company of the team books the template.
 */
export const POST = withRouteContext(
  'booking_template.create',
  async (request, ctx) => {
    const { supabase, user } = ctx

    const result = await validateBody(request, CreateBookingTemplateSchema)
    if (!result.success) return result.response

    const body = result.data
    const companyId = body.team_id ? null : ctx.companyId

    const { data, error } = await supabase
      .from('booking_template_library')
      .insert({
        company_id: companyId,
        team_id: body.team_id ?? null,
        created_by: user.id,
        name: body.name,
        description: body.description,
        category: body.category,
        entity_type: body.entity_type,
        lines: body.team_id ? linesWithoutDimensions(body.lines) : body.lines,
        amount_mode: body.amount_mode,
        is_system: false,
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: getUserErrorMessage(error) }, { status: 500 })

    return NextResponse.json({ data }, { status: 201 })
  },
  { requireWrite: true },
)

/**
 * DELETE /api/settings/booking-templates
 * Soft-delete a template by id (company or team scope only, never system).
 */
export const DELETE = withRouteContext(
  'booking_template.delete',
  async (request, ctx) => {
    const { supabase } = ctx

    let id: string | undefined
    try {
      const body = await request.json()
      id = body?.id
    } catch {
      // A body that cannot be read as JSON is the caller's error: answered as a 400.
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

    // RLS prevents deleting system templates (btl_delete policy checks NOT is_system)
    const { error } = await supabase
      .from('booking_template_library')
      .update({ is_active: false })
      .eq('id', id)

    if (error) return NextResponse.json({ error: getUserErrorMessage(error) }, { status: 500 })

    return NextResponse.json({ data: { success: true } })
  },
  { requireWrite: true },
)
