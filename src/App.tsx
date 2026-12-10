import { lazy, Suspense, useEffect, useState } from 'react'
import {
  BookMarked,
  BookOpen,
  GraduationCap,
  House,
  Lock,
  Mic,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { AiStatusPill } from './components/AiStatusPill'
import { IconButton, useConfirm } from './components/ui'
import { getActiveTest, isTabLockedByTest, useCurrentActiveTest } from './lib/activeTest'
import { navigate, parseLearnSection, useRoute, type MainTab, type Tab } from './lib/route'
import { playSound } from './lib/sounds'
import { useLandscapePhone } from './lib/useLandscape'
import { shouldShowOnboarding } from './lib/onboarding'
import { isFreshInstall, markReleaseSeen, needsDriveHint, releasePopup } from './lib/releases'

const NAV: readonly { id: MainTab; label: string; icon: LucideIcon }[] = [
  { id: 'heute', label: 'Heute', icon: House },
  { id: 'lernen', label: 'Lernen', icon: GraduationCap },
  { id: 'geschichten', label: 'Geschichten', icon: BookOpen },
  { id: 'sprechen', label: 'Sprechen', icon: Mic },
  { id: 'woerter', label: 'Wörter', icon: BookMarked },
]

const Today = lazy(() => import('./views/Today').then((m) => ({ default: m.Today })))
const WhatsNew = lazy(() => import('./components/WhatsNew').then((m) => ({ default: m.WhatsNew })))
const Onboarding = lazy(() => import('./components/Onboarding').then((m) => ({ default: m.Onboarding })))
const Lab = lazy(() => import('./views/Lab').then((m) => ({ default: m.Lab })))
const Learn = lazy(() => import('./views/Learn').then((m) => ({ default: m.Learn })))
const SettingsView = lazy(() => import('./views/SettingsView').then((m) => ({ default: m.SettingsView })))
const Speaking = lazy(() => import('./views/Speaking').then((m) => ({ default: m.Speaking })))
const Stories = lazy(() => import('./views/Stories').then((m) => ({ default: m.Stories })))
const Words = lazy(() => import('./views/Words').then((m) => ({ default: m.Words })))

export default function App() {
  const { tab, sub, rest } = useRoute()
  const landscapePhone = useLandscapePhone()
  const confirm = useConfirm()
  const activeTest = useCurrentActiveTest()
  const [navKey, setNavKey] = useState(0)
  const [showOnboarding, setShowOnboarding] = useState(shouldShowOnboarding)
  // Wer v1 kannte (oder Drive nutzte), sieht einmal „Neu in Hangul Studio“; ganz neue Nutzer nur das Onboarding
  const [freshInstall] = useState(isFreshInstall)
  const [whatsNew, setWhatsNew] = useState(() => releasePopup() !== null || needsDriveHint())

  const onLockedTab = isTabLockedByTest(tab, activeTest)
  useEffect(() => {
    if (onLockedTab) navigate('/lernen/klausur', true)
  }, [onLockedTab])

  const activeIdx = NAV.findIndex((n) => n.id === tab)

  const go = async (target: Tab) => {
    const test = getActiveTest()
    if (isTabLockedByTest(target, test) && test) {
      const ok = await confirm({
        title: `${test.label} abgeben und beenden?`,
        message: `Solange eine ${test.label} läuft, sind andere Bereiche gesperrt. Möchtest du jetzt abgeben und auswerten lassen?`,
        confirmLabel: 'Ja, abgeben',
        cancelLabel: 'Weiter schreiben',
        destructive: true,
      })
      if (!ok) return
      test.end()
      playSound('nav')
      navigate('/lernen/klausur')
      return
    }

    if (target === 'woerter' && test) {
      const ok = await confirm({
        title: `${test.label} beenden?`,
        message: `Im Wörterbuch stehen die Lösungen. Wenn du jetzt wechselst, wird „${test.label}“ beendet.`,
        confirmLabel: 'Beenden',
        cancelLabel: 'Weiter üben',
        destructive: true,
      })
      if (!ok) return
      test.end()
    }

    playSound('nav')
    if (target === tab) {
      setNavKey((k) => k + 1)
    }
    navigate(target === 'lernen' ? '/lernen/kurs' : `/${target}`)
  }

  if (showOnboarding)
    return (
      <Suspense fallback={null}>
        <Onboarding
          onDone={() => {
            if (freshInstall) {
              markReleaseSeen()
              setWhatsNew(false)
            }
            setShowOnboarding(false)
          }}
        />
      </Suspense>
    )

  return (
    <div className="flex h-full bg-page text-label">
      {/* Desktop- & Querformat-Seitenleiste links (Glas ausschließlich für Nav) */}
      <aside className="hidden shrink-0 p-3 pr-0 md:block landscape-phone:block landscape-phone:py-2 landscape-phone:pr-0 landscape-phone:pl-[max(0.5rem,env(safe-area-inset-left))]">
        <div className="glass flex h-full w-60 flex-col rounded-[26px] p-3 landscape-phone:w-16 landscape-phone:rounded-[22px] landscape-phone:p-1.5">
          <div className="mb-5 flex items-center gap-3 px-2 pt-2 landscape-phone:hidden">
            <div
              className="font-ko grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-xl font-bold text-white shadow-sm"
              aria-hidden
            >
              한
            </div>
            <div className="min-w-0">
              <p className="truncate font-bold leading-tight text-label">Hangul Studio</p>
              <p className="truncate text-xs text-label-2">Koreanisch lernen</p>
            </div>
          </div>

          <nav aria-label="Hauptnavigation" className="relative space-y-1">
            {activeIdx >= 0 && (
              <span
                aria-hidden
                className="ease-spring pointer-events-none absolute inset-x-0 top-0 h-11 rounded-full bg-fill-2 transition-transform duration-300"
                style={{ transform: `translateY(${activeIdx * 48}px)` }}
              />
            )}
            {NAV.map((n) => {
              const locked = isTabLockedByTest(n.id, activeTest)
              const active = tab === n.id
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void go(n.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={locked ? `${n.label} (gesperrt)` : n.label}
                  className={`relative flex min-h-11 w-full items-center gap-3 rounded-full px-3.5 text-left text-sm transition-colors active:opacity-65 landscape-phone:justify-center landscape-phone:px-0 ${
                    locked
                      ? 'font-medium text-label-3 opacity-55 hover:bg-fill-4'
                      : active
                        ? 'font-semibold text-label'
                        : 'font-medium text-label-2 hover:bg-fill-4 hover:text-label'
                  }`}
                >
                  <n.icon
                    key={active ? 'on' : 'off'}
                    size={20}
                    className={active && !locked ? 'tab-bounce text-accent' : ''}
                  />
                  <span className="flex-1 truncate landscape-phone:hidden">{n.label}</span>
                  {locked && <Lock size={14} className="shrink-0 text-label-3 landscape-phone:hidden" aria-hidden />}
                </button>
              )
            })}
          </nav>

          {/* Unten in der Seitenleiste: KI-Statuspille + Zahnrad für Einstellungen */}
          <div className="mt-auto flex items-center gap-2 pt-4 landscape-phone:flex-col">
            <AiStatusPill className="min-w-0 flex-1 landscape-phone:hidden" />
            <IconButton
              label={
                isTabLockedByTest('einstellungen', activeTest)
                  ? 'Einstellungen (gesperrt)'
                  : 'Einstellungen'
              }
              variant={tab === 'einstellungen' ? 'primary' : 'secondary'}
              onClick={() => void go('einstellungen')}
              className={isTabLockedByTest('einstellungen', activeTest) ? 'opacity-55' : ''}
            >
              {isTabLockedByTest('einstellungen', activeTest) ? <Lock size={18} /> : <Settings size={19} />}
            </IconButton>
          </div>
        </div>
      </aside>

      {/* Hauptbereich */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobiler Header: Titel links, KI-Pille & Einstellungen-Zahnrad oben rechts */}
        {!landscapePhone && (
          <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="font-ko grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-sm font-bold text-white"
                aria-hidden
              >
                한
              </span>
              <span className="truncate text-sm font-semibold text-label">Hangul Studio</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <AiStatusPill compact />
              <IconButton
                label={
                  isTabLockedByTest('einstellungen', activeTest)
                    ? 'Einstellungen (gesperrt)'
                    : 'Einstellungen'
                }
                variant={tab === 'einstellungen' ? 'primary' : 'secondary'}
                onClick={() => void go('einstellungen')}
                className={isTabLockedByTest('einstellungen', activeTest) ? 'opacity-55' : ''}
              >
                {isTabLockedByTest('einstellungen', activeTest) ? <Lock size={18} /> : <Settings size={19} />}
              </IconButton>
            </div>
          </header>
        )}

        <main
          id="main"
          className="min-w-0 flex-1 overflow-y-auto px-4 pb-[calc(var(--tabbar-space)+1.25rem)] pt-3 sm:px-8 md:pb-10 md:pt-8 landscape-phone:pb-4 landscape-phone:pt-3 landscape-phone:pr-[max(0.75rem,env(safe-area-inset-right))]"
        >
          <Suspense fallback={<div className="py-16 text-center text-sm text-label-2">Lädt …</div>}>
          <div key={`${tab}-${navKey}`} className="page-in">
            {tab === 'heute' && <Today />}
            {tab === 'lernen' && <Learn section={parseLearnSection(sub)} rest={rest} />}
            {tab === 'geschichten' && <Stories />}
            {tab === 'sprechen' && <Speaking />}
            {tab === 'woerter' && <Words />}
            {tab === 'einstellungen' && <SettingsView section={sub} />}
            {tab === 'labor' && <Lab />}
          </div>
          </Suspense>
        </main>
        {whatsNew && (
          <Suspense fallback={null}>
            <WhatsNew onClose={() => setWhatsNew(false)} />
          </Suspense>
        )}
      </div>

      {/* Mobile Tab-Leiste unten (Glas) */}
      <nav
        aria-label="Hauptnavigation"
        className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-full p-1 md:hidden landscape-phone:hidden"
      >
        <div className="relative flex">
          {activeIdx >= 0 && (
            <span
              aria-hidden
              className="ease-spring pointer-events-none absolute inset-y-0 left-0 rounded-full bg-fill-2 transition-transform duration-300"
              style={{ width: `${100 / NAV.length}%`, transform: `translateX(${activeIdx * 100}%)` }}
            />
          )}
          {NAV.map((n) => {
            const locked = isTabLockedByTest(n.id, activeTest)
            const active = tab === n.id
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => void go(n.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={locked ? `${n.label} (gesperrt)` : n.label}
                className={`relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors active:opacity-65 ${
                  locked ? 'text-label-3 opacity-55' : active ? 'text-accent' : 'text-label-2'
                }`}
              >
                <span className="relative">
                  <n.icon
                    key={active ? 'on' : 'off'}
                    size={20}
                    strokeWidth={active && !locked ? 2.3 : 1.9}
                    className={active && !locked ? 'tab-bounce' : ''}
                  />
                  {locked && <Lock size={10} className="absolute -right-2 -top-1 text-label-3" aria-hidden />}
                </span>
                <span className="max-w-full truncate">{n.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
