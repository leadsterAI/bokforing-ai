/**
 * A text of several sentences, one sentence a line (our rule for what a
 * person reads), each line balanced where it has to break. No hooks: server
 * and client components both use it.
 */
export function SentenceLines({ text }: { text: string }) {
  return (
    <>
      {text.split(/(?<=[.?!])\s+/).map((sentence, i) => (
        <span key={i} className="block [text-wrap:balance]">
          {sentence}
        </span>
      ))}
    </>
  )
}
