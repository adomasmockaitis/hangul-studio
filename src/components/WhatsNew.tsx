import { BookOpen, CheckCircle2, Cloud, GraduationCap, Layers, Mic, PenLine, Sparkles, type LucideIcon } from 'lucide-react'
import { Button } from './ui'
import { LATEST_RELEASE, markDriveHintDone, markReleaseSeen, needsDriveHint, releasePopup, type ReleaseIcon } from '../lib/releases'
import { navigate } from '../lib/route'
import { playSound } from '../lib/sounds'
import { useAccount } from '../account'

const ICONS: Record<ReleaseIcon, LucideIcon> = {
  graduation: GraduationCap,
  book: BookOpen,
  mic: Mic,
  sparkles: Sparkles,
  check: CheckCircle2,
  layers: Layers,
  cloud: Cloud,
  pen: PenLine,
}

/**
 * „Neu in Hangul Studio“-Fenster: ein Fenster pro Besuch, bis zu drei große Updates untereinander,
 * kleine Verbesserungen als Zeilen unter „Außerdem“. Für frühere Drive-Nutzer zusätzlich der Hinweis aufs Konto.
 */
export function WhatsNew({ onClose, force = false }: { onClose: () => void; force?: boolean }) {
  const account = useAccount()
  const popup = releasePopup(force)
  const majors = popup?.majors ?? []
  const minors = popup?.minors ?? []
  const driveHint = needsDriveHint() && !account.user

  const close = () => {
    markReleaseSeen(LATEST_RELEASE.id)
    if (driveHint) markDriveHintDone()
    playSound('tap')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-end bg-black/40 sm:place-items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whatsnew-title"
        className="sheet-up max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-page p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[32px] dark:bg-surface"
      >
        <div className="mb-6 text-center">
          <div className="font-ko mx-auto mb-4 grid h-16 w-16 place-items-center rounded-[18px] bg-accent text-3xl font-bold text-white shadow-lg" aria-hidden>
            한
          </div>
          <h2 id="whatsnew-title" className="text-3xl font-bold tracking-tight text-label">
            Neu in Hangul Studio
          </h2>
        </div>

        <div className="space-y-7">
          {majors.map((r) => (
            <section key={r.id}>
              <h3 className="mb-3 text-center text-[15px] font-semibold text-accent">{r.subtitle}</h3>
              <ul className="space-y-5">
                {r.features.map((f) => {
                  const Icon = ICONS[f.icon]
                  return (
                    <li key={f.title} className="flex gap-4">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: f.color }}>
                        <Icon size={22} />
                      </span>
                      <div>
                        <p className="font-semibold leading-tight text-label">{f.title}</p>
                        <p className="mt-0.5 text-sm leading-snug text-label-2">{f.text}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}

          {minors.length > 0 && (
            <section>
              <h3 className="mb-2 text-center text-[15px] font-semibold text-label-2">Außerdem</h3>
              <ul className="space-y-1.5 rounded-2xl bg-surface-2 p-3 text-sm text-label-2">
                {minors.map((r) => (
                  <li key={r.id} className="flex gap-2">
                    <span className="text-accent">•</span>
                    <span>{r.summary}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {driveHint && (
            <section className="rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed text-label-2">
              <p className="mb-1 flex items-center gap-2 font-semibold text-label">
                <Cloud size={17} className="text-accent" /> Google-Drive-Abgleich ersetzt
              </p>
              Der Drive-Abgleich wurde durch das Hangul-Studio-Konto ersetzt. Deine Wörter auf diesem Gerät sind noch da. Melde
              dich mit Google an, damit sie wieder auf allen Geräten abgeglichen werden.
            </section>
          )}
        </div>

        <div className="mt-6 space-y-2">
          {driveHint && (
            <Button
              size="lg"
              fullWidth
              onClick={() => {
                close()
                navigate('/einstellungen/konto')
              }}
            >
              <Cloud size={18} /> Mit Google anmelden
            </Button>
          )}
          <Button size="lg" fullWidth variant={driveHint ? 'secondary' : 'primary'} onClick={close}>
            {driveHint ? 'Später' : 'Weiter'}
          </Button>
        </div>
      </div>
    </div>
  )
}
