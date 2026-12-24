'use client'

import dynamic from 'next/dynamic'
import { useLocale, useTranslations } from 'next-intl'
import useSWR from 'swr'
import { stripFrontMatter } from '@/lib/agent-skills/front-matter'
import type { KnowledgeOption } from '@/lib/agent-skills/knowledge-choices'
import { knowledgeTextNote } from '@/lib/agent-skills/knowledge-list'
import { formatDateLong } from '@/lib/utils'
import { CopyIcon } from './CopyIcon'
import { readBody } from './data'
import { Folder } from './Folder'
import { itemHue } from './hues'
import { useKnowledgeDesc, useKnowledgeName } from './knowledge-labels'
import styles from './skills.module.css'
import { ProseWait } from '@/components/ui/wait-line'

// The Markdown parser loads with the first item that is opened, not with the folders.
// bokföring.ai: while it loads, the text's place keeps the text's own bars
// (a body that lands before the parser no longer leaves the place empty).
function MarkdownWait() {
  const t = useTranslations('skills_registry')
  return <ProseWait label={t('loading_short')} />
}
const Markdown = dynamic(() => import('@/components/agent/MarkdownMessage'), { loading: () => <MarkdownWait /> })

/**
 * One knowledge item, plainly: its folder, its name and one line, who keeps
 * it, and the text the AI reads, shown directly with a copy control. The
 * text is read as the item's page reads it (GET /api/skills?slug=, the same
 * key, so the two share one read). It is shown from after the file's front
 * matter (lib/agent-skills/front-matter.ts); the copy control copies the
 * whole text, front matter included.
 *
 * Above the text of an item Accounted ships, one quiet line says that it is
 * written for the AI, and for a general item that it is in English
 * (knowledgeTextNote). An item the company wrote has no such line.
 *
 * Nothing about flows: an item is read here, not handed out.
 */
export function KnowledgeItemView({ option, companyId }: { option: KnowledgeOption; companyId: string }) {
  const t = useTranslations('skills_registry')
  const locale = useLocale()
  const name = useKnowledgeName()(option.id, option.title)
  const desc = useKnowledgeDesc()(option.id, option.summary)
  const body = useSWR(['/api/skills', companyId, option.id], ([url, , slug]) => readBody(`${url}?slug=${encodeURIComponent(slug)}`))
  // As the item's page words it: the day it was reviewed when the registry carries one, otherwise who reviews it.
  const reviewed = option.reviewed_at ? t('reviewed_on', { date: formatDateLong(option.reviewed_at, locale) }) : t('reviewed_accounted')
  const note = knowledgeTextNote(option.tier)

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        <Folder hue={itemHue('rules', option.id)} size={72} open />
        <div className="min-w-0 space-y-1">
          <h3 className="break-words text-[15px] font-medium text-strong">{name}</h3>
          <div className="break-words text-[13px] text-foreground/80">{desc}</div>
          <div className="text-xs text-muted-foreground">{reviewed}</div>
        </div>
      </div>
      <section aria-labelledby="knowledge-item-text" className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h4 id="knowledge-item-text" className="text-xs font-medium text-foreground/80">
            {t('ai_text_title')}
          </h4>
          <CopyIcon text={body.data} label={t('copy_contents')} />
        </div>
        {note && <div className="text-xs text-muted-foreground">{t(`ai_text_note_${note}`)}</div>}
        <div className={styles.mdBody}>
          {body.data ? <Markdown text={stripFrontMatter(body.data)} /> : body.error ? <span className={styles.muted}>{t('body_failed_pack')}</span> : <ProseWait label={t('loading_short')} />}
        </div>
      </section>
    </div>
  )
}
