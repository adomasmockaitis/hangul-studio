import { BookOpen, Mic, PenLine } from 'lucide-react'
import { Card } from '../ui'

const HIGHLIGHTS = [
  {
    icon: BookOpen,
    title: 'Geschichten verstehen',
    text: '100 % anklickbare Texte mit Grammatik-Zerlegung und Audio.',
  },
  {
    icon: PenLine,
    title: 'Aktiv schreiben & kontrastiv üben',
    text: 'Handschrift und 2-Set-Tastatur statt passivem Antippen.',
  },
  {
    icon: Mic,
    title: 'Im Call sprechen',
    text: 'Aussprache-Coach und entspannte Alltags-Szenarien auf A1-Niveau.',
  },
] as const

export function StepWelcome() {
  return (
    <div className="flex flex-col items-center text-center">
      <div
        className="font-ko mb-4 grid h-20 w-20 place-items-center rounded-[24px] bg-accent text-4xl font-bold text-white shadow-md sm:h-24 sm:w-24 sm:text-5xl"
        aria-hidden
      >
        한
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-label sm:text-3xl">
        Willkommen bei Hangul Studio
      </h1>
      <p className="mt-1.5 max-w-md text-sm text-label-2">
        Koreanisch nachhaltig lernen – klar strukturiert, ruhig gestaltet und in wenigen Schritten eingerichtet.
      </p>

      <div className="mt-5 grid w-full gap-2.5 text-left">
        {HIGHLIGHTS.map((item) => (
          <Card key={item.title} padded={false} className="flex items-start gap-3.5 p-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden>
              <item.icon size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-label">{item.title}</p>
              <p className="mt-0.5 text-xs text-label-2">{item.text}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
