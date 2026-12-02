import { Fragment, useEffect, useRef, useState } from 'react'
import { BookOpen, ClipboardCheck, GraduationCap, House, Lock, Settings as SettingsIcon, type LucideIcon } from 'lucide-react'
import { AiStatusPill } from './components/AiStatusPill'
import { isOnboarded, Onboarding, ONBOARDING_KEY } from './components/Onboarding'
import { MovedNotice, shouldShowMovedNotice } from './components/MovedNotice'
import { WhatsNew } from './components/WhatsNew'
import { MissingTranslations } from './components/MissingTranslations'
import { VoiceProgress } from './components/VoiceProgress'
import { ScanHost } from './components/ScanHost'
import { releasePopup } from './lib/releases'
import { playSound } from './lib/sounds'
import { warmup } from './lib/gemini'
import { navigate, useRoute, type Tab } from './lib/route'
import { AppProvider, useApp } from './store'
import { SyncProvider } from './sync'
import { AccountProvider } from './account'
import { ToastProvider } from './components/Toasts'
import { ConfirmProvider, useConfirm } from './components/ui'
import { getActiveTest, useCurrentActiveTest } from './lib/activeTest'
import { loadActiveExam } from './lib/exam/storage'
import { Dashboard } from './views/Dashboard'
import { Dictionary } from './views/Dictionary'
import { Exam } from './views/Exam'
import { Practice } from './views/Practice'
import { Lab } from './views/Lab'
import { SettingsView } from './views/SettingsView'

const NAV: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'start', label: 'Start', icon: House },
  { id: 'ueben', label: 'Üben', icon: GraduationCap },
  { id: 'klausur', label: 'Klausur', icon: ClipboardCheck },
  { id: 'woerter', label: 'Wörter', icon: BookOpen },
  { id: 'einstellungen', label: 'Einstellungen', icon: SettingsIcon },
]

/** Übungsarten als zweite Ebene unter „Üben“ in der Seitenleiste */
const PRACTICE_NAV = [
  { id: 'lernen', label: 'Lernen' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'diktat', label: 'Diktat' },
  { id: 'partikel', label: 'Partikel' },
  { id: 'beugung', label: 'Beugung' },
]

function Shell() {
  const { settings } = useApp()
  const { tab, sub, rest } = useRoute()
  const [onboarding, setOnboarding] = useState(() => !isOnboarded())
  // Umzug auf die eigene Domain: einmal erklären, wie man seine Daten zurückholt (vor der Begrüßung)
  const [moved, setMoved] = useState(() => shouldShowMovedNotice(isOnboarded()))
  // Update-Fenster: nur für bestehende Nutzer, einmal pro neuem Release
  const [whatsNew, setWhatsNew] = useState(() => isOnboarded() && releasePopup() !== null)
  // Erneuter Tipp auf den aktiven Tab setzt die Seite zurück (z. B. laufendes Quiz → Auswahl)
  const [navKey, setNavKey] = useState(0)

  // Start-Check im Hintergrund (höchstens alle 30 Min. ein Request)
  useEffect(() => {
    const id = setTimeout(() => void warmup(settings.geminiApiKey), 600)
    return () => clearTimeout(id)
  }, [settings.geminiApiKey])

  const confirm = useConfirm()
  const activeTest = useCurrentActiveTest()
  // Üben bleibt im Hintergrund geladen: zurück im Tab geht es genau dort weiter, wo du warst
  const [ueben, setUeben] = useState<{ sub: string; rest: string } | null>(tab === 'ueben' ? { sub, rest } : null)
  const [uebenKey, setUebenKey] = useState(0)
  if (tab === 'ueben' && (ueben?.sub !== sub || ueben?.rest !== rest)) setUeben({ sub, rest })
  // Klausur bleibt im Hintergrund geladen (auch bei Wechsel zu Einstellungen oder laufender Klausur beim Öffnen)
  const [klausurMounted, setKlausurMounted] = useState(() => tab === 'klausur' || loadActiveExam() !== null)
  const [examReset, setExamReset] = useState(0)
  if (tab === 'klausur' && !klausurMounted) setKlausurMounted(true)
  const uebenScroll = useRef(0)
  const lastTab = useRef(tab)

  // Beim Seitenwechsel nach oben scrollen – außer bei der Rückkehr zu Üben (dort an die alte Stelle)
  useEffect(() => {
    const main = document.getElementById('main')
    if (!main) return
    const back = tab === 'ueben' && lastTab.current !== 'ueben'
    lastTab.current = tab
    main.scrollTo({ top: back ? uebenScroll.current : 0 })
  }, [tab, sub, navKey])

  const isTabLocked = (id: Tab) => Boolean(activeTest?.allowedTabs && !activeTest.allowedTabs.includes(id))
  // Läuft eine Klausur und steht man auf einem gesperrten Tab (z. B. App neu geöffnet), zurück zur Klausur
  const onLockedTab = isTabLocked(tab)
  useEffect(() => {
    if (onLockedTab) navigate('/klausur', true)
  }, [onLockedTab])

  const idx = NAV.findIndex((n) => n.id === tab)
  const go = async (id: Tab) => {
    const test = getActiveTest()
    if (test?.allowedTabs && !test.allowedTabs.includes(id)) {
      const ok = await confirm({
        title: `${test.label} abgeben und beenden?`,
        message: `Solange eine ${test.label} läuft, sind andere Bereiche gesperrt. Möchtest du die ${test.label} jetzt abgeben und auswerten lassen?`,
        confirmLabel: 'Ja, abgeben',
        cancelLabel: 'Nein, bleiben',
        destructive: true,
      })
      if (!ok) return
      test.end()
      playSound('nav')
      navigate('/klausur')
      return
    }
    if (id === tab) {
      // Erneuter Tipp auf den aktiven Tab setzt die Seite zurück (laufende Klausur bleibt unberührt)
      if (id === 'ueben') setUebenKey((k) => k + 1)
      else if (id === 'klausur') setExamReset((k) => k + 1)
      else setNavKey((k) => k + 1)
      navigate('/' + id)
      return
    }
    // Im Wörterbuch stehen die Lösungen: ein laufender Test wird dafür beendet
    if (id === 'woerter' && test) {
      const ok = await confirm({
        title: `${test.label} beenden?`,
        message: `Im Wörterbuch siehst du die Lösungen. Wenn du jetzt wechselst, wird das ${test.label} beendet. Zu Start oder Einstellungen kannst du jederzeit wechseln – dann geht es danach weiter.`,
        confirmLabel: 'Beenden',
        cancelLabel: 'Weiter üben',
        destructive: true,
      })
      if (!ok) return
      test.end()
    }
    if (tab === 'ueben') uebenScroll.current = document.getElementById('main')?.scrollTop ?? 0
    playSound('nav')
    if (id === 'ueben' && ueben) navigate('/ueben' + (ueben.sub ? '/' + ueben.sub : '') + (ueben.rest ? '/' + ueben.rest : ''))
    else navigate('/' + id)
  }

  return (
    <div className="flex h-full">
      {/* Seitenleiste (ab Tablet quer): schwebendes Glas */}
      <aside className="hidden shrink-0 p-3 pr-0 md:block landscape-phone:block landscape-phone:py-2 landscape-phone:pr-0 landscape-phone:pl-[max(0.5rem,env(safe-area-inset-left))]">
        <div className="glass flex h-full w-60 flex-col rounded-[26px] p-3 landscape-phone:w-14 landscape-phone:rounded-[22px] landscape-phone:p-1.5">
          <div className="mb-5 flex items-center gap-3 px-2 pt-2 landscape-phone:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue to-indigo text-xl font-bold text-white shadow-md" aria-hidden>한</div>
            <div>
              <p className="font-bold leading-tight">Hangul Studio</p>
              <p className="text-xs text-label-2">Koreanisch lernen</p>
            </div>
          </div>
          <nav aria-label="Hauptnavigation" className="relative space-y-1">
            {/* Auswahl gleitet zur gewählten Zeile (44 px Zeile + 4 px Abstand) */}
            <span aria-hidden className="ease-spring pointer-events-none absolute inset-x-0 top-0 h-11 rounded-full bg-fill-2 transition-transform duration-300" style={{ transform: `translateY(${idx * 48}px)`, opacity: idx < 0 ? 0 : 1 }} />
            {NAV.map((n) => {
              const locked = isTabLocked(n.id)
              return (
              <Fragment key={n.id}>
              <button
                onClick={() => go(n.id)}
                aria-current={tab === n.id ? 'page' : undefined}
                aria-label={locked ? `${n.label} (gesperrt)` : n.label}
                className={`relative flex min-h-11 w-full items-center gap-3 rounded-full px-3.5 text-left text-base transition-colors active:opacity-60 landscape-phone:justify-center landscape-phone:px-0 ${
                  locked
                    ? 'font-medium text-label-3 opacity-50 hover:bg-fill-4'
                    : tab === n.id
                      ? 'font-semibold text-label'
                      : 'font-medium text-label-2 hover:bg-fill-4'
                }`}
              >
                <n.icon key={tab === n.id ? 'on' : 'off'} size={20} className={tab === n.id && !locked ? 'tab-bounce text-blue' : ''} />
                <span className="flex-1 truncate landscape-phone:hidden">{n.label}</span>
                {locked && <Lock size={14} className="shrink-0 text-label-3 landscape-phone:hidden" aria-hidden />}
              </button>
              {/* Üben: Übungsarten klappen darunter auf (zweite Ebene, nur wenn Üben offen ist) */}
              {n.id === 'ueben' && (
                <div className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.32,.72,0,1)] landscape-phone:hidden ${tab === 'ueben' ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden" inert={tab !== 'ueben'}>
                    <div className="space-y-0.5 py-1 pl-6">
                      {PRACTICE_NAV.map((m) => {
                        const on = tab === 'ueben' && (sub || 'lernen') === m.id
                        return (
                          <button
                            key={m.id}
                            onClick={() => navigate(m.id === 'lernen' ? '/ueben' : `/ueben/${m.id}`)}
                            aria-current={on ? 'page' : undefined}
                            className={`flex min-h-9 w-full items-center rounded-full px-3.5 text-left text-[15px] transition-colors active:opacity-60 ${on ? 'font-semibold text-blue' : 'text-label-2 hover:bg-fill-4'}`}
                          >
                            {m.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
              </Fragment>
              )
            })}
          </nav>
          <div className="mt-auto pt-4 landscape-phone:hidden"><AiStatusPill className="w-full" /></div>
        </div>
      </aside>

      <main id="main" className="relative min-w-0 flex-1 overflow-y-auto px-4 pb-32 pt-16 sm:px-8 md:pb-10 md:pt-10 landscape-phone:pb-3 landscape-phone:pl-3 landscape-phone:pr-[max(0.75rem,env(safe-area-inset-right))] landscape-phone:pt-3">
        {/* KI-Status oben rechts: scrollt mit, statt über dem Inhalt zu schweben */}
        <AiStatusPill compact className="glass absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 md:hidden landscape-phone:hidden" />
        <div key={`${tab}-${navKey}`} className="page-in">
          {tab === 'start' && <Dashboard />}
          {tab === 'woerter' && <Dictionary />}
          {tab === 'labor' && <Lab />}
          {tab === 'einstellungen' && <SettingsView sub={sub} onRestartOnboarding={() => setOnboarding(true)} onShowWhatsNew={() => setWhatsNew(true)} />}
        </div>
        {ueben && (
          <div key={`practice-${uebenKey}`} className={tab === 'ueben' ? 'page-in' : 'hidden'}>
            <Practice sub={ueben.sub} rest={ueben.rest} />
          </div>
        )}
        {klausurMounted && (
          <div className={tab === 'klausur' ? 'page-in' : 'hidden'}>
            <Exam resetSignal={examReset} />
          </div>
        )}
      </main>

      {!onboarding && whatsNew && <WhatsNew onClose={() => setWhatsNew(false)} />}
      {/* Nach Onboarding und Neuigkeiten: Wörter ohne Übersetzung */}
      <MissingTranslations suppressed={onboarding || whatsNew} />
      {!onboarding && <VoiceProgress />}
      <ScanHost />
      {moved && (
        <MovedNotice
          onNew={() => setMoved(false)}
          onRestore={() => {
            try { localStorage.setItem(ONBOARDING_KEY, '1') } catch { /* privat */ }
            setMoved(false)
            setOnboarding(false)
            navigate('/einstellungen/sync')
          }}
        />
      )}
      {onboarding && !moved && <Onboarding onClose={() => { setOnboarding(false); navigate('/start') }} />}

      {/* Tableiste (Handy / Tablet hoch): schwebende Glas-Kapsel */}
      <nav
        aria-label="Hauptnavigation"
        className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-full p-1 md:hidden landscape-phone:hidden"
      >
        <div className="relative flex">
        <span
          aria-hidden
          className="ease-spring pointer-events-none absolute inset-y-0 left-0 rounded-full bg-fill-2 transition-transform duration-300"
          style={{ width: `${100 / NAV.length}%`, transform: `translateX(${idx * 100}%)`, opacity: idx < 0 ? 0 : 1 }}
        />
        {NAV.map((n) => {
          const locked = isTabLocked(n.id)
          return (
          <button
            key={n.id}
            onClick={() => go(n.id)}
            aria-current={tab === n.id ? 'page' : undefined}
            aria-label={locked ? `${n.label} (gesperrt)` : n.label}
            className={`relative flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-[0.65rem] font-medium sm:px-1 sm:text-[0.6875rem] transition-colors active:opacity-60 ${
              locked ? 'text-label-3 opacity-50' : tab === n.id ? 'text-blue' : 'text-label-2'
            }`}
          >
            <span className="relative">
              <n.icon key={tab === n.id ? 'on' : 'off'} size={21} strokeWidth={tab === n.id && !locked ? 2.4 : 1.9} className={tab === n.id && !locked ? 'tab-bounce' : ''} />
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

export default function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <SyncProvider>
          <AccountProvider>
            <ConfirmProvider>
              <Shell />
            </ConfirmProvider>
          </AccountProvider>
        </SyncProvider>
      </ToastProvider>
    </AppProvider>
  )
}
