import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { errorResponse } from '@/lib/errors/get-structured-error'
import { validateBody } from '@/lib/api/validate'
import { previewAssetDisposal } from '@/lib/bokslut/assets/asset-service'
import { DisposeAssetSchema, disposalPreviewView } from '@/lib/bokslut/assets/asset-api'

/**
 * POST /api/assets/[id]/dispose/preview: the disposal the form would book,
 * without booking it. The same plan and view the v1 dry run and an agent's
 * staged disposal show (disposalPreviewView), so the disposal page can show
 * "Verifikation som bokförs" before the press, as the other booking screens
 * do. Reads only.
 */
export const POST = withRouteContext(
  'assets.dispose_preview',
  async (request, ctx, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params
    const { supabase, companyId, log, requestId } = ctx
    const validation = await validateBody(request, DisposeAssetSchema)
    if (!validation.success) return validation.response
    try {
      const preview = await previewAssetDisposal(supabase, companyId, id, validation.data)
      return NextResponse.json({ data: disposalPreviewView(preview, validation.data) })
    } catch (err) {
      return errorResponse(err, log, { requestId })
    }
  },
  { uuidParams: { id: 'ASSET_NOT_FOUND' } },
)
