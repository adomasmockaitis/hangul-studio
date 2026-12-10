import { BookOpen, Check, GraduationCap, House } from 'lucide-react'
import { Card } from '../ui'

const ORIENTATION_CARDS = [
  {
    icon: House,
    title: 'Heute',
    text: 'Dein 1-Klick-Tages-Workout (~10 Min.) mit FSRS-Vokabeln, schwacher Grammatik und Tages-Ring.',
  },
  {
    icon: GraduationCap,
    title: 'Lernen',
    text: '10 strukturierte A1-Module mit Schnelltests, freiem Kontrast-Training und Klausur-Simulation.',
  },
  {
    icon: BookOpen,
    title: 'Geschichten & Sprechen',
    text: 'Anklickbare Geschichten zum Verstehen sowie Aussprache-Coach und Alltags-Calls zum Mitsprechen.',
  },
] as const

export function StepReady() {
  return (
    <div className="flex flex-col items-center text-center">
      <div
        className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-success text-white shadow-md sm:h-20 sm:w-20"
        aria-hidden
      >
        <Check size={36} strokeWidth={3} />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-label sm:text-3xl">Startklar</h1>
      <p className="mt-1.5 max-w-md text-sm text-label-2">
        Alles ist eingerichtet. Jede Option lässt sich später jederzeit in den Einstellungen ändern.
      </p>

      <div className="mt-5 grid w-full gap-2.5 text-left">
        {ORIENTATION_CARDS.map((card) => (
          <Card key={card.title} padded={false} className="flex items-start gap-3.5 p-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden>
              <card.icon size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-label">{card.title}</p>
              <p className="mt-0.5 text-xs text-label-2">{card.text}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
